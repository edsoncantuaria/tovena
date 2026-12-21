import type { SeloTom } from '../../components/Selo.js';

const PLAN_NAME: Record<string, string> = { base: 'Base', estudio: 'Estúdio', rede: 'Rede' };

export function planName(id: string): string {
  return PLAN_NAME[id] ?? id;
}

export const STATUS_TONE: Record<string, SeloTom> = {
  paid: 'ok',
  partial: 'aguardando',
  pending: 'aguardando',
  failed: 'falha',
  cancelled: 'falha',
};
