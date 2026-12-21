import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Env } from '../src/env.js';
import { defaultLimiter } from '../src/lib/rate-limit.js';
import { apiClient, cookieOf, createTestEnv, type TestEnv } from './support/test-env.js';

let testEnv: TestEnv;
let env: Env;

beforeAll(async () => {
  testEnv = await createTestEnv();
  env = testEnv.env;
});
afterAll(async () => {
  await testEnv.dispose();
});

async function register(name: string, email: string) {
  const res = await apiClient(env)('/api/auth/register', {
    body: { businessName: name, email, password: 'senha-forte-1' },
  });
  expect(res.status).toBe(201);
  const body = (await res.json()) as { session: { tenantSlug: string } };
  return { api: apiClient(env, cookieOf(res)), slug: body.session.tenantSlug };
}

function tomorrowAt(time: string): string {
  return `${new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)}T${time}:00`;
}

describe('Jornada Tovena: catálogo → conversa → funil → agenda → cobrança → exportação', () => {
  it('liga as telas com dados criados no fluxo e respeita o isolamento entre contas', async () => {
    defaultLimiter.reset();
    const a = await register('Clínica Aurora', 'aurora-j@example.com');
    const b = await register('Oficina Norte', 'norte-j@example.com');

    // catálogo (documento da base) → citado na conversa que chega pelo widget
    const doc = await a.api('/api/agent/knowledge', {
      body: {
        title: 'Tabela de Pilates',
        isPriceSource: true,
        content: '# Pilates\nMensalidade de pilates custa R$ 300.',
      },
    });
    expect(doc.status).toBe(201);
    const inbound = await apiClient(env)(`/api/channels/public/widget/${a.slug}/message`, {
      body: {
        senderName: 'Beatriz',
        senderContact: 'bia-1',
        text: 'Quanto custa a mensalidade de pilates?',
      },
    });
    const reply = (await inbound.json()) as {
      leadId: string;
      citation: { docTitle: string } | null;
    };
    expect(reply.citation?.docTitle).toBe('Tabela de Pilates');

    // o lead nasceu no funil com o canal de origem e o fio traz a fonte
    const list = (await (await a.api('/api/leads')).json()) as {
      leads: Array<{ id: string; channel: string; stage: string }>;
    };
    expect(list.leads.find((l) => l.id === reply.leadId)).toMatchObject({
      channel: 'widget',
      stage: 'em-conversa',
    });
    const thread = (await (await a.api(`/api/leads/${reply.leadId}/messages`)).json()) as {
      messages: Array<{ sender: string; sourceAnchor: string | null }>;
    };
    expect(thread.messages.some((m) => m.sender === 'agent' && m.sourceAnchor)).toBe(true);

    // a equipe responde e a conversa assume
    const human = await a.api(`/api/leads/${reply.leadId}/messages`, {
      body: { content: 'Oi, Beatriz! Posso reservar quinta às 10h30.' },
    });
    expect(human.status).toBe(201);

    // agenda: criar, conflito, remarcar, cancelar volta o lead para "Em conversa"
    const first = await a.api('/api/appointments', {
      body: {
        leadId: reply.leadId,
        title: 'Aula experimental',
        startsAt: tomorrowAt('10:30'),
        endsAt: tomorrowAt('11:30'),
      },
    });
    expect(first.status).toBe(201);
    const apt = ((await first.json()) as { appointment: { id: string } }).appointment;
    const afterBook = (await (await a.api('/api/leads')).json()) as {
      leads: Array<{ id: string; stage: string }>;
    };
    expect(afterBook.leads.find((l) => l.id === reply.leadId)?.stage).toBe('agendada');

    const clash = await a.api('/api/appointments', {
      body: {
        leadId: reply.leadId,
        title: 'Sobreposto',
        startsAt: tomorrowAt('11:00'),
        endsAt: tomorrowAt('12:00'),
      },
    });
    expect(clash.status).toBe(409);

    const moved = await a.api(`/api/appointments/${apt.id}`, {
      method: 'PATCH',
      body: { startsAt: tomorrowAt('14:00') },
    });
    expect(moved.status).toBe(200);
    const slots = (await (
      await a.api(`/api/appointments/availability?date=${tomorrowAt('09:00').slice(0, 10)}`)
    ).json()) as { available: string[] };
    expect(slots.available).toContain('10:30');
    expect(slots.available).not.toContain('14:00');

    // isolamento: a outra conta não vê, não remarca, não cancela, não exporta
    expect((await b.api(`/api/appointments/${apt.id}/cancel`, { body: {} })).status).toBe(404);
    expect(
      (
        await b.api(`/api/appointments/${apt.id}`, {
          method: 'PATCH',
          body: { startsAt: tomorrowAt('09:00') },
        })
      ).status,
    ).toBe(404);
    expect(
      ((await (await b.api('/api/appointments')).json()) as { appointments: unknown[] })
        .appointments,
    ).toHaveLength(0);
    const exportB = await (await b.api('/api/export/leads.csv')).text();
    expect(exportB).not.toContain('Beatriz');

    const cancelled = await a.api(`/api/appointments/${apt.id}/cancel`, { body: {} });
    expect(cancelled.status).toBe(200);
    expect((await a.api(`/api/appointments/${apt.id}/cancel`, { body: {} })).status).toBe(409);
    const afterCancel = (await (await a.api('/api/leads')).json()) as {
      leads: Array<{ id: string; stage: string }>;
    };
    expect(afterCancel.leads.find((l) => l.id === reply.leadId)?.stage).toBe('em-conversa');

    // perder com motivo, retomar, concluir venda
    const lost = await a.api(`/api/leads/${reply.leadId}`, {
      method: 'PATCH',
      body: { stage: 'perdida', lostReason: 'Achou caro' },
    });
    expect(((await lost.json()) as { lead: { lostReason: string } }).lead.lostReason).toBe(
      'Achou caro',
    );
    const resumed = await a.api(`/api/leads/${reply.leadId}`, {
      method: 'PATCH',
      body: { stage: 'em-conversa' },
    });
    expect(((await resumed.json()) as { lead: { lostReason: string } }).lead.lostReason).toBe('');
    await a.api(`/api/leads/${reply.leadId}`, { method: 'PATCH', body: { stage: 'cliente' } });

    // relatório e exportações com os dados criados acima
    const report = (await (await a.api('/api/reports/funnel?days=7')).json()) as {
      report: { newLeads: number; customers: number; byChannel: Array<{ channel: string }> };
    };
    expect(report.report).toMatchObject({ newLeads: 1, customers: 1 });
    expect(report.report.byChannel[0]?.channel).toBe('widget');
    const csv = await (await a.api('/api/export/leads.csv')).text();
    expect(csv).toContain('Beatriz');
    const conv = await (await a.api('/api/export/conversations.csv')).text();
    expect(conv).toContain('Posso reservar quinta');
    const backupRes = await a.api('/api/export/backup.json');
    expect(backupRes.headers.get('content-disposition')).toContain('.json');
    const backup = (await backupRes.json()) as Record<string, unknown[]>;
    expect(backup.leads).toHaveLength(1);
    expect(JSON.stringify(backup)).not.toContain('password_hash');

    // cobrança sem provedor configurado: erro visível 503, nada é criado
    const checkout = await a.api('/api/billing/checkout', {
      body: {
        planId: 'estudio',
        billingCycle: 'monthly',
        paymentMethod: 'pix',
        provider: 'stripe',
      },
    });
    expect(checkout.status).toBe(503);

    // sem sessão, nada é acessível
    expect((await apiClient(env)('/api/export/backup.json')).status).toBe(401);
    expect((await apiClient(env)('/api/appointments')).status).toBe(401);
  });

  it('cookie de sessão é Secure em https e a rota de recibo isola contas', async () => {
    defaultLimiter.reset();
    const res = await (
      await import('../src/index.js')
    ).app.request(
      'https://tovena.example/api/auth/register',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          businessName: 'Studio Seguro',
          email: 'seguro@example.com',
          password: 'senha-forte-1',
        }),
      },
      env,
    );
    const cookie = res.headers.get('set-cookie') ?? '';
    expect(cookie).toMatch(/^tovena_session=/);
    expect(cookie).toContain('Secure');
    expect(cookie).toContain('HttpOnly');
    const owner = apiClient(env, cookieOf(res));
    expect((await owner('/api/billing/invoices/inexistente/receipt')).status).toBe(404);
    expect((await owner('/api/billing/invoices/inexistente/cancel', { body: {} })).status).toBe(
      404,
    );
  });
});
