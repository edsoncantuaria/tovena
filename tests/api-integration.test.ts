import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Miniflare } from 'miniflare';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/index.js';
import type { Env } from '../src/env.js';
import { defaultLimiter } from '../src/lib/rate-limit.js';

let mf: Miniflare;
let env: Env;

beforeAll(async () => {
  mf = new Miniflare({
    modules: true,
    script: 'export default { fetch() { return new Response("ok"); } }',
    d1Databases: { DB: 'test-db' },
  });
  const d1 = await mf.getD1Database('DB');
  const sql = readFileSync(resolve('migrations/0001_initial.sql'), 'utf-8');
  const statements = sql
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
  for (const stmt of statements) {
    await d1.prepare(stmt).run();
  }
  env = {
    DB: d1,
    APP_URL: 'http://127.0.0.1:8791',
    AI_STUB: '1',
    STRIPE_WEBHOOK_SECRET: 'whsec_test',
    MERCADOPAGO_WEBHOOK_SECRET: 'mp_secret_test',
    WAHA_WEBHOOK_SECRET: 'waha_secret_test',
    TELEGRAM_WEBHOOK_SECRET: 'tg_secret_test',
  };
});

afterAll(async () => {
  await mf.dispose();
});

function extractCookie(res: Response): string {
  const raw = res.headers.get('set-cookie') ?? '';
  return raw.split(';')[0] ?? '';
}

describe('Pronto API integration', () => {
  it('registers owners, enforces tenant isolation, runs agent with citation, billing, and MCP', async () => {
    defaultLimiter.reset();

    // Register Tenant A
    const regA = await app.request(
      '/api/auth/register',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          businessName: 'Clínica Aurora',
          email: 'aurora@example.com',
          password: 'password123',
        }),
      },
      env,
    );
    expect(regA.status).toBe(201);
    const cookieA = extractCookie(regA);
    const { session: sessionA } = (await regA.json()) as { session: { tenantSlug: string } };

    // Register Tenant B
    const regB = await app.request(
      '/api/auth/register',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          businessName: 'Oficina Norte',
          email: 'norte@example.com',
          password: 'password123',
        }),
      },
      env,
    );
    expect(regB.status).toBe(201);
    const cookieB = extractCookie(regB);

    // Tenant A adds catalog document
    const docRes = await app.request(
      '/api/agent/knowledge',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({
          title: 'Tabela de Consultas',
          kind: 'document',
          isPriceSource: true,
          content: '# Consultas\nConsulta inicial de fisioterapia custa R$ 180.',
        }),
      },
      env,
    );
    expect(docRes.status).toBe(201);

    // Public widget asks a catalog question -> grounded citation
    const widgetRes = await app.request(
      `/api/channels/public/widget/${sessionA.tenantSlug}/message`,
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          senderName: 'Carlos',
          senderContact: 'carlos-1',
          text: 'Quanto custa a consulta inicial de fisioterapia?',
        }),
      },
      env,
    );
    expect(widgetRes.status).toBe(200);
    const widgetBody = (await widgetRes.json()) as {
      leadId: string;
      reply: string;
      citation: { docTitle: string } | null;
      needsHuman: boolean;
    };
    expect(widgetBody.citation?.docTitle).toBe('Tabela de Consultas');
    expect(widgetBody.needsHuman).toBe(false);

    // Tenant B cannot access Tenant A's lead (IDOR protection)
    const idorRes = await app.request(
      `/api/leads/${widgetBody.leadId}/messages`,
      { headers: { cookie: cookieB } },
      env,
    );
    expect(idorRes.status).toBe(404);

    // Forgot password fails visibly when SMTP/mailer is not configured
    const forgotRes = await app.request(
      '/api/auth/forgot',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'aurora@example.com' }),
      },
      env,
    );
    expect(forgotRes.status).toBe(503);

    // Billing checkout (annual 6x) + Mercado Pago webhook idempotency
    const checkoutRes = await app.request(
      '/api/billing/checkout',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({
          planId: 'rede',
          billingCycle: 'annual',
          paymentMethod: 'card_installments',
          installments: 6,
          provider: 'mercadopago',
        }),
      },
      env,
    );
    expect(checkoutRes.status).toBe(201);

    const wh1 = await app.request(
      '/api/webhooks/mercadopago',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-signature': 'mp_secret_test' },
        body: JSON.stringify({ id: 'mp_evt_99' }),
      },
      env,
    );
    expect(((await wh1.json()) as { duplicate: boolean }).duplicate).toBe(false);

    const wh2 = await app.request(
      '/api/webhooks/mercadopago',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-signature': 'mp_secret_test' },
        body: JSON.stringify({ id: 'mp_evt_99' }),
      },
      env,
    );
    expect(((await wh2.json()) as { duplicate: boolean }).duplicate).toBe(true);

    // MCP token + allowlist enforcement
    const mcpIssue = await app.request(
      '/api/agent/mcp-tokens',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({ name: 'Read Leads Only', allowedTools: ['list_leads'] }),
      },
      env,
    );
    expect(mcpIssue.status).toBe(201);
    const { rawToken } = (await mcpIssue.json()) as { rawToken: string };

    const mcpAllowed = await app.request(
      '/mcp',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${rawToken}` },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_leads' } }),
      },
      env,
    );
    expect(mcpAllowed.status).toBe(200);

    const mcpDenied = await app.request(
      '/mcp',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${rawToken}` },
        body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'get_agenda' } }),
      },
      env,
    );
    expect(mcpDenied.status).toBe(403);
  });
});
