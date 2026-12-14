export interface FollowupCandidate {
  leadId: string;
  leadName: string;
  channel: string;
  lastMessageAt: string;
  hoursElapsed: number;
  eligible: boolean;
  skipReason: string | null;
}

const SOCIAL_WINDOW_HOURS = 24;

export function evaluateFollowupEligibility(
  lead: {
    id: string;
    name: string;
    channel: string;
    stage: string;
    needsHuman: number;
    lastMessageAt: string;
  },
  followupHours: number,
  nowMs = Date.now(),
): FollowupCandidate {
  const lastMs = Date.parse(lead.lastMessageAt);
  const hoursElapsed = Number(((nowMs - lastMs) / 3_600_000).toFixed(1));

  if (lead.stage === 'cliente' || lead.stage === 'perdida') {
    return {
      leadId: lead.id,
      leadName: lead.name,
      channel: lead.channel,
      lastMessageAt: lead.lastMessageAt,
      hoursElapsed,
      eligible: false,
      skipReason: 'Lead já encerrado.',
    };
  }
  if (lead.needsHuman === 1) {
    return {
      leadId: lead.id,
      leadName: lead.name,
      channel: lead.channel,
      lastMessageAt: lead.lastMessageAt,
      hoursElapsed,
      eligible: false,
      skipReason: 'Aguardando atendimento humano.',
    };
  }
  if (hoursElapsed < followupHours) {
    return {
      leadId: lead.id,
      leadName: lead.name,
      channel: lead.channel,
      lastMessageAt: lead.lastMessageAt,
      hoursElapsed,
      eligible: false,
      skipReason: 'Ainda dentro do prazo de resposta.',
    };
  }
  if (lead.channel === 'instagram' && hoursElapsed > SOCIAL_WINDOW_HOURS) {
    return {
      leadId: lead.id,
      leadName: lead.name,
      channel: lead.channel,
      lastMessageAt: lead.lastMessageAt,
      hoursElapsed,
      eligible: false,
      skipReason: 'Fora da janela de 24h do Instagram.',
    };
  }
  return {
    leadId: lead.id,
    leadName: lead.name,
    channel: lead.channel,
    lastMessageAt: lead.lastMessageAt,
    hoursElapsed,
    eligible: true,
    skipReason: null,
  };
}
