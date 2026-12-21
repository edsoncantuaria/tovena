import { and, desc, eq, isNotNull } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../db/client.js';
import { appointments, ecosystemEvents, ecosystemModuleKeys, leads } from '../db/schema.js';
import { newId, randomToken, sha256Hex } from '../lib/crypto.js';
import {
  AppointmentError,
  closeAppointment,
  normalizeLocal,
  rescheduleAppointment,
} from '../appointments/service.js';
import type { EcosystemEnvironment } from './callback.js';

/**
 * API de módulo para a casca Ostiva (visão única): a casca lê e age nos
 * follow-ups criados pelo ecossistema sem login separado, com chave escopada
 * por empresa e ambiente. A chave aparece uma única vez na criação e fica
 * guardada só como hash SHA-256.
 */

export const MODULE_SCOPES = ['followups:read', 'followups:write'] as const;
export type ModuleScope = (typeof MODULE_SCOPES)[number];

export const moduleKeyInputSchema = z.object({
  environment: z.enum(['sandbox', 'production']),
  scopes: z.array(z.enum(MODULE_SCOPES)).min(1),
});

export interface MaskedModuleKey {
  id: string;
  keyPrefix: string;
  environment: EcosystemEnvironment;
  scopes: ModuleScope[];
  active: boolean;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

function parseScopes(raw: string): ModuleScope[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((s): s is ModuleScope =>
      (MODULE_SCOPES as readonly string[]).includes(String(s)),
    );
  } catch {
    return [];
  }
}

function maskKey(row: typeof ecosystemModuleKeys.$inferSelect): MaskedModuleKey {
  return {
    id: row.id,
    keyPrefix: row.keyPrefix,
    environment: row.environment as EcosystemEnvironment,
    scopes: parseScopes(row.scopesJson),
    active: row.revokedAt === null,
    createdAt: row.createdAt,
    lastUsedAt: row.lastUsedAt,
    revokedAt: row.revokedAt,
  };
}

export async function createModuleKey(
  db: Database,
  tenantId: string,
  input: z.infer<typeof moduleKeyInputSchema>,
): Promise<{ apiKey: string; key: MaskedModuleKey }> {
  const apiKey = `tov_mod_${randomToken(24)}`;
  const scopes = [...new Set(input.scopes)];
  const row = {
    id: newId('mkey'),
    tenantId,
    environment: input.environment,
    keyHash: await sha256Hex(apiKey),
    keyPrefix: apiKey.slice(0, 18),
    scopesJson: JSON.stringify(scopes),
    createdAt: new Date().toISOString(),
    lastUsedAt: null,
    revokedAt: null,
  };
  await db.insert(ecosystemModuleKeys).values(row);
  return { apiKey, key: maskKey(row) };
}

export async function listModuleKeys(db: Database, tenantId: string): Promise<MaskedModuleKey[]> {
  const rows = await db
    .select()
    .from(ecosystemModuleKeys)
    .where(eq(ecosystemModuleKeys.tenantId, tenantId))
    .orderBy(desc(ecosystemModuleKeys.createdAt));
  return rows.map(maskKey);
}

export async function revokeModuleKey(
  db: Database,
  tenantId: string,
  keyId: string,
): Promise<boolean> {
  const row = await db
    .select()
    .from(ecosystemModuleKeys)
    .where(and(eq(ecosystemModuleKeys.id, keyId), eq(ecosystemModuleKeys.tenantId, tenantId)))
    .get();
  if (!row) return false;
  if (row.revokedAt === null) {
    await db
      .update(ecosystemModuleKeys)
      .set({ revokedAt: new Date().toISOString() })
      .where(eq(ecosystemModuleKeys.id, keyId));
  }
  return true;
}

export interface ModuleAuth {
  tenantId: string;
  environment: EcosystemEnvironment;
  scopes: ModuleScope[];
}

export async function authenticateModuleKey(
  db: Database,
  authorization: string,
): Promise<ModuleAuth | null> {
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7).trim() : '';
  if (!token.startsWith('tov_mod_')) return null;
  const row = await db
    .select()
    .from(ecosystemModuleKeys)
    .where(eq(ecosystemModuleKeys.keyHash, await sha256Hex(token)))
    .get();
  if (!row || row.revokedAt !== null) return null;
  await db
    .update(ecosystemModuleKeys)
    .set({ lastUsedAt: new Date().toISOString() })
    .where(eq(ecosystemModuleKeys.id, row.id));
  return {
    tenantId: row.tenantId,
    environment: row.environment as EcosystemEnvironment,
    scopes: parseScopes(row.scopesJson),
  };
}

