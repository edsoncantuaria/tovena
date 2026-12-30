import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { createDb } from '../db/client.js';
import type { Env } from '../env.js';
import { requireAuth, type AppVariables } from '../auth/middleware.js';
import {
  AppointmentError,
  availableSlots,
  closeAppointment,
  createAppointment,
  listAppointments,
  rescheduleAppointment,
} from '../appointments/service.js';
import { createAppointmentSchema, rescheduleAppointmentSchema } from '../lib/validation.js';
import { isValidDate } from '../lib/datetime.js';

export const appointmentRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

appointmentRoutes.use('*', requireAuth);

const failureStatus: Record<AppointmentError['code'], { status: 404 | 409 | 400; error: string }> =
  {
    LEAD_NOT_FOUND: { status: 404, error: 'Lead não encontrado.' },
    NOT_FOUND: { status: 404, error: 'Agendamento não encontrado.' },
    CONFLICT: { status: 409, error: 'Esse horário já está ocupado na agenda.' },
    INVALID_RANGE: { status: 400, error: 'O término precisa ser depois do início.' },
    NOT_OPEN: { status: 409, error: 'Esse agendamento já foi encerrado.' },
  };

function failure(c: Context, err: unknown): Response {
  if (err instanceof AppointmentError) {
    const { status, error } = failureStatus[err.code];
    return c.json({ error }, status);
  }
  throw err;
}

appointmentRoutes.get('/', async (c) => {
  const session = c.get('session');
  const db = createDb(c.env.DB);
  const rows = await listAppointments(db, session.tenantId, {
    leadId: c.req.query('leadId') || undefined,
    status: c.req.query('status') || undefined,
  });
  return c.json({ appointments: rows });
});

appointmentRoutes.get('/availability', async (c) => {
  const parsed = z.string().refine(isValidDate).safeParse(c.req.query('date'));
  if (!parsed.success) return c.json({ error: 'Informe a data.' }, 400);
  const db = createDb(c.env.DB);
  const slots = await availableSlots(db, c.get('session').tenantId, parsed.data);
  return c.json({ date: parsed.data, available: slots });
});

appointmentRoutes.post('/', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = createAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
  }
  try {
    const db = createDb(c.env.DB);
    const appointment = await createAppointment(db, c.get('session').tenantId, parsed.data);
    return c.json({ appointment }, 201);
  } catch (err) {
    return failure(c, err);
  }
});

appointmentRoutes.patch('/:id', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = rescheduleAppointmentSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
  }
  try {
    const db = createDb(c.env.DB);
    const appointment = await rescheduleAppointment(
      db,
      c.get('session').tenantId,
      c.req.param('id'),
      parsed.data,
    );
    return c.json({ appointment });
  } catch (err) {
    return failure(c, err);
  }
});

for (const [action, status] of [
  ['cancel', 'cancelled'],
  ['complete', 'done'],
] as const) {
  appointmentRoutes.post(`/:id/${action}`, async (c) => {
    try {
      const db = createDb(c.env.DB);
      const appointment = await closeAppointment(
        db,
        c.get('session').tenantId,
        c.req.param('id'),
        status,
      );
      return c.json({ appointment });
    } catch (err) {
      return failure(c, err);
    }
  });
}
