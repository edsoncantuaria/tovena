import { timingSafeEqual } from '../lib/crypto.js';
import { base64ToBytes, bytesToBase64 } from './crypto.js';

const encoder = new TextEncoder();
export const WEBHOOK_TOLERANCE_SECONDS = 300; // 5 minutos (passado e futuro)

/**
 * Decodifica o segredo no formato Standard Webhooks:
 * - "whsec_<base64>" -> bytes decodificados de base64
 * - segredo cru -> bytes UTF-8
 */
export function decodeWebhookSecret(secret: string): Uint8Array {
  if (secret.startsWith('whsec_')) {
    const rawPart = secret.slice('whsec_'.length).trim();
    if (!rawPart) throw new Error('Segredo whsec_ vazio.');
    try {
      const bytes = base64ToBytes(rawPart);
      if (bytes.length > 0) return bytes;
    } catch {
      // Se não for base64 válido, usa UTF-8 do segredo inteiro como fallback seguro.
    }
  }
  return encoder.encode(secret);
}

async function computeSignatureBase64(
  secret: string,
  webhookId: string,
  timestampSeconds: string,
  rawBody: string,
): Promise<string> {
  const keyBytes = decodeWebhookSecret(secret);
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signedContent = `${webhookId}.${timestampSeconds}.${rawBody}`;
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(signedContent));
  return bytesToBase64(new Uint8Array(sig));
}

export async function signStandardWebhook(
  secret: string,
  webhookId: string,
  timestampSeconds: number | string,
  rawBody: string,
): Promise<string> {
  const ts = String(timestampSeconds);
  const digest = await computeSignatureBase64(secret, webhookId, ts, rawBody);
  return `v1,${digest}`;
}

export interface StandardWebhookHeaders {
  webhookId: string;
  webhookTimestamp: string;
  webhookSignature: string;
}

export async function verifyStandardWebhook(
  secret: string,
  headers: StandardWebhookHeaders,
  rawBody: string,
  nowMs = Date.now(),
): Promise<boolean> {
  const id = headers.webhookId.trim();
  const tsStr = headers.webhookTimestamp.trim();
  const sigHeader = headers.webhookSignature.trim();
  if (!id || !tsStr || !sigHeader) return false;

  if (!/^\d+$/.test(tsStr)) return false;
  const tsSeconds = Number(tsStr);
  if (!Number.isSafeInteger(tsSeconds)) return false;

  const nowSeconds = Math.floor(nowMs / 1000);
  if (Math.abs(nowSeconds - tsSeconds) > WEBHOOK_TOLERANCE_SECONDS) {
    return false;
  }

  let expected: string;
  try {
    expected = await computeSignatureBase64(secret, id, tsStr, rawBody);
  } catch {
    return false;
  }

  const candidates = sigHeader.split(/\s+/).filter(Boolean);
  for (const token of candidates) {
    const commaIdx = token.indexOf(',');
    if (commaIdx <= 0) continue;
    const version = token.slice(0, commaIdx);
    const provided = token.slice(commaIdx + 1);
    if (version !== 'v1' || !provided) continue;
    if (timingSafeEqual(expected, provided)) return true;
  }
  return false;
}
