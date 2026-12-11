const PLAN_NAME: Record<string, string> = { base: 'Base', estudio: 'Estúdio', rede: 'Rede' };

export function planName(id: string): string {
  return PLAN_NAME[id] ?? id;
}

export const METHOD_LABEL: Record<string, string> = {
  pix: 'Pix',
  card_installments: 'Cartão parcelado',
  partial_50: 'Metade e metade',
};

export const STATUS_CHIP: Record<string, { label: string; tone: string }> = {
  paid: { label: 'pago', tone: 'chip-ok' },
  partial: { label: 'parcial (50%)', tone: 'chip-aguardando' },
  pending: { label: 'aguardando pagamento', tone: 'chip-aguardando' },
  failed: { label: 'falhou', tone: 'chip-falha' },
};
