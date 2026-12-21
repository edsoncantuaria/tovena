import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { createDb } from '../db/client.js';
import { appointments, invoices, leads } from '../db/schema.js';
import type { Env } from '../env.js';
import { requireAuth, type AppVariables } from '../auth/middleware.js';
import { buildFunnelReport } from '../reports/funnel.js';

export const reportRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

reportRoutes.use('*', requireAuth);

const daysSchema = z.coerce.number().int().min(1).max(365).default(30);

reportRoutes.get('/funnel', async (c) => {
  const days = daysSchema.safeParse(c.req.query('days') ?? undefined);
  if (!days.success) return c.json({ error: 'Período inválido.' }, 400);
  const tenantId = c.get('session').tenantId;
  const db = createDb(c.env.DB);
  const [leadRows, appointmentRows, invoiceRows] = await Promise.all([
    db.select().from(leads).where(eq(leads.tenantId, tenantId)),
    db.select().from(appointments).where(eq(appointments.tenantId, tenantId)),
    db.select().from(invoices).where(eq(invoices.tenantId, tenantId)),
  ]);
  return c.json({
    report: buildFunnelReport({
      days: days.data,
      now: new Date(),
      leads: leadRows,
      appointmentStatuses: appointmentRows,
      invoices: invoiceRows,
    }),
  });
});
