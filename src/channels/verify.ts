import { hmacSha256Hex, timingSafeEqual } from '../lib/crypto.js';

export async function verifyMetaSignature(
  rawBody: string,
  headerValue: string | undefined,
  appSecret: string | undefined,
): Promise<boolean> {
  if (!appSecret || !headerValue) return false;
  const prefix = 'sha256=';
  if (!headerValue.startsWith(prefix)) return false;
  const provided = headerValue.slice(prefix.length).trim().toLowerCase();
  const expected = await hmacSha256Hex(appSecret, rawBody);
  return timingSafeEqual(provided, expected);
}

export function verifyHeaderSecret(
  headerValue: string | undefined,
  expectedSecret: string | undefined,
): boolean {
  if (!expectedSecret || !headerValue) return false;
  return timingSafeEqual(headerValue.trim(), expectedSecret.trim());
}

export async function verifyStripeSignature(
  rawBody: string,
  sigHeader: string | undefined,
  webhookSecret: string | undefined,
): Promise<boolean> {
  if (!webhookSecret || !sigHeader) return false;
  const parts = Object.fromEntries(
    sigHeader.split(',').map((kv) => {
      const [k, v] = kv.split('=');
      return [k?.trim() ?? '', v?.trim() ?? ''];
    }),
  );
  const timestamp = parts['t'];
  const v1 = parts['v1'];
  if (!timestamp || !v1) return false;
  const expected = await hmacSha256Hex(webhookSecret, `${timestamp}.${rawBody}`);
  return timingSafeEqual(v1.toLowerCase(), expected);
}

/** Mercado Pago: x-signature = "ts=<epoch>,v1=<hmac>" sobre "id:<data.id>;request-id:<x-request-id>;ts:<ts>;". */
export async function verifyMercadoPagoSignature(
  sigHeader: string | undefined,
  requestId: string | undefined,
  dataId: string,
  secret: string | undefined,
): Promise<boolean> {
  if (!secret || !sigHeader || !requestId || !dataId) return false;
  const parts = Object.fromEntries(
    sigHeader.split(',').map((kv) => {
      const [k, ...v] = kv.split('=');
      return [k?.trim() ?? '', v.join('=').trim()];
    }),
  );
  const ts = parts['ts'];
  const v1 = parts['v1'];
  if (!ts || !v1) return false;
  const expected = await hmacSha256Hex(
    secret,
    `id:${dataId.toLowerCase()};request-id:${requestId};ts:${ts};`,
  );
  return timingSafeEqual(v1.toLowerCase(), expected);
}
