import type { Env } from '../env.js';
import { hmacSha256Hex, randomToken } from '../lib/crypto.js';

export interface VoiceSessionToken {
  sessionId: string;
  token: string;
  expiresAt: string;
  providerUrl: string | null;
}

export async function issueVoiceSessionToken(
  env: Env,
  tenantId: string,
  slug: string,
): Promise<VoiceSessionToken> {
  const sessionId = `vox_${randomToken(8)}`;
  const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
  const signingKey =
    env.VOICE_PROVIDER_API_KEY || env.SESSION_SECRET || 'local-ephemeral-voice-key';
  const signature = await hmacSha256Hex(
    signingKey,
    `${sessionId}:${tenantId}:${slug}:${expiresAt}`,
  );
  return {
    sessionId,
    token: `${sessionId}.${signature.slice(0, 32)}`,
    expiresAt,
    providerUrl: env.VOICE_PROVIDER_URL ?? null,
  };
}
