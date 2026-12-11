const CHANNEL_LABEL: Record<string, string> = {
  whatsapp: 'WhatsApp',
  widget: 'Site',
  instagram: 'Instagram',
  telegram: 'Telegram',
  voz: 'Voz',
};

export function channelLabel(kind: string): string {
  return CHANNEL_LABEL[kind] ?? kind;
}

export function formatBrl(cents: number): string {
  const [whole = '0', fraction = '00'] = (cents / 100).toFixed(2).split('.');
  return `R$ ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${fraction}`;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR');
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function formatElapsed(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h`;
  return formatDate(iso).slice(0, 5);
}
