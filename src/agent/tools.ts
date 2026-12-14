import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { appointments, knowledgeDocs, leads } from '../db/schema.js';
import { newId } from '../lib/crypto.js';
import { searchTenantKnowledge } from '../rag/ingest.js';
import type { LeadStage } from '../lib/validation.js';

export const toolSchemas = {
  search_catalog: z.object({ query: z.string().min(1).max(200) }),
  search_knowledge: z.object({
    query: z.string().min(1).max(200),
    topK: z.number().int().min(1).max(5).default(3),
  }),
  check_availability: z.object({ dateIso: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) }),
  book_appointment: z.object({
    leadId: z.string().min(1),
    title: z.string().min(2).max(120),
    startsAt: z.string().min(10),
    endsAt: z.string().min(10),
  }),
  create_or_update_lead: z.object({
    leadId: z.string().min(1),
    stage: z.enum(['nova', 'em-conversa', 'agendada', 'cliente', 'perdida']),
    summary: z.string().max(400).optional(),
  }),
  transfer_to_human: z.object({
    leadId: z.string().min(1),
    reason: z.string().min(3).max(240),
  }),
  draft_reply: z.object({
    text: z.string().min(1).max(1200),
    citationAnchor: z.string().nullable().default(null),
  }),
} as const;

export type ToolName = keyof typeof toolSchemas;

export interface ToolExecutionOutput {
  ok: boolean;
  summary: string;
  data: Record<string, unknown>;
}

const DEFAULT_SLOTS = ['09:00', '10:30', '14:00', '16:30', '18:00'];

export async function executeAgentTool(
  db: Database,
  tenantId: string,
  name: ToolName,
  rawArgs: unknown,
): Promise<ToolExecutionOutput> {
  if (name === 'search_catalog' || name === 'search_knowledge') {
    const query =
      name === 'search_knowledge'
        ? toolSchemas.search_knowledge.parse(rawArgs).query
        : toolSchemas.search_catalog.parse(rawArgs).query;
    const topK = name === 'search_knowledge' ? toolSchemas.search_knowledge.parse(rawArgs).topK : 3;
    const hits = await searchTenantKnowledge(db, tenantId, query, topK);
    const filtered = name === 'search_catalog' ? hits.filter((h) => h.isPriceSource) : hits;
    const finalHits = filtered.length > 0 ? filtered : hits;
    if (finalHits[0]) {
      const first = finalHits[0];
      const doc = await db
        .select()
        .from(knowledgeDocs)
        .where(eq(knowledgeDocs.id, first.docId))
        .get();
      if (doc) {
        await db
          .update(knowledgeDocs)
          .set({ usageCount: doc.usageCount + 1 })
          .where(eq(knowledgeDocs.id, doc.id));
      }
    }
    return {
      ok: true,
      summary:
        finalHits.length > 0
          ? `Encontrou ${finalHits.length} trecho(s), topo: ${finalHits[0]?.citation ?? ''}`
          : 'Nenhum trecho encontrado na base.',
      data: { hits: finalHits },
    };
  }

  if (name === 'check_availability') {
    const parsed = toolSchemas.check_availability.parse(rawArgs);
    const booked = await db
      .select({ startsAt: appointments.startsAt })
      .from(appointments)
      .where(and(eq(appointments.tenantId, tenantId), eq(appointments.status, 'confirmed')));
    const bookedTimes = new Set(
      booked
        .filter((a) => a.startsAt.startsWith(parsed.dateIso))
        .map((a) => a.startsAt.slice(11, 16)),
    );
    const available = DEFAULT_SLOTS.filter((slot) => !bookedTimes.has(slot));
    return {
      ok: true,
      summary: `${available.length} horários livres em ${parsed.dateIso}.`,
      data: { dateIso: parsed.dateIso, available },
    };
  }

  if (name === 'book_appointment') {
    const parsed = toolSchemas.book_appointment.parse(rawArgs);
    const id = newId('apt');
    const now = new Date().toISOString();
    await db.insert(appointments).values({
      id,
      tenantId,
      leadId: parsed.leadId,
      title: parsed.title,
      startsAt: parsed.startsAt,
      endsAt: parsed.endsAt,
      status: 'confirmed',
      reminderSent: 0,
      createdAt: now,
    });
    await db
      .update(leads)
      .set({ stage: 'agendada', lastMessageAt: now })
      .where(and(eq(leads.id, parsed.leadId), eq(leads.tenantId, tenantId)));
    return {
      ok: true,
      summary: `Agendamento confirmado (${parsed.startsAt}).`,
      data: { appointmentId: id, startsAt: parsed.startsAt },
    };
  }

  if (name === 'create_or_update_lead') {
    const parsed = toolSchemas.create_or_update_lead.parse(rawArgs);
    const now = new Date().toISOString();
    await db
      .update(leads)
      .set({
        stage: parsed.stage as LeadStage,
        ...(parsed.summary ? { summary: parsed.summary } : {}),
        lastMessageAt: now,
      })
      .where(and(eq(leads.id, parsed.leadId), eq(leads.tenantId, tenantId)));
    return {
      ok: true,
      summary: `Lead movido para ${parsed.stage}.`,
      data: { stage: parsed.stage },
    };
  }

  if (name === 'transfer_to_human') {
    const parsed = toolSchemas.transfer_to_human.parse(rawArgs);
    await db
      .update(leads)
      .set({ needsHuman: 1 })
      .where(and(eq(leads.id, parsed.leadId), eq(leads.tenantId, tenantId)));
    return {
      ok: true,
      summary: `Encaminhado ao time: ${parsed.reason}`,
      data: { needsHuman: true, reason: parsed.reason },
    };
  }

  const parsed = toolSchemas.draft_reply.parse(rawArgs);
  return {
    ok: true,
    summary: 'Resposta redigida.',
    data: { text: parsed.text, citationAnchor: parsed.citationAnchor },
  };
}
