import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../src/db/client.js';
import { invoices } from '../src/db/schema.js';
import type { Env } from '../src/env.js';
import { csvCell, toCsv } from '../src/lib/csv.js';
import { defaultLimiter } from '../src/lib/rate-limit.js';
import { buildFunnelReport } from '../src/reports/funnel.js';
import { assertDemoSeedAllowed } from './support/seed-demo.js';
import { apiClient, cookieOf, createTestEnv, type TestEnv } from './support/test-env.js';

describe('CSV', () => {
  it('neutraliza fórmulas e escapa aspas, vírgulas e quebras de linha', () => {
    expect(csvCell('=SOMA(A1)')).toBe("'=SOMA(A1)");
    expect(csvCell('+55 21 99999-0000')).toBe("'+55 21 99999-0000");
    expect(csvCell('diz "oi", tchau')).toBe('"diz ""oi"", tchau"');
    expect(csvCell(null)).toBe('');
    expect(toCsv(['a', 'b'], [[1, 'x\ny']])).toBe('\uFEFFa,b\r\n1,"x\ny"\r\n');
  });
});

describe('Relatório do funil', () => {
  it('conta só o período, por canal, e soma apenas o que foi pago no período', () => {
    const now = new Date('2026-12-20T12:00:00Z');
    const report = buildFunnelReport({
      days: 7,
      now,
      leads: [
        {
          stage: 'cliente',
          channel: 'whatsapp',
          estimatedValueCents: 5000,
          createdAt: '2026-12-18T10:00:00Z',
        },
        {
          stage: 'nova',
          channel: 'widget',
          estimatedValueCents: 0,
          createdAt: '2026-12-19T10:00:00Z',
        },
        {
          stage: 'cliente',
          channel: 'widget',
          estimatedValueCents: 100,
          createdAt: '2026-10-01T10:00:00Z',
        },
      ],
      appointmentStatuses: [
        { status: 'done', startsAt: '2026-12-19T09:00:00' },
        { status: 'cancelled', startsAt: '2026-11-01T09:00:00' },
      ],
      invoices: [
        { paidCents: 9700, paidAt: '2026-12-19T00:00:00Z' },
        { paidCents: 19700, paidAt: '2026-09-01T00:00:00Z' },
      ],
    });
    expect(report).toMatchObject({
      newLeads: 2,
      customers: 1,
      conversionPercent: 50,
      appointments: { done: 1, cancelled: 0, confirmed: 0 },
      paidCents: 9700,
    });
    expect(report.byChannel).toEqual([
      { channel: 'whatsapp', leads: 1, customers: 1 },
      { channel: 'widget', leads: 1, customers: 0 },
    ]);
  });
});

describe('Seed de demonstração', () => {
  it('é recusado quando o ambiente é de produção', () => {
    expect(() => assertDemoSeedAllowed({ TOVENA_ENV: 'production' })).toThrow(/produção/);
    expect(() => assertDemoSeedAllowed({ NODE_ENV: 'production' })).toThrow(/produção/);
    expect(() => assertDemoSeedAllowed({ NODE_ENV: 'development' })).not.toThrow();
  });
});

describe('Cobrança: cancelar e recibo', () => {
  let testEnv: TestEnv;
  let env: Env;
  beforeAll(async () => {
    testEnv = await createTestEnv();
    env = testEnv.env;
  });
  afterAll(async () => {
    await testEnv.dispose();
  });

  it('cancela a fatura aberta, preserva o pago na parcial e emite recibo só com pagamento', async () => {
    defaultLimiter.reset();
    const reg = await apiClient(env)('/api/auth/register', {
      body: {
        businessName: 'Studio Cobrança',
        email: 'cob@example.com',
        password: 'senha-forte-1',
      },
    });
    const { session } = (await reg.json()) as { session: { tenantId: string } };
    const api = apiClient(env, cookieOf(reg));
    const db = createDb(env.DB);
    const base = {
      tenantId: session.tenantId,
      planId: 'base',
      billingCycle: 'monthly',
      amountCents: 9700,
      paymentMethod: 'partial_50',
      provider: 'mercadopago',
      dueAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };
    await db.insert(invoices).values([
      {
        ...base,
        id: 'inv_open',
        receiptNumber: 'TV-T-1',
        status: 'pending',
        chargeCents: 4850,
        checkoutUrl: 'https://mp.test/a',
        remainingCents: 9700,
      },
      {
        ...base,
        id: 'inv_half',
        receiptNumber: 'TV-T-2',
        status: 'partial',
        paidCents: 4850,
        remainingCents: 4850,
        chargeCents: 4850,
        checkoutUrl: 'https://mp.test/b',
        paidAt: new Date().toISOString(),
      },
      {
        ...base,
        id: 'inv_paid',
        receiptNumber: 'TV-T-3',
        status: 'paid',
        paidCents: 9700,
        remainingCents: 0,
        paidAt: new Date().toISOString(),
      },
    ]);

    const open = (await (
      await api('/api/billing/invoices/inv_open/cancel', { body: {} })
    ).json()) as {
      invoice: { status: string; checkoutUrl: string | null };
    };
    expect(open.invoice).toMatchObject({ status: 'cancelled', checkoutUrl: null });
    expect((await api('/api/billing/invoices/inv_open/pay', { body: {} })).status).toBe(404);
    expect((await api('/api/billing/invoices/inv_open/receipt')).status).toBe(409);

    const half = (await (
      await api('/api/billing/invoices/inv_half/cancel', { body: {} })
    ).json()) as {
      invoice: { status: string; paidCents: number; checkoutUrl: string | null };
    };
    expect(half.invoice).toMatchObject({ status: 'partial', paidCents: 4850, checkoutUrl: null });

    expect((await api('/api/billing/invoices/inv_paid/cancel', { body: {} })).status).toBe(409);
    const receipt = (await (await api('/api/billing/invoices/inv_half/receipt')).json()) as {
      receipt: { business: string; paidCents: number; remainingCents: number };
    };
    expect(receipt.receipt).toMatchObject({
      business: 'Studio Cobrança',
      paidCents: 4850,
      remainingCents: 4850,
    });

    const other = await apiClient(env)('/api/auth/register', {
      body: { businessName: 'Outra Conta', email: 'outra@example.com', password: 'senha-forte-1' },
    });
    const intruder = apiClient(env, cookieOf(other));
    expect((await intruder('/api/billing/invoices/inv_half/receipt')).status).toBe(404);
    expect((await intruder('/api/billing/invoices/inv_half/cancel', { body: {} })).status).toBe(
      404,
    );
    const csv = await (await api('/api/export/invoices.csv')).text();
    expect(csv).toContain('TV-T-2');
    expect(await (await intruder('/api/export/invoices.csv')).text()).not.toContain('TV-T-2');
  });
});
