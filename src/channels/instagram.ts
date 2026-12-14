import { normalizeText } from '../lib/text.js';

export type InstagramIntent = 'question' | 'order' | 'complaint' | 'spam';

export function classifyInstagramDm(text: string): InstagramIntent {
  const norm = normalizeText(text);
  const spamSignals = [
    'ganhe dinheiro',
    'cripto',
    'bit.ly',
    'seguidores gratis',
    'free followers',
    'promo link',
  ];
  if (spamSignals.some((s) => norm.includes(s))) return 'spam';

  const complaintSignals = [
    'reclamacao',
    'horrivel',
    'estorno',
    'procon',
    'nunca mais',
    'complaint',
    'refund',
  ];
  if (complaintSignals.some((s) => norm.includes(s))) return 'complaint';

  const orderSignals = ['quero fechar', 'quero comprar', 'assinar', 'fechar plano', 'order', 'buy'];
  if (orderSignals.some((s) => norm.includes(s))) return 'order';

  return 'question';
}

export function isWithinMetaWindow(lastInboundIso: string, nowMs = Date.now()): boolean {
  const elapsedMs = nowMs - Date.parse(lastInboundIso);
  return Number.isFinite(elapsedMs) && elapsedMs >= 0 && elapsedMs <= 24 * 3_600_000;
}
