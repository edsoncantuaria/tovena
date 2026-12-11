import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Miniflare } from 'miniflare';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { app } from '../src/index.js';
import type { Env } from '../src/env.js';
import { hmacSha256Hex } from '../src/lib/crypto.js';
import { fakeMercadoPago } from './support/fake-mercadopago.js';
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
  for (const file of readdirSync(resolve('migrations')).sort()) {
    const sql = readFileSync(resolve('migrations', file), 'utf-8');
    for (const stmt of sql
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean)) {
      await d1.prepare(stmt).run();
    }
  }
  env = {
    DB: d1,
    APP_URL: 'http://127.0.0.1:8791',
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

    // Billing: real provider checkout (double), signed webhook, provider confirmation, idempotency
    const mp = fakeMercadoPago();
    vi.stubGlobal('fetch', mp.fetch);
    const billingEnv: Env = {
      ...env,
      MERCADOPAGO_ACCESS_TOKEN: 'mp_token_test',
      MERCADOPAGO_API_BASE: 'https://mp.test',
    };
    const post = (path: string, body: unknown) =>
      app.request(
        path,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', cookie: cookieA },
          body: JSON.stringify(body),
        },
        billingEnv,
      );
    const readBilling = async () =>
      (await (
        await app.request('/api/billing', { headers: { cookie: cookieA } }, billingEnv)
      ).json()) as {
        currentPlan: { id: string };
        invoices: Array<{ id: string; status: string; paidCents: number; remainingCents: number }>;
      };

    const unconfigured = await app.request(
      '/api/billing/checkout',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({
          planId: 'rede',
          billingCycle: 'annual',
          paymentMethod: 'pix',
          provider: 'mercadopago',
        }),
      },
      env,
    );
    expect(unconfigured.status).toBe(503);

    const checkoutRes = await post('/api/billing/checkout', {
      planId: 'rede',
      billingCycle: 'annual',
      paymentMethod: 'card_installments',
      installments: 6,
      provider: 'mercadopago',
    });
    expect(checkoutRes.status).toBe(201);
    const checkout = (await checkoutRes.json()) as {
      checkoutUrl: string;
      invoice: { id: string; status: string };
    };
    expect(checkout.checkoutUrl).toContain('mp.test');
    expect(checkout.invoice.status).toBe('pending');
    expect(mp.preferences[0]?.installments).toBe(6);
    expect((await readBilling()).currentPlan.id).not.toBe('rede');

    const webhook = async (dataId: string, secret: string | null, eventId = 77) => {
      const ts = '1700000000';
      const headers: Record<string, string> = {
        'content-type': 'application/json',
        'x-request-id': 'req-1',
      };
      if (secret) {
        headers['x-signature'] =
          `ts=${ts},v1=${await hmacSha256Hex(secret, `id:${dataId};request-id:req-1;ts:${ts};`)}`;
      }
      return app.request(
        `/api/webhooks/mercadopago?data.id=${dataId}&type=payment`,
        {
          method: 'POST',
          headers,
          body: JSON.stringify({ id: eventId, type: 'payment', data: { id: dataId } }),
        },
        billingEnv,
      );
    };
    expect((await webhook('pay_1', null)).status).toBe(401);
    expect((await webhook('pay_1', 'wrong-secret')).status).toBe(401);

    mp.payments.set('pay_1', { invoiceId: checkout.invoice.id, status: 'pending', cents: 397000 });
    await webhook('pay_1', 'mp_secret_test', 70);
    expect((await readBilling()).invoices[0]?.status).toBe('pending');

    mp.payments.set('pay_1', { invoiceId: checkout.invoice.id, status: 'approved', cents: 397000 });
    const wh1 = await webhook('pay_1', 'mp_secret_test');
    expect(((await wh1.json()) as { duplicate: boolean }).duplicate).toBe(false);
    const wh2 = await webhook('pay_1', 'mp_secret_test');
    expect(((await wh2.json()) as { duplicate: boolean }).duplicate).toBe(true);
    const afterPay = await readBilling();
    expect(afterPay.currentPlan.id).toBe('rede');
    expect(afterPay.invoices[0]).toMatchObject({
      status: 'paid',
      paidCents: 397000,
      remainingCents: 0,
    });

    // Half now, half later: first half confirmed -> partial; balance goes through a second checkout
    const halfRes = await post('/api/billing/checkout', {
      planId: 'base',
      billingCycle: 'monthly',
      paymentMethod: 'partial_50',
      provider: 'mercadopago',
    });
    const half = (await halfRes.json()) as { invoice: { id: string } };
    expect(mp.preferences.at(-1)?.cents).toBe(4850);
    mp.payments.set('pay_2', { invoiceId: half.invoice.id, status: 'approved', cents: 4850 });
    await webhook('pay_2', 'mp_secret_test', 81);
    const partial = (await readBilling()).invoices.find((i) => i.id === half.invoice.id);
    expect(partial).toMatchObject({ status: 'partial', paidCents: 4850, remainingCents: 4850 });

    const balanceRes = await post(`/api/billing/invoices/${half.invoice.id}/pay`, {});
    expect(balanceRes.status).toBe(200);
    expect(mp.preferences.at(-1)?.cents).toBe(4850);
    // an approved payment with the wrong amount never settles the invoice
    mp.payments.set('pay_3', { invoiceId: half.invoice.id, status: 'approved', cents: 100 });
    await webhook('pay_3', 'mp_secret_test', 82);
    expect((await readBilling()).invoices.find((i) => i.id === half.invoice.id)?.status).toBe(
      'partial',
    );
    mp.payments.set('pay_4', { invoiceId: half.invoice.id, status: 'approved', cents: 4850 });
    await webhook('pay_4', 'mp_secret_test', 83);
    expect((await readBilling()).invoices.find((i) => i.id === half.invoice.id)).toMatchObject({
      status: 'paid',
      remainingCents: 0,
    });
    vi.unstubAllGlobals();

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
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'tools/call',
          params: { name: 'list_leads' },
        }),
      },
      env,
    );
    expect(mcpAllowed.status).toBe(200);

    const mcpDenied = await app.request(
      '/mcp',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${rawToken}` },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 2,
          method: 'tools/call',
          params: { name: 'get_agenda' },
        }),
      },
      env,
    );
    expect(mcpDenied.status).toBe(403);
  });
});
