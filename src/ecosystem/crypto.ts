import type { Env } from '../env.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const PREFIX = 'aes-gcm:v1:';

export class EcosystemKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EcosystemKeyError';
  }
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i] ?? 0);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const normalized = b64.trim();
  const binary = atob(normalized);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function hasEncryptionKey(
  env: Pick<Env, 'ECOSYSTEM_CONFIG_KEY' | 'SESSION_SECRET'>,
): boolean {
  return Boolean(env.ECOSYSTEM_CONFIG_KEY?.trim() || env.SESSION_SECRET?.trim());
}

async function resolveAesKey(
  env: Pick<Env, 'ECOSYSTEM_CONFIG_KEY' | 'SESSION_SECRET'>,
): Promise<CryptoKey> {
  const explicit = env.ECOSYSTEM_CONFIG_KEY?.trim();
  if (explicit) {
    let raw: Uint8Array;
    try {
      raw = base64ToBytes(explicit);
    } catch {
      throw new EcosystemKeyError('ECOSYSTEM_CONFIG_KEY inválida: informe 32 bytes em base64.');
    }
    if (raw.length !== 32) {
      throw new EcosystemKeyError(
        'ECOSYSTEM_CONFIG_KEY inválida: a chave decodificada precisa ter exatamente 32 bytes.',
      );
    }
    return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }

  const sessionSecret = env.SESSION_SECRET?.trim();
  if (sessionSecret) {
    const digest = await crypto.subtle.digest(
      'SHA-256',
      encoder.encode(`tovena:ecosystem-config:v1:${sessionSecret}`),
    );
    return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, [
      'encrypt',
      'decrypt',
    ]);
  }

  throw new EcosystemKeyError(
    'Chave de criptografia não configurada. Defina ECOSYSTEM_CONFIG_KEY ou SESSION_SECRET no ambiente.',
  );
}

export async function encryptEcosystemSecret(
  env: Pick<Env, 'ECOSYSTEM_CONFIG_KEY' | 'SESSION_SECRET'>,
  plaintext: string,
): Promise<string> {
  const key = await resolveAesKey(env);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(plaintext),
  );
  return `${PREFIX}${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(encrypted))}`;
}

export async function decryptEcosystemSecret(
  env: Pick<Env, 'ECOSYSTEM_CONFIG_KEY' | 'SESSION_SECRET'>,
  stored: string,
): Promise<string> {
  if (!stored.startsWith(PREFIX)) {
    throw new EcosystemKeyError('Formato de segredo cifrado inválido.');
  }
  const rest = stored.slice(PREFIX.length);
  const [ivB64, cipherB64] = rest.split(':');
  if (!ivB64 || !cipherB64) {
    throw new EcosystemKeyError('Formato de segredo cifrado incompleto.');
  }
  const key = await resolveAesKey(env);
  const iv = base64ToBytes(ivB64);
  const cipher = base64ToBytes(cipherB64);
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, cipher);
  return decoder.decode(decrypted);
}
