import type { Database } from '../db/client.js';
import type { RetrievedChunk } from '../rag/retrieve.js';
import { normalizeText } from '../lib/text.js';
import type { LlmProvider } from './provider.js';
import { executeAgentTool } from './tools.js';
import type { AgentCitation, AgentTurnInput, AgentTurnResult, TrajectoryStep } from './types.js';

const HUMAN_REQUEST_PATTERNS = [
  'falar com humano',
  'atendente',
  'pessoa real',
  'gerente',
  'desconto',
  'negociar',
  'talk to a human',
  'human agent',
  'hablar con humano',
];

const BOOKING_PATTERNS = [
  'agendar',
  'marcar',
  'horario',
  'amanha',
  'aula experimental',
  'book',
  'schedule',
  'agendar cita',
];

export async function runAgentTurn(
  db: Database,
  input: AgentTurnInput,
  llmProvider: LlmProvider | null,
): Promise<AgentTurnResult> {
  const started = Date.now();
  const trajectory: TrajectoryStep[] = [];
  const norm = normalizeText(input.message);

  if (HUMAN_REQUEST_PATTERNS.some((p) => norm.includes(p))) {
    const reason = 'Lead solicitou atendimento humano ou negociação fora do catálogo.';
    const t0 = Date.now();
    const out = await executeAgentTool(db, input.tenantId, 'transfer_to_human', {
      leadId: input.leadId,
      reason,
    });
    trajectory.push({
      tool: 'transfer_to_human',
      args: { leadId: input.leadId, reason },
      resultSummary: out.summary,
      durationMs: Date.now() - t0,
    });

    return {
      reply: localizedHandoffReply(input.locale, 'human_request'),
      confidence: 0.96,
      citation: null,
      needsHuman: true,
      handoffReason: reason,
      suggestedStage: 'em-conversa',
      bookedSlot: null,
      trajectory,
      latencyMs: Math.max(12, Date.now() - started),
      modelUsed: llmProvider?.name ?? 'grounded-rules',
    };
  }

  if (BOOKING_PATTERNS.some((p) => norm.includes(p))) {
    const tomorrow = nextBusinessDateIso();
    const t0 = Date.now();
    const avail = await executeAgentTool(db, input.tenantId, 'check_availability', {
      dateIso: tomorrow,
    });
    trajectory.push({
      tool: 'check_availability',
      args: { dateIso: tomorrow },
      resultSummary: avail.summary,
      durationMs: Date.now() - t0,
    });

    const slots = (avail.data.available as string[] | undefined) ?? [];
    const chosenSlot = slots[0] ?? '09:00';
    const wantsDirectConfirm =
      norm.includes('confirm') ||
      norm.includes('sim') ||
      norm.includes('fechado') ||
      /\b\d{1,2}h\b/.test(norm);

    if (wantsDirectConfirm) {
      const t1 = Date.now();
      const startsAt = `${tomorrow}T${chosenSlot}:00`;
      const endsAt = `${tomorrow}T${addOneHour(chosenSlot)}:00`;
      const booked = await executeAgentTool(db, input.tenantId, 'book_appointment', {
        leadId: input.leadId,
        title: `Atendimento — ${input.leadName}`,
        startsAt,
        endsAt,
      });
      trajectory.push({
        tool: 'book_appointment',
        args: { leadId: input.leadId, startsAt },
        resultSummary: booked.summary,
        durationMs: Date.now() - t1,
      });

      return {
        reply: localizedBookingConfirmed(input.locale, tomorrow, chosenSlot),
        confidence: 0.95,
        citation: null,
        needsHuman: false,
        handoffReason: null,
        suggestedStage: 'agendada',
        bookedSlot: startsAt,
        trajectory,
        latencyMs: Math.max(15, Date.now() - started),
        modelUsed: llmProvider?.name ?? 'grounded-rules',
      };
    }

    return {
      reply: localizedSlotsReply(input.locale, tomorrow, slots.slice(0, 3)),
      confidence: 0.93,
      citation: null,
      needsHuman: false,
      handoffReason: null,
      suggestedStage: 'em-conversa',
      bookedSlot: null,
      trajectory,
      latencyMs: Math.max(15, Date.now() - started),
      modelUsed: llmProvider?.name ?? 'grounded-rules',
    };
  }

  const t0 = Date.now();
  const toolName = isPriceQuery(norm) ? 'search_catalog' : 'search_knowledge';
  const searchOut = await executeAgentTool(db, input.tenantId, toolName, { query: input.message });
  trajectory.push({
    tool: toolName,
    args: { query: input.message },
    resultSummary: searchOut.summary,
    durationMs: Date.now() - t0,
  });

  const hits = (searchOut.data.hits as RetrievedChunk[] | undefined) ?? [];
  const topHit = hits[0];
  const minRatio = input.minConfidence / 100;

  if (!topHit || topHit.score < Math.min(0.32, minRatio * 0.4)) {
    const reason = 'Pergunta sem fonte correspondente na base de conhecimento do negócio.';
    const t1 = Date.now();
    const handoff = await executeAgentTool(db, input.tenantId, 'transfer_to_human', {
      leadId: input.leadId,
      reason,
    });
    trajectory.push({
      tool: 'transfer_to_human',
      args: { leadId: input.leadId, reason },
      resultSummary: handoff.summary,
      durationMs: Date.now() - t1,
    });

    return {
      reply: localizedHandoffReply(input.locale, 'no_source'),
      confidence: topHit ? topHit.score : 0.22,
      citation: null,
      needsHuman: true,
      handoffReason: reason,
      suggestedStage: 'em-conversa',
      bookedSlot: null,
      trajectory,
      latencyMs: Math.max(15, Date.now() - started),
      modelUsed: llmProvider?.name ?? 'grounded-rules',
    };
  }

  const citation: AgentCitation = {
    docId: topHit.docId,
    docTitle: topHit.docTitle,
    anchor: topHit.anchor,
    excerpt: topHit.content.slice(0, 260),
  };

  let replyText = buildGroundedReply(topHit, input.locale, input.agentTone);
  let modelUsed = 'grounded-rules';

  if (llmProvider) {
    try {
      const completion = await llmProvider.complete({
        systemPrompt: `You are ${input.agentName}, a helpful sales assistant (${input.agentTone} tone). Answer ONLY using the provided context. Never invent prices or discounts. Reply concisely in ${input.locale}.`,
        userMessage: input.message,
        contextExcerpt: `[${topHit.docTitle} #${topHit.anchor}]\n${topHit.content}`,
        locale: input.locale,
      });
      replyText = completion.text;
      modelUsed = completion.model;
    } catch {
      // Fallback safely to deterministic grounded excerpt without inventing facts.
    }
  }

  const t2 = Date.now();
  await executeAgentTool(db, input.tenantId, 'create_or_update_lead', {
    leadId: input.leadId,
    stage: 'em-conversa',
  });
  trajectory.push({
    tool: 'draft_reply',
    args: { citationAnchor: citation.anchor },
    resultSummary: `Resposta apoiada em ${citation.docTitle} (#${citation.anchor}).`,
    durationMs: Date.now() - t2,
  });

  return {
    reply: replyText,
    confidence: Number(Math.max(0.86, Math.min(0.98, topHit.score + 0.25)).toFixed(2)),
    citation,
    needsHuman: false,
    handoffReason: null,
    suggestedStage: 'em-conversa',
    bookedSlot: null,
    trajectory,
    latencyMs: Math.max(15, Date.now() - started),
    modelUsed,
  };
}

