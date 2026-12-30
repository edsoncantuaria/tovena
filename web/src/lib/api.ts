import { LOCALES, t, type Locale } from '../i18n/messages.js';

export interface SessionUser {
  userId: string;
  tenantId: string;
  email: string;
  userName: string;
  tenantName: string;
  tenantSlug: string;
  locale: string;
  planId: string;
  billingCycle: string;
  isDemo: boolean;
}

/** Sem resposta do servidor: a sessão continua valendo, só a rede falhou. */
export class NetworkError extends Error {}

export const SESSION_EXPIRED_EVENT = 'tovena:sessao';

const currentLocale = (): Locale => {
  const lang = document.documentElement.lang;
  return LOCALES.includes(lang as Locale) ? (lang as Locale) : 'pt-BR';
};

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      credentials: 'include',
      ...init,
      headers: { 'content-type': 'application/json', ...(init?.headers ?? {}) },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new NetworkError(t(currentLocale(), 'common.networkError'));
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    if (res.status === 401 && !url.startsWith('/api/auth/')) {
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      throw new Error(t(currentLocale(), 'common.sessionExpired'));
    }
    throw new Error(data.error ?? `Erro HTTP ${res.status}`);
  }
  return data;
}

export { formatBrl } from './format.js';
