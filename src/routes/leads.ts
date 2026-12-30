import { Hono } from 'hono';
import { and, asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { createDb } from '../db/client.js';
import { extractedDocs, leads, messages } from '../db/schema.js';
import type { Env } from '../env.js';
import { requireAuth, type AppVariables } from '../auth/middleware.js';
import { newId } from '../lib/crypto.js';
import { createLeadSchema, updateLeadSchema } from '../lib/validation.js';
import { extractDocumentFromText } from '../extraction/extract.js';
import { isAcceptableContact } from '../lib/phone.js';

export const leadsRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

leadsRoutes.use('*', requireAuth);

leadsRoutes.get('/', async (c) => {
  const session = c.get('session');
  const db = createDb(c.env.DB);
  const q = (c.req.query('q') ?? '').trim().toLowerCase();
  const needsHumanOnly = c.req.query('needsHuman') === '1';

  const rows = await db
    .select()
    .from(leads)
    .where(eq(leads.tenantId, session.tenantId))
    .orderBy(desc(leads.lastMessageAt));

  const filtered = rows.filter((row) => {
    if (needsHumanOnly && row.needsHuman !== 1) return false;
    if (!q) return true;
    return (
      row.name.toLowerCase().includes(q) ||
      row.contact.toLowerCase().includes(q) ||
      row.channel.toLowerCase().includes(q) ||
      row.summary.toLowerCase().includes(q) ||
      row.origin.toLowerCase().includes(q) ||
      row.externalRef.toLowerCase().includes(q) ||
      row.correlationId.toLowerCase().includes(q)
    );
  });

  return c.json({ leads: filtered });
});

leadsRoutes.post('/', async (c) => {
  const session = c.get('session');
  const body = await c.req.json().catch(() => null);
  const parsed = createLeadSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
  }

  const db = createDb(c.env.DB);
  const now = new Date().toISOString();
  const id = newId('led');

  await db.insert(leads).values({
    id,
    tenantId: session.tenantId,
    name: parsed.data.name,
    contact: parsed.data.contact,
    channel: parsed.data.channel,
    stage: 'nova',
    estimatedValueCents: parsed.data.estimatedValueCents,
    summary: parsed.data.summary,
    photoUrl: parsed.data.photoUrl,
    needsHuman: 0,
    assignedHuman: 0,
    lastMessageAt: now,
    createdAt: now,
  });

  const created = await db.select().from(leads).where(eq(leads.id, id)).get();
  return c.json({ lead: created }, 201);
});

leadsRoutes.get('/:id', async (c) => {
  const session = c.get('session');
  const db = createDb(c.env.DB);
  const lead = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, c.req.param('id')), eq(leads.tenantId, session.tenantId)))
    .get();
  if (!lead) return c.json({ error: 'Lead não encontrado.' }, 404);
  return c.json({ lead });
});

leadsRoutes.patch('/:id', async (c) => {
  const session = c.get('session');
  const leadId = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = updateLeadSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
  }

  const db = createDb(c.env.DB);
  const existing = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, leadId), eq(leads.tenantId, session.tenantId)))
    .get();
  if (!existing) return c.json({ error: 'Lead não encontrado.' }, 404);

  const updates: Partial<typeof leads.$inferInsert> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  const { contact } = parsed.data;
  if (contact !== undefined && contact !== existing.contact) {
    if (!isAcceptableContact(contact)) {
      return c.json({ error: 'Telefone inválido. Use DDD + número.' }, 400);
    }
    updates.contact = contact;
  }
  if (parsed.data.stage !== undefined) {
    updates.stage = parsed.data.stage;
    updates.lostReason = parsed.data.stage === 'perdida' ? (parsed.data.lostReason ?? '') : '';
  }
  if (parsed.data.needsHuman !== undefined) updates.needsHuman = parsed.data.needsHuman ? 1 : 0;
  if (parsed.data.assignedHuman !== undefined)
    updates.assignedHuman = parsed.data.assignedHuman ? 1 : 0;
  if (parsed.data.summary !== undefined) updates.summary = parsed.data.summary;
  if (parsed.data.estimatedValueCents !== undefined)
    updates.estimatedValueCents = parsed.data.estimatedValueCents;
  if (parsed.data.photoUrl !== undefined) updates.photoUrl = parsed.data.photoUrl;

  if (Object.keys(updates).length > 0) {
    await db
      .update(leads)
      .set(updates)
      .where(and(eq(leads.id, leadId), eq(leads.tenantId, session.tenantId)));
  }
  const updated = await db.select().from(leads).where(eq(leads.id, leadId)).get();
  return c.json({ lead: updated });
});

