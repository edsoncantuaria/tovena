import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/index.js';
import { registerOwner } from '../src/auth/service.js';
import { createDb } from '../src/db/client.js';
import { passwordResets, users } from '../src/db/schema.js';
import { newId, sha256Hex } from '../src/lib/crypto.js';
import { createTestEnv, type TestEnv } from './support/test-env.js';

let testEnv: TestEnv;

beforeAll(async () => {
  testEnv = await createTestEnv();
});

afterAll(async () => {
  await testEnv.dispose();
});

const reset = (token: string) =>
  app.request(
    '/api/auth/reset',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ token, password: 'nova-senha-123' }),
    },
    testEnv.env,
  );

describe('password reset token', () => {
  it('stores only the SHA-256 and refuses the stored hash sent back as token', async () => {
    const db = createDb(testEnv.env.DB);
    await registerOwner(db, {
      businessName: 'Estúdio Reset',
      email: 'reset@example.com',
      password: 'password123',
      locale: 'pt-BR',
    });
    const user = (await db.select().from(users)).find((u) => u.email === 'reset@example.com');
    const rawToken = 'token-de-uso-unico-0123456789abcdef';
    const tokenHash = await sha256Hex(rawToken);
    const now = new Date();
    await db.insert(passwordResets).values({
      id: newId('rst'),
      userId: user!.id,
      tokenHash,
      expiresAt: new Date(now.getTime() + 60_000).toISOString(),
      createdAt: now.toISOString(),
    });

    expect((await reset(tokenHash)).status).toBe(400);
    expect((await reset(rawToken)).status).toBe(200);
    expect((await reset(rawToken)).status).toBe(400);
  });
});
