import { and, asc, eq, gt, lt, ne } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { appointments, leads } from '../db/schema.js';
import { newId } from '../lib/crypto.js';

export const SLOT_TIMES = ['09:00', '10:30', '14:00', '16:30', '18:00'] as const;

export type AppointmentRow = typeof appointments.$inferSelect;
export type AppointmentFailure =
  'LEAD_NOT_FOUND' | 'NOT_FOUND' | 'CONFLICT' | 'INVALID_RANGE' | 'NOT_OPEN';

export class AppointmentError extends Error {
  constructor(readonly code: AppointmentFailure) {
    super(code);
  }
}

/** Horários são gravados como data local sem fuso (AAAA-MM-DDTHH:MM:SS), a mesma grade da agenda do negócio. */
export function normalizeLocal(value: string): string {
  return value.length === 16 ? `${value}:00` : value;
}

export function localNow(): string {
  return new Date().toISOString().slice(0, 19);
}

export function addOneHour(time: string): string {
  const [h = '0', m = '00'] = time.split(':');
  return `${String((Number(h) + 1) % 24).padStart(2, '0')}:${m}`;
}

async function findConflict(
  db: Database,
  tenantId: string,
  startsAt: string,
  endsAt: string,
  ignoreId?: string,
): Promise<AppointmentRow | undefined> {
  const rows = await db
    .select()
    .from(appointments)
    .where(
      and(
        eq(appointments.tenantId, tenantId),
        eq(appointments.status, 'confirmed'),
        lt(appointments.startsAt, endsAt),
        gt(appointments.endsAt, startsAt),
        ...(ignoreId ? [ne(appointments.id, ignoreId)] : []),
      ),
    );
  return rows[0];
}

export async function availableSlots(
  db: Database,
  tenantId: string,
  dateIso: string,
): Promise<string[]> {
  const now = localNow();
  const free: string[] = [];
  for (const slot of SLOT_TIMES) {
    const startsAt = `${dateIso}T${slot}:00`;
    if (startsAt <= now) continue;
    const endsAt = `${dateIso}T${addOneHour(slot)}:00`;
    if (!(await findConflict(db, tenantId, startsAt, endsAt))) free.push(slot);
  }
  return free;
}

async function syncLeadStage(db: Database, tenantId: string, leadId: string): Promise<void> {
  const lead = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, leadId), eq(leads.tenantId, tenantId)))
    .get();
  if (!lead || lead.stage !== 'agendada') return;
  const upcoming = await db
    .select({ id: appointments.id })
    .from(appointments)
    .where(
      and(
        eq(appointments.tenantId, tenantId),
        eq(appointments.leadId, leadId),
        eq(appointments.status, 'confirmed'),
        gt(appointments.startsAt, localNow()),
      ),
    );
  if (upcoming.length === 0) {
    await db
      .update(leads)
      .set({ stage: 'em-conversa' })
      .where(and(eq(leads.id, leadId), eq(leads.tenantId, tenantId)));
  }
}

export async function listAppointments(
  db: Database,
  tenantId: string,
  filter: { leadId?: string; status?: string } = {},
) {
  const rows = await db
    .select()
    .from(appointments)
    .where(
      and(
        eq(appointments.tenantId, tenantId),
        ...(filter.leadId ? [eq(appointments.leadId, filter.leadId)] : []),
        ...(filter.status ? [eq(appointments.status, filter.status)] : []),
      ),
    )
    .orderBy(asc(appointments.startsAt));
  const tenantLeads = await db
    .select({ id: leads.id, name: leads.name, channel: leads.channel })
    .from(leads)
    .where(eq(leads.tenantId, tenantId));
  const byId = new Map(tenantLeads.map((l) => [l.id, l]));
  return rows.map((row) => ({
    ...row,
    leadName: byId.get(row.leadId)?.name ?? '',
    leadChannel: byId.get(row.leadId)?.channel ?? '',
  }));
}

export async function createAppointment(
  db: Database,
  tenantId: string,
  input: { leadId: string; title: string; startsAt: string; endsAt: string },
): Promise<AppointmentRow> {
  const startsAt = normalizeLocal(input.startsAt);
  const endsAt = normalizeLocal(input.endsAt);
  if (endsAt <= startsAt) throw new AppointmentError('INVALID_RANGE');
  const lead = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, input.leadId), eq(leads.tenantId, tenantId)))
    .get();
  if (!lead) throw new AppointmentError('LEAD_NOT_FOUND');
  if (await findConflict(db, tenantId, startsAt, endsAt)) throw new AppointmentError('CONFLICT');

  const id = newId('apt');
  const now = new Date().toISOString();
  await db.insert(appointments).values({
    id,
    tenantId,
    leadId: lead.id,
    title: input.title,
    startsAt,
    endsAt,
    status: 'confirmed',
    reminderSent: 0,
    createdAt: now,
  });
  if (lead.stage !== 'cliente') {
    await db
      .update(leads)
      .set({ stage: 'agendada', lastMessageAt: now })
      .where(and(eq(leads.id, lead.id), eq(leads.tenantId, tenantId)));
  }
  const created = await db.select().from(appointments).where(eq(appointments.id, id)).get();
  if (!created) throw new AppointmentError('NOT_FOUND');
  return created;
}

async function openAppointment(
  db: Database,
  tenantId: string,
  id: string,
): Promise<AppointmentRow> {
  const row = await db
    .select()
    .from(appointments)
    .where(and(eq(appointments.id, id), eq(appointments.tenantId, tenantId)))
    .get();
  if (!row) throw new AppointmentError('NOT_FOUND');
  if (row.status !== 'confirmed') throw new AppointmentError('NOT_OPEN');
  return row;
}

export async function rescheduleAppointment(
  db: Database,
  tenantId: string,
  id: string,
  input: { startsAt: string; endsAt?: string; title?: string },
): Promise<AppointmentRow> {
  const row = await openAppointment(db, tenantId, id);
  const startsAt = normalizeLocal(input.startsAt);
  const durationMs = new Date(row.endsAt).getTime() - new Date(row.startsAt).getTime();
  const endsAt = input.endsAt
    ? normalizeLocal(input.endsAt)
    : new Date(new Date(startsAt).getTime() + durationMs).toISOString().slice(0, 19);
  if (endsAt <= startsAt) throw new AppointmentError('INVALID_RANGE');
  if (await findConflict(db, tenantId, startsAt, endsAt, id))
    throw new AppointmentError('CONFLICT');

  await db
    .update(appointments)
    .set({ startsAt, endsAt, title: input.title ?? row.title, reminderSent: 0 })
    .where(and(eq(appointments.id, id), eq(appointments.tenantId, tenantId)));
  const updated = await db.select().from(appointments).where(eq(appointments.id, id)).get();
  if (!updated) throw new AppointmentError('NOT_FOUND');
  return updated;
}

export async function closeAppointment(
  db: Database,
  tenantId: string,
  id: string,
  status: 'cancelled' | 'done',
): Promise<AppointmentRow> {
  const row = await openAppointment(db, tenantId, id);
  await db
    .update(appointments)
    .set({ status })
    .where(and(eq(appointments.id, id), eq(appointments.tenantId, tenantId)));
  await syncLeadStage(db, tenantId, row.leadId);
  return { ...row, status };
}
