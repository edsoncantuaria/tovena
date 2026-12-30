import { Hono, type Context } from 'hono';
import { eq } from 'drizzle-orm';
import { createDb } from '../db/client.js';
import {
  appointments,
  channels,
  extractedDocs,
  invoices,
  knowledgeDocs,
  leads,
  messages,
  tenants,
} from '../db/schema.js';
import type { Env } from '../env.js';
import { requireAuth, type AppVariables } from '../auth/middleware.js';
import { toCsv } from '../lib/csv.js';
import { listAppointments } from '../appointments/service.js';

export const exportRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

exportRoutes.use('*', requireAuth);

function download(c: Context, file: string, type: string, body: string): Response {
  const day = new Date().toISOString().slice(0, 10);
  const [name = file, ext = ''] = file.split('.');
  return c.body(body, 200, {
    'content-type': `${type}; charset=utf-8`,
    'content-disposition': `attachment; filename="tovena-${name}-${day}.${ext}"`,
    'cache-control': 'no-store',
  });
}

exportRoutes.get('/leads.csv', async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db
    .select()
    .from(leads)
    .where(eq(leads.tenantId, c.get('session').tenantId));
  const csv = toCsv(
    [
      'nome',
      'contato',
      'canal',
      'etapa',
      'valor_estimado_reais',
      'motivo_perda',
      'resumo',
      'criado_em',
    ],
    rows.map((l) => [
      l.name,
      l.contact,
      l.channel,
      l.stage,
      (l.estimatedValueCents / 100).toFixed(2),
      l.lostReason,
      l.summary,
      l.createdAt,
    ]),
  );
  return download(c, 'leads.csv', 'text/csv', csv);
});

exportRoutes.get('/conversations.csv', async (c) => {
  const tenantId = c.get('session').tenantId;
  const db = createDb(c.env.DB);
  const [leadRows, messageRows] = await Promise.all([
    db.select().from(leads).where(eq(leads.tenantId, tenantId)),
    db.select().from(messages).where(eq(messages.tenantId, tenantId)),
  ]);
  const names = new Map(leadRows.map((l) => [l.id, l.name]));
  const csv = toCsv(
    ['lead', 'canal', 'autor', 'mensagem', 'fonte', 'enviada_em'],
    messageRows
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((m) => [
        names.get(m.leadId) ?? '',
        m.channel,
        m.sender,
        m.content,
        m.sourceAnchor,
        m.createdAt,
      ]),
  );
  return download(c, 'conversas.csv', 'text/csv', csv);
});

exportRoutes.get('/appointments.csv', async (c) => {
  const db = createDb(c.env.DB);
  const rows = await listAppointments(db, c.get('session').tenantId, {
    status: c.req.query('status') || undefined,
  });
  const csv = toCsv(
    ['inicio', 'fim', 'titulo', 'lead', 'canal', 'status'],
    rows.map((a) => [a.startsAt, a.endsAt, a.title, a.leadName, a.leadChannel, a.status]),
  );
  return download(c, 'agenda.csv', 'text/csv', csv);
});

exportRoutes.get('/invoices.csv', async (c) => {
  const db = createDb(c.env.DB);
  const rows = await db
    .select()
    .from(invoices)
    .where(eq(invoices.tenantId, c.get('session').tenantId));
  const csv = toCsv(
    [
      'recibo',
      'plano',
      'ciclo',
      'forma',
      'parcelas',
      'total_reais',
      'pago_reais',
      'restante_reais',
      'status',
      'criada_em',
      'paga_em',
    ],
    rows.map((i) => [
      i.receiptNumber,
      i.planId,
      i.billingCycle,
      i.paymentMethod,
      i.installments,
      (i.amountCents / 100).toFixed(2),
      (i.paidCents / 100).toFixed(2),
      (i.remainingCents / 100).toFixed(2),
      i.status,
      i.createdAt,
      i.paidAt,
    ]),
  );
  return download(c, 'faturas.csv', 'text/csv', csv);
});

/** Backup da conta: tudo o que pertence ao negócio, sem hashes, tokens nem configuração de canais. */
exportRoutes.get('/backup.json', async (c) => {
  const tenantId = c.get('session').tenantId;
  const db = createDb(c.env.DB);
  const [
    tenant,
    leadRows,
    messageRows,
    docRows,
    appointmentRows,
    invoiceRows,
    channelRows,
    extractionRows,
  ] = await Promise.all([
    db.select().from(tenants).where(eq(tenants.id, tenantId)).get(),
    db.select().from(leads).where(eq(leads.tenantId, tenantId)),
    db.select().from(messages).where(eq(messages.tenantId, tenantId)),
    db.select().from(knowledgeDocs).where(eq(knowledgeDocs.tenantId, tenantId)),
    db.select().from(appointments).where(eq(appointments.tenantId, tenantId)),
    db.select().from(invoices).where(eq(invoices.tenantId, tenantId)),
    db.select().from(channels).where(eq(channels.tenantId, tenantId)),
    db.select().from(extractedDocs).where(eq(extractedDocs.tenantId, tenantId)),
  ]);
  const backup = {
    exportedAt: new Date().toISOString(),
    business: tenant,
    leads: leadRows,
    messages: messageRows,
    knowledge: docRows,
    appointments: appointmentRows,
    extractions: extractionRows,
    invoices: invoiceRows.map(
      ({ checkoutUrl: _checkoutUrl, providerRef: _providerRef, ...rest }) => rest,
    ),
    channels: channelRows.map(({ configJson: _configJson, ...rest }) => rest),
  };
  return download(c, 'backup.json', 'application/json', JSON.stringify(backup, null, 2));
});
