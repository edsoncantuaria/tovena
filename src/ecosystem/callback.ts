import { newId } from '../lib/crypto.js';
import { signStandardWebhook } from './webhooks.js';

export type EcosystemEnvironment = 'sandbox' | 'production';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
export type SleepLike = (ms: number) => Promise<void>;

let customFetch: FetchLike | null = null;
let customSleep: SleepLike | null = null;

/** Permite injetar dublê de fetch/sleep em testes sem tráfego de rede real. */
export function setEcosystemCallbackTransport(opts: {
  fetch?: FetchLike | null;
  sleep?: SleepLike | null;
}): void {
  if ('fetch' in opts) customFetch = opts.fetch ?? null;
  if ('sleep' in opts) customSleep = opts.sleep ?? null;
}

const defaultSleep: SleepLike = (ms) => new Promise((r) => setTimeout(r, ms));

function isLoopbackHost(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

function isPrivateOrRestrictedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.localhost')
  ) {
    return true;
  }
  if (/^127\./.test(host)) return true;
  if (/^10\./.test(host)) return true;
  if (/^192\.168\./.test(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  if (/^0\./.test(host)) return true;
  const m172 = /^172\.(\d+)\./.exec(host);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  // IPv6 ULA (fc00::/7) ou link-local (fe80::/10)
  if (/^(fc|fd|fe[89ab])/i.test(host) && host.includes(':')) return true;
  return false;
}

/**
 * Proteção SSRF básica:
 * - production: exige https:// e bloqueia loopback, redes privadas e endereços internos.
 * - sandbox: permite https:// (exceto metadata/link-local) e http://localhost ou http://127.0.0.1 (dublê local).
 */
export function validateCallbackUrl(
  rawUrl: string,
  environment: EcosystemEnvironment,
): { ok: true; url: string } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'URL de callback inválida.' };
  }

  const protocol = parsed.protocol.toLowerCase();
  const hostname = parsed.hostname.toLowerCase();

  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URL de callback com credenciais embutidas recusada.' };
  }

  if (environment === 'production') {
    if (protocol !== 'https:') {
      return { ok: false, error: 'Em production, callback exige HTTPS.' };
    }
    if (isPrivateOrRestrictedHost(hostname)) {
      return {
        ok: false,
        error: 'URL de callback aponta para endereço privado ou local recusado em production.',
      };
    }
    return { ok: true, url: parsed.toString() };
  }

  // sandbox
  if (protocol === 'http:') {
    if (!isLoopbackHost(hostname)) {
      return {
        ok: false,
        error: 'Em sandbox, HTTP só é aceito para localhost ou 127.0.0.1.',
      };
    }
    return { ok: true, url: parsed.toString() };
  }

  if (protocol !== 'https:') {
    return { ok: false, error: 'Protocolo de callback não suportado.' };
  }

  if (/^169\.254\./.test(hostname) || hostname === '0.0.0.0') {
    return { ok: false, error: 'Endereço de callback recusado.' };
  }

  return { ok: true, url: parsed.toString() };
}

export interface FollowupCallbackInput {
  callbackUrl: string;
  secret: string;
  environment: EcosystemEnvironment;
  tenantRef: string;
  correlationId: string;
  receivedEventId: string;
  ecosystemEventId: string;
  leadId: string;
  appointmentId: string;
  maxAttempts?: number;
}

export interface CallbackDispatchResult {
  status: 'sent' | 'failed';
  attempts: number;
  lastError: string | null;
}

export async function dispatchFollowupCallback(
  input: FollowupCallbackInput,
): Promise<CallbackDispatchResult> {
  const checked = validateCallbackUrl(input.callbackUrl, input.environment);
  if (!checked.ok) {
    return { status: 'failed', attempts: 0, lastError: checked.error };
  }

  const envelope = {
    id: newId('evt'),
    type: 'followup.criado',
    version: 1,
    occurred_at: new Date().toISOString(),
    source: 'tovena',
    environment: input.environment,
    tenant_ref: input.tenantRef,
    correlation_id: input.correlationId,
    causation_id: input.receivedEventId,
    idempotency_key: `tovena:followup:${input.receivedEventId}`,
    data: {
      lead_id: input.leadId,
      followup_id: input.appointmentId,
      appointment_id: input.appointmentId,
      ecosystem_event_id: input.ecosystemEventId,
      status: 'criado',
    },
  };

  const rawBody = JSON.stringify(envelope);
  const webhookId = `wh_tovena_${input.ecosystemEventId}`;
  const maxAttempts = input.maxAttempts ?? 3;
  const doFetch: FetchLike = customFetch ?? ((u, init) => fetch(u, init));
  const doSleep: SleepLike = customSleep ?? defaultSleep;
  const backoffs = [50, 150];

  let lastError = 'Falha ao enviar callback.';
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const ts = Math.floor(Date.now() / 1000);
      const signature = await signStandardWebhook(input.secret, webhookId, ts, rawBody);
      const res = await doFetch(checked.url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'webhook-id': webhookId,
          'webhook-timestamp': String(ts),
          'webhook-signature': signature,
        },
        body: rawBody,
      });
      if (res.ok) {
        return { status: 'sent', attempts: attempt, lastError: null };
      }
      lastError = `HTTP ${res.status}`;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Erro de rede no callback.';
    }

    if (attempt < maxAttempts) {
      await doSleep(backoffs[attempt - 1] ?? 200);
    }
  }

  return { status: 'failed', attempts: maxAttempts, lastError };
}