leadsRoutes.get('/:id/messages', async (c) => {
  const session = c.get('session');
  const leadId = c.req.param('id');
  const db = createDb(c.env.DB);

  const lead = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, leadId), eq(leads.tenantId, session.tenantId)))
    .get();
  if (!lead) return c.json({ error: 'Lead não encontrado.' }, 404);

  const thread = await db
    .select()
    .from(messages)
    .where(and(eq(messages.leadId, leadId), eq(messages.tenantId, session.tenantId)))
    .orderBy(asc(messages.createdAt));

  const extractions = await db
    .select()
    .from(extractedDocs)
    .where(and(eq(extractedDocs.leadId, leadId), eq(extractedDocs.tenantId, session.tenantId)))
    .orderBy(desc(extractedDocs.createdAt));

  return c.json({ lead, messages: thread, extractions });
});

const humanReplySchema = z.object({
  content: z.string().trim().min(1, 'Escreva uma mensagem.').max(2000),
});

leadsRoutes.post('/:id/messages', async (c) => {
  const session = c.get('session');
  const leadId = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = humanReplySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Mensagem inválida.' }, 400);
  }

  const db = createDb(c.env.DB);
  const lead = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, leadId), eq(leads.tenantId, session.tenantId)))
    .get();
  if (!lead) return c.json({ error: 'Lead não encontrado.' }, 404);

  const now = new Date().toISOString();
  const id = newId('msg');
  await db.insert(messages).values({
    id,
    tenantId: session.tenantId,
    leadId,
    sender: 'human',
    channel: lead.channel,
    content: parsed.data.content,
    createdAt: now,
  });

  await db
    .update(leads)
    .set({ assignedHuman: 1, needsHuman: 0, lastMessageAt: now })
    .where(and(eq(leads.id, leadId), eq(leads.tenantId, session.tenantId)));

  const created = await db.select().from(messages).where(eq(messages.id, id)).get();
  return c.json({ message: created }, 201);
});

const extractBodySchema = z.object({
  rawText: z.string().trim().min(5, 'Cole o texto do documento.').max(15_000),
  docType: z.enum(['receipt', 'quote', 'order']).optional(),
});

leadsRoutes.post('/:id/extract', async (c) => {
  const session = c.get('session');
  const leadId = c.req.param('id');
  const body = await c.req.json().catch(() => null);
  const parsed = extractBodySchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Documento inválido.' }, 400);
  }

  const db = createDb(c.env.DB);
  const lead = await db
    .select()
    .from(leads)
    .where(and(eq(leads.id, leadId), eq(leads.tenantId, session.tenantId)))
    .get();
  if (!lead) return c.json({ error: 'Lead não encontrado.' }, 404);

  const result = extractDocumentFromText(parsed.data.rawText, parsed.data.docType);
  const id = newId('ext');
  const now = new Date().toISOString();

  await db.insert(extractedDocs).values({
    id,
    tenantId: session.tenantId,
    leadId,
    docType: result.data.docType,
    rawText: parsed.data.rawText,
    extractedJson: JSON.stringify(result.data),
    confidence: result.confidence,
    needsReview: result.needsReview ? 1 : 0,
    createdAt: now,
  });

  return c.json({ id, ...result }, 201);
});

leadsRoutes.patch('/:id/extract/:extId/review', async (c) => {
  const session = c.get('session');
  const leadId = c.req.param('id');
  const extId = c.req.param('extId');
  const db = createDb(c.env.DB);

  const existing = await db
    .select()
    .from(extractedDocs)
    .where(
      and(
        eq(extractedDocs.id, extId),
        eq(extractedDocs.leadId, leadId),
        eq(extractedDocs.tenantId, session.tenantId),
      ),
    )
    .get();
  if (!existing) return c.json({ error: 'Extração não encontrada.' }, 404);

  await db
    .update(extractedDocs)
    .set({ needsReview: 0, reviewedBy: session.email, reviewedAt: new Date().toISOString() })
    .where(eq(extractedDocs.id, extId));

  return c.json({ ok: true });
});