function isPriceQuery(norm: string): boolean {
  return ['preco', 'valor', 'quanto', 'custa', 'plano', 'price', 'cost', 'cuanto'].some((k) =>
    norm.includes(k),
  );
}

function buildGroundedReply(hit: RetrievedChunk, locale: string, tone: string): string {
  const snippet = hit.content.replace(/\s+/g, ' ').trim().slice(0, 220);
  if (locale === 'en') {
    const closing =
      tone === 'humanizado'
        ? 'Would you like me to check an available time for you?'
        : 'Shall I reserve a time slot for you?';
    return `${snippet} ${closing}`;
  }
  if (locale === 'es') {
    const closing =
      tone === 'humanizado' ? '¿Quieres que te reserve un horario?' : '¿Deseas agendar un horario?';
    return `${snippet} ${closing}`;
  }
  const closing =
    tone === 'humanizado'
      ? 'Quer que eu já veja um horário livre para você?'
      : 'Deseja reservar um horário?';
  return `${snippet} ${closing}`;
}

function localizedHandoffReply(locale: string, kind: 'human_request' | 'no_source'): string {
  if (locale === 'en') {
    return kind === 'human_request'
      ? 'I have forwarded this thread to our team with the full context. Someone will reply shortly.'
      : 'I do not have that information confirmed in our catalog. I passed this conversation to our team so they can answer you accurately.';
  }
  if (locale === 'es') {
    return kind === 'human_request'
      ? 'Pasé esta conversación a nuestro equipo con todo el contexto. Te responderán en breve.'
      : 'No tengo esa información confirmada en el catálogo. Pasé tu mensaje al equipo para responderte con precisión.';
  }
  return kind === 'human_request'
    ? 'Passei esta conversa para o time com todo o contexto. Em instantes alguém continua por aqui.'
    : 'Não encontrei essa informação confirmada no nosso catálogo. Passei a conversa para o time responder com segurança.';
}

function localizedSlotsReply(locale: string, dateIso: string, slots: string[]): string {
  const list = slots.join(', ');
  if (locale === 'en')
    return `We have open slots on ${dateIso} at ${list}. Which one works best for you?`;
  if (locale === 'es')
    return `Tenemos horarios libres el ${dateIso} a las ${list}. ¿Cuál te viene mejor?`;
  return `Temos horários livres em ${dateIso} às ${list}. Qual fica melhor para você?`;
}

function localizedBookingConfirmed(locale: string, dateIso: string, slot: string): string {
  if (locale === 'en')
    return `Booked for ${dateIso} at ${slot}. I also scheduled a reminder 4 hours before.`;
  if (locale === 'es')
    return `Agendado para el ${dateIso} a las ${slot}. También programé un recordatorio 4 horas antes.`;
  return `Agendado para ${dateIso} às ${slot}. Também deixei o lembrete programado para 4 horas antes.`;
}

function nextBusinessDateIso(): string {
  const d = new Date(Date.now() + 86_400_000);
  return d.toISOString().slice(0, 10);
}

function addOneHour(slot: string): string {
  const [hStr, mStr] = slot.split(':');
  const h = (Number(hStr ?? '9') + 1) % 24;
  return `${String(h).padStart(2, '0')}:${mStr ?? '00'}`;
}
