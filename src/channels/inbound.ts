import { and, eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { channels, leads, messages, tenants } from '../db/schema.js';
import { newId } from '../lib/crypto.js';
import type { ChannelKind } from '../lib/validation.js';
import { runAgentTurn } from '../agent/loop.js';
import type { LlmProvider } from '../agent/provider.js';
import type { AgentTurnResult } from '../agent/types.js';
import { getPlanById } from '../billing/plans.js';
import { phoneKey } from '../lib/phone.js';

export interface InboundMessagePayload {
  tenantId: string;
  channel: ChannelKind;
  senderName: string;
  senderContact: string;
  text: string;
}

export interface InboundMessageOutcome {
  leadId: string;
  leadMessageId: string;
  replyMessageId: string | null;
  turn: AgentTurnResult | null;
  limitReached: boolean;
}

/**
 * O widget e a voz são públicos: quem escreve não prova identidade, então só
 * continuam conversas nascidas ali (nunca o lead de outro canal que use o mesmo contato).
 */
function isSameSender(
  lead: { contact: string; channel: string },
  { channel, senderContact }: InboundMessagePayload,
): boolean {
  if (!senderContact) return false;
  if (channel === 'widget' || channel === 'voz') {
    return lead.contact === senderContact && (lead.channel === 'widget' || lead.channel === 'voz');
  }
  if (lead.contact === senderContact) return true;
  const key = phoneKey(senderContact);
  return channel === 'whatsapp' && key !== '' && phoneKey(lead.contact) === key;
}

export async function processInboundMessage(
  db: Database,
  payload: InboundMessagePayload,
  llmProvider: LlmProvider | null,
): Promise<InboundMessageOutcome> {
  const tenant = await db.select().from(tenants).where(eq(tenants.id, payload.tenantId)).get();
  if (!tenant) throw new Error('TENANT_NOT_FOUND');

  const now = new Date().toISOString();
  const plan = getPlanById(tenant.planId);
  const existingLeads = await db.select().from(leads).where(eq(leads.tenantId, tenant.id));

  let lead = existingLeads.find((l) => isSameSender(l, payload));

  if (!lead) {
    if (existingLeads.length >= plan.maxConversationsPerMonth) {
      return {
        leadId: '',
        leadMessageId: '',
        replyMessageId: null,
        turn: null,
        limitReached: true,
      };
    }
    const leadId = newId('led');
    await db.insert(leads).values({
      id: leadId,
      tenantId: tenant.id,
      name: payload.senderName.trim() || 'Visitante',
      contact: payload.senderContact.trim(),
      channel: payload.channel,
      stage: 'nova',
      estimatedValueCents: 0,
      summary: payload.text.slice(0, 140),
      needsHuman: 0,
      assignedHuman: 0,
      lastMessageAt: now,
      createdAt: now,
    });
    lead = await db.select().from(leads).where(eq(leads.id, leadId)).get();
  }

  if (!lead) throw new Error('LEAD_CREATE_FAILED');

  const leadMessageId = newId('msg');
  await db.insert(messages).values({
    id: leadMessageId,
    tenantId: tenant.id,
    leadId: lead.id,
    sender: 'lead',
    channel: payload.channel,
    content: payload.text,
    createdAt: now,
  });

  await db
    .update(leads)
    .set({ lastMessageAt: now, summary: payload.text.slice(0, 160) })
    .where(and(eq(leads.id, lead.id), eq(leads.tenantId, tenant.id)));

  const chRow = await db
    .select()
    .from(channels)
    .where(and(eq(channels.tenantId, tenant.id), eq(channels.kind, payload.channel)))
    .get();
  if (chRow) {
    await db
      .update(channels)
      .set({ activityCount: chRow.activityCount + 1, updatedAt: now })
      .where(eq(channels.id, chRow.id));
  }

  if (lead.assignedHuman === 1) {
    return {
      leadId: lead.id,
      leadMessageId,
      replyMessageId: null,
      turn: null,
      limitReached: false,
    };
  }

  const turn = await runAgentTurn(
    db,
    {
      tenantId: tenant.id,
      leadId: lead.id,
      leadName: lead.name,
      channel: payload.channel,
      message: payload.text,
      locale: tenant.locale,
      agentName: tenant.agentName,
      agentTone: tenant.agentTone,
      minConfidence: tenant.minConfidence,
      openingHours: tenant.openingHours,
    },
    llmProvider,
  );

  const replyMessageId = newId('msg');
  await db.insert(messages).values({
    id: replyMessageId,
    tenantId: tenant.id,
    leadId: lead.id,
    sender: 'agent',
    channel: payload.channel,
    content: turn.reply,
    sourceDocId: turn.citation?.docId ?? null,
    sourceAnchor: turn.citation ? `${turn.citation.docTitle} · #${turn.citation.anchor}` : null,
    sourceExcerpt: turn.citation?.excerpt ?? null,
    latencyMs: turn.latencyMs,
    trajectoryJson: JSON.stringify({
      confidence: turn.confidence,
      model: turn.modelUsed,
      steps: turn.trajectory,
      handoffReason: turn.handoffReason,
    }),
    createdAt: new Date().toISOString(),
  });

  return { leadId: lead.id, leadMessageId, replyMessageId, turn, limitReached: false };
}
