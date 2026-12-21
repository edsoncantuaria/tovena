import { INTL_LOCALE, t, type Locale } from '../i18n/messages.js';

export function channelLabel(kind: string, locale: Locale = 'pt-BR'): string {
  const keys = ['whatsapp', 'widget', 'instagram', 'telegram', 'voz'];
  if (keys.includes(kind)) return t(locale, `channel.${kind}` as 'channel.widget');
  if (kind === 'ostiva') return 'Ostiva';
  return kind;
}

export function formatBrl(cents: number): string {
  const [whole = '0', fraction = '00'] = (cents / 100).toFixed(2).split('.');
  return `R$ ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.')},${fraction}`;
}

export function formatDate(iso: string, locale: Locale = 'pt-BR'): string {
  return new Date(iso).toLocaleDateString(INTL_LOCALE[locale]);
}

export function formatTime(iso: string, locale: Locale = 'pt-BR'): string {
  return new Date(iso).toLocaleTimeString(INTL_LOCALE[locale], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Horário de agenda (data local sem fuso): "sex., 21 dez. · 09:00". */
export function formatSlot(local: string, locale: Locale = 'pt-BR'): string {
  const day = new Date(`${local.slice(0, 10)}T12:00:00`).toLocaleDateString(INTL_LOCALE[locale], {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  });
  return `${day} · ${local.slice(11, 16)}`;
}

export function formatElapsed(iso: string, locale: Locale = 'pt-BR', now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return t(locale, 'common.now');
  if (minutes < 60) return t(locale, 'time.min', { n: minutes });
  if (minutes < 24 * 60) return t(locale, 'time.hour', { n: Math.floor(minutes / 60) });
  return formatDate(iso, locale).slice(0, 5);
}