export interface ModuleFollowup {
  id: string;
  lead: { id: string; nome: string; contato: string };
  title: string;
  starts_at: string;
  ends_at: string;
  status: string;
  correlation_id: string;
  origem: string;
  environment: EcosystemEnvironment;
}

async function followupRows(db: Database, auth: ModuleAuth): Promise<ModuleFollowup[]> {
  const events = await db
    .select()
    .from(ecosystemEvents)
    .where(
      and(
        eq(ecosystemEvents.tenantId, auth.tenantId),
        eq(ecosystemEvents.environment, auth.environment),
        eq(ecosystemEvents.type, 'lead.ganho'),
        eq(ecosystemEvents.status, 'processed'),
        isNotNull(ecosystemEvents.appointmentId),
      ),
    )
    .orderBy(desc(ecosystemEvents.createdAt));

  const result: ModuleFollowup[] = [];
  for (const evt of events) {
    if (!evt.appointmentId) continue;
    const apt = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.id, evt.appointmentId), eq(appointments.tenantId, auth.tenantId)))
      .get();
    if (!apt) continue;
    const lead = await db
      .select({ id: leads.id, name: leads.name, contact: leads.contact })
      .from(leads)
      .where(and(eq(leads.id, apt.leadId), eq(leads.tenantId, auth.tenantId)))
      .get();
    result.push({
      id: apt.id,
      lead: { id: apt.leadId, nome: lead?.name ?? '', contato: lead?.contact ?? '' },
      title: apt.title,
      starts_at: apt.startsAt,
      ends_at: apt.endsAt,
      status: apt.status,
      correlation_id: evt.correlationId,
      origem: evt.source,
      environment: auth.environment,
    });
  }
  return result;
}

export async function listModuleFollowups(
  db: Database,
  auth: ModuleAuth,
  status?: string,
): Promise<ModuleFollowup[]> {
  const rows = await followupRows(db, auth);
  return status ? rows.filter((r) => r.status === status) : rows;
}

export async function getModuleFollowup(
  db: Database,
  auth: ModuleAuth,
  followupId: string,
): Promise<ModuleFollowup | null> {
  const rows = await followupRows(db, auth);
  return rows.find((r) => r.id === followupId) ?? null;
}

export type ModuleActionResult =
  { ok: true; followup: ModuleFollowup } | { ok: false; status: 400 | 404 | 409; error: string };

function actionError(err: unknown): ModuleActionResult {
  if (err instanceof AppointmentError) {
    if (err.code === 'CONFLICT')
      return { ok: false, status: 409, error: 'Esse horário já está ocupado na agenda.' };
    if (err.code === 'NOT_OPEN')
      return { ok: false, status: 409, error: 'Esse follow-up já foi encerrado.' };
    if (err.code === 'INVALID_RANGE')
      return { ok: false, status: 400, error: 'O término precisa ser depois do início.' };
    return { ok: false, status: 404, error: 'Follow-up não encontrado.' };
  }
  throw err;
}

export async function completeModuleFollowup(
  db: Database,
  auth: ModuleAuth,
  followupId: string,
): Promise<ModuleActionResult> {
  const existing = await getModuleFollowup(db, auth, followupId);
  if (!existing) return { ok: false, status: 404, error: 'Follow-up não encontrado.' };
  try {
    const apt = await closeAppointment(db, auth.tenantId, followupId, 'done');
    return {
      ok: true,
      followup: { ...existing, status: apt.status, starts_at: apt.startsAt, ends_at: apt.endsAt },
    };
  } catch (err) {
    return actionError(err);
  }
}

export async function rescheduleModuleFollowup(
  db: Database,
  auth: ModuleAuth,
  followupId: string,
  startsAtRaw: string,
): Promise<ModuleActionResult> {
  const existing = await getModuleFollowup(db, auth, followupId);
  if (!existing) return { ok: false, status: 404, error: 'Follow-up não encontrado.' };

  const startsAt = normalizeLocal(startsAtRaw.trim());
  const parsed = new Date(startsAt);
  if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
    return { ok: false, status: 400, error: 'Informe um horário futuro para remarcar.' };
  }

  // Duração preservada na mesma grade de texto da agenda (sem conversão de fuso).
  const durationMs =
    new Date(`${existing.ends_at}Z`).getTime() - new Date(`${existing.starts_at}Z`).getTime();
  const endsAt = new Date(new Date(`${startsAt}Z`).getTime() + durationMs)
    .toISOString()
    .slice(0, 19);

  try {
    const apt = await rescheduleAppointment(db, auth.tenantId, followupId, { startsAt, endsAt });
    return {
      ok: true,
      followup: { ...existing, status: apt.status, starts_at: apt.startsAt, ends_at: apt.endsAt },
    };
  } catch (err) {
    return actionError(err);
  }
}
