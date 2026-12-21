import { z } from 'zod';
import { and, eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { knowledgeDocs, leads } from '../db/schema.js';
import { AppointmentError, availableSlots, createAppointment } from '../appointments/service.js';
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
    const available = await availableSlots(db, tenantId, parsed.dateIso);
    return {
      ok: true,
      summary: `${available.length} horários livres em ${parsed.dateIso}.`,
      data: { dateIso: parsed.dateIso, available },
    };
  }

  if (name === 'book_appointment') {
    const parsed = toolSchemas.book_appointment.parse(rawArgs);
    try {
      const created = await createAppointment(db, tenantId, parsed);
      return {
        ok: true,
        summary: `Agendamento confirmado (${created.startsAt}).`,
        data: { appointmentId: created.id, startsAt: created.startsAt },
      };
    } catch (err) {
      if (err instanceof AppointmentError) {
        return {
          ok: false,
          summary: `Agendamento recusado: ${err.code}.`,
          data: { code: err.code },
        };
      }
      throw err;
    }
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
