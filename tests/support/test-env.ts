import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Miniflare } from 'miniflare';
import { app } from '../../src/index.js';
import type { Env } from '../../src/env.js';

export interface TestEnv {
  env: Env;
  dispose: () => Promise<void>;
}

/** D1 em memória (Miniflare) com todas as migrações aplicadas e segredos de webhook de teste. */
export async function createTestEnv(): Promise<TestEnv> {
  const mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok"); } }',
    d1Databases: { DB: 'test-db' },
  });
  const d1 = await mf.getD1Database('DB');
  for (const file of readdirSync(resolve('migrations')).sort()) {
    const sql = readFileSync(resolve('migrations', file), 'utf-8');
    for (const stmt of sql
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)) {
      await d1.prepare(stmt).run();
    }
  }
  return {
    env: {
      DB: d1,
      APP_URL: 'http://127.0.0.1:8791',
      SESSION_SECRET: 'test-session-secret-for-ecosystem',
      STRIPE_WEBHOOK_SECRET: 'whsec_test',
      MERCADOPAGO_WEBHOOK_SECRET: 'mp_secret_test',
      WAHA_WEBHOOK_SECRET: 'waha_secret_test',
      TELEGRAM_WEBHOOK_SECRET: 'tg_secret_test',
    },
    dispose: () => mf.dispose(),
  };
}

export function cookieOf(res: Response): string {
  return (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
}

/** Cliente HTTP mínimo sobre o app Hono, com cookie de sessão opcional. */
export function apiClient(env: Env, cookie = '') {
  return async (path: string, init: { method?: string; body?: unknown } = {}) => {
    const res = await app.request(
      path,
      {
        method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
        headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      },
      env,
    );
    return res;
  };
}
