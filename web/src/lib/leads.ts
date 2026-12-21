import { apiFetch } from './api.js';

export type Stage = 'nova' | 'em-conversa' | 'agendada' | 'cliente' | 'perdida';
export const STAGES: Stage[] = ['nova', 'em-conversa', 'agendada', 'cliente', 'perdida'];
export const CHANNELS = ['whatsapp', 'widget', 'instagram', 'telegram', 'voz'] as const;

export interface LeadItem {
  id: string;
  name: string;
  contact: string;
  channel: string;
  stage: Stage;
  estimatedValueCents: number;
  summary: string;
  needsHuman: number;
  assignedHuman: number;
  lastMessageAt: string;
  photoUrl?: string;
  lostReason?: string;
  origin?: string;
  externalRef?: string;
  correlationId?: string;
}

export const fetchLead = (id: string) =>
  apiFetch<{ lead: LeadItem }>(`/api/leads/${id}`).then((r) => r.lead);

export const patchLead = (id: string, body: Record<string, unknown>) =>
  apiFetch<{ lead: LeadItem }>(`/api/leads/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  }).then((r) => r.lead);

/** Próximo passo natural do lead: mudar de etapa, marcar horário ou fechar a venda. */
export type NextStep = { kind: 'stage'; stage: Stage } | { kind: 'schedule' } | null;

export function nextStep(stage: Stage): NextStep {
  if (stage === 'nova') return { kind: 'stage', stage: 'em-conversa' };
  if (stage === 'em-conversa') return { kind: 'schedule' };
  if (stage === 'agendada') return { kind: 'stage', stage: 'cliente' };
  return null;
}
