import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { app } from '../src/index.js';
import type { Env } from '../src/env.js';
import { defaultLimiter } from '../src/lib/rate-limit.js';
import { setEcosystemCallbackTransport } from '../src/ecosystem/callback.js';
import { signStandardWebhook, verifyStandardWebhook } from '../src/ecosystem/webhooks.js';
import { createTestEnv, cookieOf, type TestEnv } from './support/test-env.js';

const TEST_ENC_KEY = Buffer.from('0123456789abcdef0123456789abcdef').toString('base64');

let testEnv: TestEnv;
let baseEnv: Env;

beforeAll(async () => {
  testEnv = await createTestEnv();
  baseEnv = {
    ...testEnv.env,
    ECOSYSTEM_CONFIG_KEY: TEST_ENC_KEY,
  };
});

afterEach(() => {
  setEcosystemCallbackTransport({ fetch: null, sleep: null });
});

afterAll(async () => {
  await testEnv.dispose();
});

async function registerTenant(env: Env, businessName: string, email: string): Promise<string> {
  defaultLimiter.reset();
  const res = await app.request(
    '/api/auth/register',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ businessName, email, password: 'password123' }),
    },
    env,
  );
  expect(res.status).toBe(201);
  return cookieOf(res);
}

async function sendSignedEvent(
  env: Env,
  payload: Record<string, unknown>,
  opts: {
    secret: string;
    webhookId?: string;
    timestamp?: number;
    signatureOverride?: string;
    extraSignaturePrefix?: string;
  },
): Promise<Response> {
  const rawBody = JSON.stringify(payload);
  const webhookId = opts.webhookId ?? `wh_${Math.random().toString(36).slice(2, 12)}`;
  const timestamp = opts.timestamp ?? Math.floor(Date.now() / 1000);
  const computed = await signStandardWebhook(opts.secret, webhookId, timestamp, rawBody);
  const sigHeader =
    opts.signatureOverride ??
    (opts.extraSignaturePrefix ? `${opts.extraSignaturePrefix} ${computed}` : computed);

  return app.request(
    '/api/ecossistema/eventos',
    {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'webhook-id': webhookId,
        'webhook-timestamp': String(timestamp),
        'webhook-signature': sigHeader,
      },
      body: rawBody,
    },
    env,
  );
}

describe('Ecossistema v1 — descoberta, configuração, ingestão, idempotência, callback e isolamento', () => {
  it('expõe /.well-known/ecossistema.json público declarando somente o piloto lead.ganho → followup.criado', async () => {
    const res = await app.request('/.well-known/ecossistema.json', {}, baseEnv);
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      app: string;
      contract_version: number;
      environments: string[];
      emits: string[];
      consumes: string[];
      endpoints: { events: string; discovery: string };
      signature: string;
      module: {
        endpoints: { list: string; detail: string; complete: string; reschedule: string };
        scopes: string[];
        auth: string;
      };
    };
    expect(body.app).toBe('tovena');
    expect(body.contract_version).toBe(1);
    expect(body.environments).toEqual(['sandbox', 'production']);
    expect(body.emits).toEqual(['followup.criado']);
    expect(body.consumes).toEqual(['lead.ganho']);
    expect(body.endpoints).toEqual({
      events: '/api/ecossistema/eventos',
      discovery: '/.well-known/ecossistema.json',
    });
    expect(body.signature).toBe('standard-webhooks');
    expect(body.module).toEqual({
      endpoints: {
        list: '/api/ecossistema/modulo/followups',
        detail: '/api/ecossistema/modulo/followups/:id',
        complete: '/api/ecossistema/modulo/followups/:id/concluir',
        reschedule: '/api/ecossistema/modulo/followups/:id/remarcar',
      },
      scopes: ['followups:read', 'followups:write'],
      auth: 'bearer-api-key',
    });
    expect(JSON.stringify(body)).not.toContain('whsec_');
  });

  it('recusa salvar segredo com 503 quando nem ECOSYSTEM_CONFIG_KEY nem SESSION_SECRET estão configuradas', async () => {
    const noKeyEnv: Env = { ...testEnv.env };
    delete noKeyEnv.ECOSYSTEM_CONFIG_KEY;
    delete noKeyEnv.SESSION_SECRET;

    const cookie = await registerTenant(noKeyEnv, 'Estúdio Sem Chave', 'semchave@example.com');

    const cfgBefore = await app.request(
      '/api/ecossistema/config',
      { headers: { cookie } },
      noKeyEnv,
    );
    expect(cfgBefore.status).toBe(200);
    const beforeBody = (await cfgBefore.json()) as { keyConfigured: boolean };
    expect(beforeBody.keyConfigured).toBe(false);

    const saveRes = await app.request(
      '/api/ecossistema/config',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          environment: 'sandbox',
          source_app: 'ostiva',
          tenant_ref: 'emp_sem_chave',
          secret: 'whsec_c2VncmVkb190ZXN0ZV8zMl9ieXRlcw==',
        }),
      },
      noKeyEnv,
    );
    expect(saveRes.status).toBe(503);
    const errBody = (await saveRes.json()) as { error: string };
    expect(errBody.error).toMatch(/ECOSYSTEM_CONFIG_KEY|SESSION_SECRET/);
  });

  it('processa lead.ganho assinado, cria lead + follow-up visíveis, envia callback assinado e garante idempotência', async () => {
    const cookieA = await registerTenant(baseEnv, 'Clínica Piloto A', 'piloto-a@example.com');
    const secret = `whsec_${Buffer.from('segredo-piloto-ostiva-tovena-01').toString('base64')}`;
    const tenantRef = 'emp_ostiva_piloto_a';

    // Configura sandbox
    const saveRes = await app.request(
      '/api/ecossistema/config',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({
          environment: 'sandbox',
          source_app: 'ostiva',
          tenant_ref: tenantRef,
          secret,
        }),
      },
      baseEnv,
    );
    expect(saveRes.status).toBe(200);
    const saveText = await saveRes.text();
    expect(saveText).not.toContain(secret);
    expect(saveText).not.toContain('segredo-piloto');

    // GET config nunca devolve o segredo
    const listCfg = await app.request(
      '/api/ecossistema/config',
      { headers: { cookie: cookieA } },
      baseEnv,
    );
    expect(listCfg.status).toBe(200);
    const listCfgText = await listCfg.text();
    expect(listCfgText).not.toContain(secret);
    expect(listCfgText).toContain(tenantRef);

    // Dublê de callback que captura envelope e cabeçalhos Standard Webhooks
    const receivedCallbacks: Array<{
      url: string;
      headers: Record<string, string>;
      rawBody: string;
      json: Record<string, unknown>;
    }> = [];
    setEcosystemCallbackTransport({
      sleep: async () => undefined,
      fetch: async (url, init) => {
        const raw = String(init?.body ?? '');
        const hdrs = (init?.headers ?? {}) as Record<string, string>;
        receivedCallbacks.push({
          url,
          headers: hdrs,
          rawBody: raw,
          json: JSON.parse(raw) as Record<string, unknown>,
        });
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      },
    });

    const followupFuture = new Date(Date.now() + 2 * 3_600_000).toISOString();
    const payload = {
      id: 'evt_ostiva_001',
      type: 'lead.ganho',
      version: 1,
      occurred_at: new Date().toISOString(),
      source: 'ostiva',
      environment: 'sandbox',
      tenant_ref: tenantRef,
      correlation_id: 'corr_piloto_001',
      causation_id: 'cause_001',
      idempotency_key: 'idem_lead_ganho_001',
      data: {
        lead_ref: 'ost_lead_99',
        nome: 'Marina Duarte',
        contato: '+55 11 98888-1122',
        canal: 'whatsapp',
        valor_estimado_centavos: 450000,
        resumo: 'Contrato fechado no Ostiva para avaliação completa.',
        followup_at: followupFuture,
      },
      links: {
        status_callback: 'http://127.0.0.1:19999/callbacks/tovena',
      },
    };

    // Envia com múltiplas assinaturas separadas por espaço (primeira inválida, segunda válida)
    const eventRes = await sendSignedEvent(baseEnv, payload, {
      secret,
      webhookId: 'wh_evt_001',
      extraSignaturePrefix: 'v1,aW52YWxpZGE=',
    });
    expect(eventRes.status).toBe(201);
    const eventBody = (await eventRes.json()) as {
      status: string;
      event_id: string;
      lead_id: string;
      appointment_id: string;
      followup_id: string;
      correlation_id: string;
      callback_status: string;
    };
    expect(eventBody.status).toBe('processado');
    expect(eventBody.lead_id).toBeTruthy();
    expect(eventBody.appointment_id).toBeTruthy();
    expect(eventBody.followup_id).toBe(eventBody.appointment_id);
    expect(eventBody.correlation_id).toBe('corr_piloto_001');
    expect(eventBody.callback_status).toBe('sent');

    // Lead visível na listagem real de leads com origem, externalRef e correlationId
    const leadsRes = await app.request('/api/leads', { headers: { cookie: cookieA } }, baseEnv);
    expect(leadsRes.status).toBe(200);
    const { leads: leadList } = (await leadsRes.json()) as {
      leads: Array<{
        id: string;
        name: string;
        stage: string;
        channel: string;
        origin: string;
        externalRef: string;
        correlationId: string;
        estimatedValueCents: number;
      }>;
    };
    const createdLead = leadList.find((l) => l.id === eventBody.lead_id);
    expect(createdLead).toBeDefined();
    expect(createdLead?.name).toBe('Marina Duarte');
    expect(createdLead?.stage).toBe('cliente');
    expect(createdLead?.origin).toBe('ostiva');
    expect(createdLead?.externalRef).toBe('ost_lead_99');
    expect(createdLead?.correlationId).toBe('corr_piloto_001');
    expect(createdLead?.estimatedValueCents).toBe(450000);

    // Follow-up visível na listagem real de appointments
    const aptsRes = await app.request(
      '/api/appointments',
      { headers: { cookie: cookieA } },
      baseEnv,
    );
    expect(aptsRes.status).toBe(200);
    const { appointments: aptList } = (await aptsRes.json()) as {
      appointments: Array<{ id: string; leadId: string; title: string; status: string }>;
    };
    const createdApt = aptList.find((a) => a.id === eventBody.appointment_id);
    expect(createdApt).toBeDefined();
    expect(createdApt?.leadId).toBe(eventBody.lead_id);
    expect(createdApt?.status).toBe('confirmed');
    expect(createdApt?.title).toContain('Marina Duarte');

    // Callback recebido com envelope correto e assinatura Standard Webhooks válida
    expect(receivedCallbacks).toHaveLength(1);
    const cb = receivedCallbacks[0]!;
    expect(cb.url).toBe('http://127.0.0.1:19999/callbacks/tovena');
    expect(cb.json.type).toBe('followup.criado');
    expect(cb.json.source).toBe('tovena');
    expect(cb.json.version).toBe(1);
    expect(cb.json.environment).toBe('sandbox');
    expect(cb.json.tenant_ref).toBe(tenantRef);
    expect(cb.json.correlation_id).toBe('corr_piloto_001');
    expect(cb.json.causation_id).toBe('evt_ostiva_001');
    expect(cb.json.idempotency_key).toBe('tovena:followup:evt_ostiva_001');
    expect(cb.json.data).toMatchObject({
      lead_id: eventBody.lead_id,
      followup_id: eventBody.appointment_id,
      appointment_id: eventBody.appointment_id,
      ecosystem_event_id: eventBody.event_id,
      status: 'criado',
    });

    const sigOk = await verifyStandardWebhook(
      secret,
      {
        webhookId: cb.headers['webhook-id'] ?? '',
        webhookTimestamp: cb.headers['webhook-timestamp'] ?? '',
        webhookSignature: cb.headers['webhook-signature'] ?? '',
      },
      cb.rawBody,
    );
    expect(sigOk).toBe(true);

    // Replay 1: mesma idempotency_key com outro webhook-id -> mesmos IDs, sem duplicar nem reenviar callback
    const replayIdem = await sendSignedEvent(baseEnv, payload, {
      secret,
      webhookId: 'wh_evt_001_replay_idem',
    });
    expect(replayIdem.status).toBe(200);
    const replayIdemBody = (await replayIdem.json()) as {
      status: string;
      replay: boolean;
      lead_id: string;
      appointment_id: string;
    };
    expect(replayIdemBody.status).toBe('duplicado');
    expect(replayIdemBody.replay).toBe(true);
    expect(replayIdemBody.lead_id).toBe(eventBody.lead_id);
    expect(replayIdemBody.appointment_id).toBe(eventBody.appointment_id);
    expect(receivedCallbacks).toHaveLength(1);

    // Replay 2: mesmo webhook-id com outra idempotency_key -> mesmos IDs, sem duplicar
    const replayWh = await sendSignedEvent(
      baseEnv,
      { ...payload, id: 'evt_ostiva_001_b', idempotency_key: 'idem_lead_ganho_001_other' },
      { secret, webhookId: 'wh_evt_001' },
    );
    expect(replayWh.status).toBe(200);
    const replayWhBody = (await replayWh.json()) as {
      status: string;
      lead_id: string;
      appointment_id: string;
    };
    expect(replayWhBody.status).toBe('duplicado');
    expect(replayWhBody.lead_id).toBe(eventBody.lead_id);
    expect(replayWhBody.appointment_id).toBe(eventBody.appointment_id);
    expect(receivedCallbacks).toHaveLength(1);

    // Conferir que não houve duplicação nas listagens
    const leadsAfter = (await (
      await app.request('/api/leads', { headers: { cookie: cookieA } }, baseEnv)
    ).json()) as { leads: unknown[] };
    const aptsAfter = (await (
      await app.request('/api/appointments', { headers: { cookie: cookieA } }, baseEnv)
    ).json()) as { appointments: unknown[] };
    expect(leadsAfter.leads).toHaveLength(1);
    expect(aptsAfter.appointments).toHaveLength(1);

    // Eventos fora do piloto (lead.criado, campanha.iniciada) -> 202 ignorado sem efeito
    for (const ignoredType of ['lead.criado', 'campanha.iniciada']) {
      const ignoredRes = await sendSignedEvent(
        baseEnv,
        {
          ...payload,
          id: `evt_ignored_${ignoredType}`,
          type: ignoredType,
          idempotency_key: `idem_ignored_${ignoredType}`,
        },
        { secret },
      );
      expect(ignoredRes.status).toBe(202);
      const ignoredBody = (await ignoredRes.json()) as { status: string; callback_status: string };
      expect(ignoredBody.status).toBe('ignorado');
      expect(ignoredBody.callback_status).toBe('none');
    }
    const leadsStillOne = (await (
      await app.request('/api/leads', { headers: { cookie: cookieA } }, baseEnv)
    ).json()) as { leads: unknown[] };
    expect(leadsStillOne.leads).toHaveLength(1);
    expect(receivedCallbacks).toHaveLength(1);
  });

  it('rejeita assinatura inválida, timestamp fora da tolerância, tenant_ref desconhecido e config revogada com 401 sem efeito', async () => {
    const cookie = await registerTenant(baseEnv, 'Oficina Segura', 'segura@example.com');
    const rawSecret = 'segredo-cru-utf8-tovena-2026';
    const tenantRef = 'emp_oficina_segura';

    await app.request(
      '/api/ecossistema/config',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          environment: 'sandbox',
          source_app: 'ostiva',
          tenant_ref: tenantRef,
          secret: rawSecret,
        }),
      },
      baseEnv,
    );

    const basePayload = {
      id: 'evt_sec_1',
      type: 'lead.ganho',
      version: 1,
      occurred_at: new Date().toISOString(),
      source: 'ostiva',
      environment: 'sandbox',
      tenant_ref: tenantRef,
      correlation_id: 'corr_sec_1',
      idempotency_key: 'idem_sec_1',
      data: { nome: 'Lead Bloqueado' },
    };

    // Assinatura inválida
    const badSig = await sendSignedEvent(baseEnv, basePayload, {
      secret: rawSecret,
      signatureOverride: 'v1,YW55LWludmFsaWQtc2lnbmF0dXJl',
    });
    expect(badSig.status).toBe(401);

    // Timestamp expirado (> 5 min no passado)
    const oldTs = await sendSignedEvent(baseEnv, basePayload, {
      secret: rawSecret,
      timestamp: Math.floor(Date.now() / 1000) - 400,
    });
    expect(oldTs.status).toBe(401);

    // Timestamp no futuro (> 5 min)
    const futureTs = await sendSignedEvent(baseEnv, basePayload, {
      secret: rawSecret,
      timestamp: Math.floor(Date.now() / 1000) + 400,
    });
    expect(futureTs.status).toBe(401);

    // tenant_ref desconhecido
    const unknownRef = await sendSignedEvent(
      baseEnv,
      { ...basePayload, tenant_ref: 'emp_inexistente' },
      { secret: rawSecret },
    );
    expect(unknownRef.status).toBe(401);

    // Payload mínimo ausente (sem nome, contato ou lead_ref) -> 422 sem efeito
    const emptyData = await sendSignedEvent(
      baseEnv,
      { ...basePayload, id: 'evt_empty', idempotency_key: 'idem_empty', data: {} },
      { secret: rawSecret },
    );
    expect(emptyData.status).toBe(422);

    // Config revogada -> 401
    const revokeRes = await app.request(
      '/api/ecossistema/config/sandbox',
      { method: 'DELETE', headers: { cookie } },
      baseEnv,
    );
    expect(revokeRes.status).toBe(200);

    const afterRevoke = await sendSignedEvent(baseEnv, basePayload, { secret: rawSecret });
    expect(afterRevoke.status).toBe(401);

    // Nenhum lead nem evento gravado
    const leadsRes = (await (
      await app.request('/api/leads', { headers: { cookie } }, baseEnv)
    ).json()) as { leads: unknown[] };
    const eventsRes = (await (
      await app.request('/api/ecossistema/eventos', { headers: { cookie } }, baseEnv)
    ).json()) as { events: unknown[] };
    expect(leadsRes.leads).toHaveLength(0);
    expect(eventsRes.events).toHaveLength(0);
  });

  it('executa retry de callback (2 falhas + 3ª OK), registra falha permanente visível no log, suporta reenvio e aplica proteção SSRF em production', async () => {
    const cookie = await registerTenant(baseEnv, 'Escola Callback', 'callback@example.com');
    const secret = 'segredo-callback-retry-2026';
    const tenantRef = 'emp_escola_cb';

    await app.request(
      '/api/ecossistema/config',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          environment: 'sandbox',
          source_app: 'ostiva',
          tenant_ref: tenantRef,
          secret,
        }),
      },
      baseEnv,
    );

    // Caso 1: falha 2x e acerta na 3ª
    let calls = 0;
    setEcosystemCallbackTransport({
      sleep: async () => undefined,
      fetch: async () => {
        calls += 1;
        if (calls < 3) return new Response('bad gateway', { status: 502 });
        return new Response('ok', { status: 200 });
      },
    });

    const resRetry = await sendSignedEvent(
      baseEnv,
      {
        id: 'evt_cb_retry',
        type: 'lead.ganho',
        version: 1,
        occurred_at: new Date().toISOString(),
        source: 'ostiva',
        environment: 'sandbox',
        tenant_ref: tenantRef,
        correlation_id: 'corr_cb_retry',
        idempotency_key: 'idem_cb_retry',
        data: { name: 'Lucas Retry', contact: 'lucas@example.com' },
        links: { status_callback: 'http://localhost:19998/cb' },
      },
      { secret },
    );
    expect(resRetry.status).toBe(201);
    expect(((await resRetry.json()) as { callback_status: string }).callback_status).toBe('sent');
    expect(calls).toBe(3);

    // Caso 2: falha sempre -> 201 mesmo assim, callback_status failed visível no log
    setEcosystemCallbackTransport({
      sleep: async () => undefined,
      fetch: async () => new Response('down', { status: 503 }),
    });

    const resFail = await sendSignedEvent(
      baseEnv,
      {
        id: 'evt_cb_fail',
        type: 'lead.ganho',
        version: 1,
        occurred_at: new Date().toISOString(),
        source: 'ostiva',
        environment: 'sandbox',
        tenant_ref: tenantRef,
        correlation_id: 'corr_cb_fail',
        idempotency_key: 'idem_cb_fail',
        data: { name: 'Carla Falha' },
        links: { status_callback: 'http://127.0.0.1:19998/cb-fail' },
      },
      { secret },
    );
    expect(resFail.status).toBe(201);
    const failBody = (await resFail.json()) as { event_id: string; callback_status: string };
    expect(failBody.callback_status).toBe('failed');

    const logRes = await app.request('/api/ecossistema/eventos', { headers: { cookie } }, baseEnv);
    const logBody = (await logRes.json()) as {
      events: Array<{
        id: string;
        callbackStatus: string;
        callbackAttempts: number;
        callbackLastError: string | null;
      }>;
    };
    const retryRow = logBody.events.find((e) => e.id !== failBody.event_id);
    const failRow = logBody.events.find((e) => e.id === failBody.event_id);
    expect(retryRow?.callbackAttempts).toBe(3);
    expect(failRow?.callbackStatus).toBe('failed');
    expect(failRow?.callbackAttempts).toBe(3);
    expect(failRow?.callbackLastError).toBe('HTTP 503');

    // Reenvio manual via API autenticada quando destino se recupera
    setEcosystemCallbackTransport({
      sleep: async () => undefined,
      fetch: async () => new Response('ok', { status: 200 }),
    });
    const resendRes = await app.request(
      `/api/ecossistema/eventos/${failBody.event_id}/reenviar-callback`,
      { method: 'POST', headers: { cookie } },
      baseEnv,
    );
    expect(resendRes.status).toBe(200);
    const resendBody = (await resendRes.json()) as { event: { callbackStatus: string } };
    expect(resendBody.event.callbackStatus).toBe('sent');

    // Caso 3: SSRF em production (http://127.0.0.1 recusado sem chamar fetch)
    let ssrfFetchCalled = false;
    setEcosystemCallbackTransport({
      sleep: async () => undefined,
      fetch: async () => {
        ssrfFetchCalled = true;
        return new Response('ok', { status: 200 });
      },
    });
    await app.request(
      '/api/ecossistema/config',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({
          environment: 'production',
          source_app: 'ostiva',
          tenant_ref: 'emp_escola_prod',
          secret,
        }),
      },
      baseEnv,
    );
    const ssrfRes = await sendSignedEvent(
      baseEnv,
      {
        id: 'evt_prod_ssrf',
        type: 'lead.ganho',
        version: 1,
        occurred_at: new Date().toISOString(),
        source: 'ostiva',
        environment: 'production',
        tenant_ref: 'emp_escola_prod',
        correlation_id: 'corr_prod_ssrf',
        idempotency_key: 'idem_prod_ssrf',
        data: { name: 'Lead Prod SSRF' },
        links: { status_callback: 'http://127.0.0.1:9999/internal' },
      },
      { secret },
    );
    expect(ssrfRes.status).toBe(201);
    const ssrfBody = (await ssrfRes.json()) as { callback_status: string };
    expect(ssrfBody.callback_status).toBe('failed');
    expect(ssrfFetchCalled).toBe(false);
  });

  it('isola tenants e ambientes: sandbox nunca cai em production e tenant B nunca vê dados de A', async () => {
    const cookieA = await registerTenant(baseEnv, 'Estúdio Iso A', 'iso-a@example.com');
    const cookieB = await registerTenant(baseEnv, 'Estúdio Iso B', 'iso-b@example.com');
    const secretA = 'segredo-isolado-tenant-a-2026';
    const secretB = 'segredo-isolado-tenant-b-2026';

    // Tenant A configura apenas production
    await app.request(
      '/api/ecossistema/config',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({
          environment: 'production',
          source_app: 'ostiva',
          tenant_ref: 'ref_iso_a',
          secret: secretA,
        }),
      },
      baseEnv,
    );

    // Tenant B configura apenas sandbox
    await app.request(
      '/api/ecossistema/config',
      {
        method: 'PUT',
        headers: { 'content-type': 'application/json', cookie: cookieB },
        body: JSON.stringify({
          environment: 'sandbox',
          source_app: 'ostiva',
          tenant_ref: 'ref_iso_b',
          secret: secretB,
        }),
      },
      baseEnv,
    );

    // Evento sandbox para tenant A (que só tem production) -> 401
    const crossEnvA = await sendSignedEvent(
      baseEnv,
      {
        id: 'evt_cross_env_a',
        type: 'lead.ganho',
        version: 1,
        occurred_at: new Date().toISOString(),
        source: 'ostiva',
        environment: 'sandbox',
        tenant_ref: 'ref_iso_a',
        correlation_id: 'corr_cross_a',
        idempotency_key: 'idem_cross_a',
        data: { nome: 'Não Deve Entrar' },
      },
      { secret: secretA },
    );
    expect(crossEnvA.status).toBe(401);

    // Evento production para tenant B (que só tem sandbox) -> 401
    const crossEnvB = await sendSignedEvent(
      baseEnv,
      {
        id: 'evt_cross_env_b',
        type: 'lead.ganho',
        version: 1,
        occurred_at: new Date().toISOString(),
        source: 'ostiva',
        environment: 'production',
        tenant_ref: 'ref_iso_b',
        correlation_id: 'corr_cross_b',
        idempotency_key: 'idem_cross_b',
        data: { nome: 'Não Deve Entrar B' },
      },
      { secret: secretB },
    );
    expect(crossEnvB.status).toBe(401);

    // Evento production válido para A cria apenas em A
    const okA = await sendSignedEvent(
      baseEnv,
      {
        id: 'evt_ok_a',
        type: 'lead.ganho',
        version: 1,
        occurred_at: new Date().toISOString(),
        source: 'ostiva',
        environment: 'production',
        tenant_ref: 'ref_iso_a',
        correlation_id: 'corr_ok_a',
        idempotency_key: 'idem_ok_a',
        data: { nome: 'Cliente Exclusivo A' },
      },
      { secret: secretA },
    );
    expect(okA.status).toBe(201);
    const okABody = (await okA.json()) as { event_id: string };

    // Tenant B não vê o evento nem o lead de A, nem pode reenviar callback de A
    const logB = (await (
      await app.request('/api/ecossistema/eventos', { headers: { cookie: cookieB } }, baseEnv)
    ).json()) as { events: unknown[] };
    const leadsB = (await (
      await app.request('/api/leads', { headers: { cookie: cookieB } }, baseEnv)
    ).json()) as { leads: unknown[] };
    expect(logB.events).toHaveLength(0);
    expect(leadsB.leads).toHaveLength(0);

    const idorResend = await app.request(
      `/api/ecossistema/eventos/${okABody.event_id}/reenviar-callback`,
      { method: 'POST', headers: { cookie: cookieB } },
      baseEnv,
    );
    expect(idorResend.status).toBe(404);
  });

  it('API de módulo (casca Ostiva): chave única mascarada, listagem/concluir/remarcar sem sessão, escopos, revogação e isolamento', async () => {
    const cookieA = await registerTenant(baseEnv, 'Clínica Módulo A', 'mod-a@example.com');
    const cookieB = await registerTenant(baseEnv, 'Clínica Módulo B', 'mod-b@example.com');
    const secretSandbox = 'segredo-modulo-sandbox-2026';
    const secretProd = 'segredo-modulo-prod-2026';

    // Configura sandbox e production no tenant A
    for (const [envName, ref, sec] of [
      ['sandbox', 'ref_mod_a_sbx', secretSandbox],
      ['production', 'ref_mod_a_prd', secretProd],
    ] as const) {
      const r = await app.request(
        '/api/ecossistema/config',
        {
          method: 'PUT',
          headers: { 'content-type': 'application/json', cookie: cookieA },
          body: JSON.stringify({
            environment: envName,
            source_app: 'ostiva',
            tenant_ref: ref,
            secret: sec,
          }),
        },
        baseEnv,
      );
      expect(r.status).toBe(200);
    }

    // Cria um lead + agendamento MANUAL em A (não deve aparecer na API de módulo do ecossistema)
    const manualLeadRes = await app.request(
      '/api/leads',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({
          name: 'Lead Manual Local',
          channel: 'whatsapp',
          stage: 'em-conversa',
        }),
      },
      baseEnv,
    );
    expect(manualLeadRes.status).toBe(201);
    const manualLead = (await manualLeadRes.json()) as { lead: { id: string } };
    const manualStart = new Date(Date.now() + 24 * 3_600_000).toISOString().slice(0, 16);
    const manualEnd = new Date(Date.now() + 25 * 3_600_000).toISOString().slice(0, 16);
    const manualAptRes = await app.request(
      '/api/appointments',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({
          leadId: manualLead.lead.id,
          title: 'Consulta manual',
          startsAt: manualStart,
          endsAt: manualEnd,
        }),
      },
      baseEnv,
    );
    expect(manualAptRes.status).toBe(201);

    // Envia lead.ganho em sandbox e outro em production para A
    const sbxEvt = await sendSignedEvent(
      baseEnv,
      {
        id: 'evt_mod_sbx_1',
        type: 'lead.ganho',
        version: 1,
        occurred_at: new Date().toISOString(),
        source: 'ostiva',
        environment: 'sandbox',
        tenant_ref: 'ref_mod_a_sbx',
        correlation_id: 'corr_mod_sbx_1',
        idempotency_key: 'idem_mod_sbx_1',
        data: { nome: 'Cliente Sandbox Mod', contato: '+55 11 97777-0001' },
      },
      { secret: secretSandbox },
    );
    expect(sbxEvt.status).toBe(201);
    const sbxBody = (await sbxEvt.json()) as { followup_id: string; lead_id: string };

    const prdEvt = await sendSignedEvent(
      baseEnv,
      {
        id: 'evt_mod_prd_1',
        type: 'lead.ganho',
        version: 1,
        occurred_at: new Date().toISOString(),
        source: 'ostiva',
        environment: 'production',
        tenant_ref: 'ref_mod_a_prd',
        correlation_id: 'corr_mod_prd_1',
        idempotency_key: 'idem_mod_prd_1',
        data: { nome: 'Cliente Prod Mod', contato: '+55 11 97777-0002' },
      },
      { secret: secretProd },
    );
    expect(prdEvt.status).toBe(201);
    const prdBody = (await prdEvt.json()) as { followup_id: string };

    // Gera chave sandbox (read+write) em A -> devolve api_key uma única vez
    const createKeyRes = await app.request(
      '/api/ecossistema/modulo/chaves',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({
          environment: 'sandbox',
          scopes: ['followups:read', 'followups:write'],
        }),
      },
      baseEnv,
    );
    expect(createKeyRes.status).toBe(201);
    const createdKey = (await createKeyRes.json()) as {
      api_key: string;
      key: { id: string; keyPrefix: string; environment: string; scopes: string[] };
    };
    expect(createdKey.api_key).toMatch(/^tov_mod_[0-9a-f]{48}$/);
    expect(createdKey.key.keyPrefix.startsWith('tov_mod_')).toBe(true);

    // Listagem de chaves nunca retorna a chave crua
    const listKeysRes = await app.request(
      '/api/ecossistema/modulo/chaves',
      { headers: { cookie: cookieA } },
      baseEnv,
    );
    expect(listKeysRes.status).toBe(200);
    const listKeysText = await listKeysRes.text();
    expect(listKeysText).not.toContain(createdKey.api_key);
    expect(listKeysText).toContain(createdKey.key.keyPrefix);

    // Gera chave só-read em sandbox de A e chave em sandbox de B
    const readOnlyRes = await app.request(
      '/api/ecossistema/modulo/chaves',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieA },
        body: JSON.stringify({ environment: 'sandbox', scopes: ['followups:read'] }),
      },
      baseEnv,
    );
    const readOnlyKey = ((await readOnlyRes.json()) as { api_key: string }).api_key;

    const keyBRes = await app.request(
      '/api/ecossistema/modulo/chaves',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: cookieB },
        body: JSON.stringify({
          environment: 'sandbox',
          scopes: ['followups:read', 'followups:write'],
        }),
      },
      baseEnv,
    );
    const keyB = ((await keyBRes.json()) as { api_key: string }).api_key;

    // Sem chave -> 401
    const noAuth = await app.request('/api/ecossistema/modulo/followups', {}, baseEnv);
    expect(noAuth.status).toBe(401);

    // Listar com chave sandbox de A (sem cookie): devolve APENAS o follow-up sandbox (não manual, não production)
    const listMod = await app.request(
      '/api/ecossistema/modulo/followups',
      { headers: { authorization: `Bearer ${createdKey.api_key}` } },
      baseEnv,
    );
    expect(listMod.status).toBe(200);
    const listModBody = (await listMod.json()) as {
      environment: string;
      followups: Array<{
        id: string;
        lead: { id: string; nome: string; contato: string };
        status: string;
        correlation_id: string;
        origem: string;
        starts_at: string;
        ends_at: string;
      }>;
    };
    expect(listModBody.environment).toBe('sandbox');
    expect(listModBody.followups).toHaveLength(1);
    expect(listModBody.followups[0]).toMatchObject({
      id: sbxBody.followup_id,
      lead: { id: sbxBody.lead_id, nome: 'Cliente Sandbox Mod', contato: '+55 11 97777-0001' },
      status: 'confirmed',
      correlation_id: 'corr_mod_sbx_1',
      origem: 'ostiva',
    });

    // Chave sandbox de A não enxerga follow-up de production de A -> 404
    const crossEnvGet = await app.request(
      `/api/ecossistema/modulo/followups/${prdBody.followup_id}`,
      { headers: { authorization: `Bearer ${createdKey.api_key}` } },
      baseEnv,
    );
    expect(crossEnvGet.status).toBe(404);

    // Chave de B não vê nem altera follow-up de A -> lista vazia e 404
    const listB = await app.request(
      '/api/ecossistema/modulo/followups',
      { headers: { authorization: `Bearer ${keyB}` } },
      baseEnv,
    );
    expect(((await listB.json()) as { followups: unknown[] }).followups).toHaveLength(0);

    const completeByB = await app.request(
      `/api/ecossistema/modulo/followups/${sbxBody.followup_id}/concluir`,
      { method: 'POST', headers: { authorization: `Bearer ${keyB}` } },
      baseEnv,
    );
    expect(completeByB.status).toBe(404);

    // Chave só-read recebe 403 ao tentar concluir ou remarcar
    const readOnlyComplete = await app.request(
      `/api/ecossistema/modulo/followups/${sbxBody.followup_id}/concluir`,
      { method: 'POST', headers: { authorization: `Bearer ${readOnlyKey}` } },
      baseEnv,
    );
    expect(readOnlyComplete.status).toBe(403);

    // Remarcar para data passada -> 400
    const pastReschedule = await app.request(
      `/api/ecossistema/modulo/followups/${sbxBody.followup_id}/remarcar`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${createdKey.api_key}`,
        },
        body: JSON.stringify({ starts_at: '2020-01-01T10:00:00' }),
      },
      baseEnv,
    );
    expect(pastReschedule.status).toBe(400);

    // Remarcar para horário ocupado pelo agendamento manual -> 409
    const conflictReschedule = await app.request(
      `/api/ecossistema/modulo/followups/${sbxBody.followup_id}/remarcar`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${createdKey.api_key}`,
        },
        body: JSON.stringify({ starts_at: `${manualStart}:00` }),
      },
      baseEnv,
    );
    expect(conflictReschedule.status).toBe(409);

    // Remarcar para horário futuro livre preserva duração (30 min) e reflete na Agenda
    const futureSlot = new Date(Date.now() + 72 * 3_600_000);
    futureSlot.setMinutes(0, 0, 0);
    const futureStart = futureSlot.toISOString().slice(0, 19);
    const expectedEnd = new Date(futureSlot.getTime() + 30 * 60_000).toISOString().slice(0, 19);

    const okReschedule = await app.request(
      `/api/ecossistema/modulo/followups/${sbxBody.followup_id}/remarcar`,
      {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${createdKey.api_key}`,
        },
        body: JSON.stringify({ starts_at: futureStart }),
      },
      baseEnv,
    );
    expect(okReschedule.status).toBe(200);
    const rescheduledBody = (await okReschedule.json()) as {
      followup: { starts_at: string; ends_at: string; status: string };
    };
    expect(rescheduledBody.followup.starts_at).toBe(futureStart);
    expect(rescheduledBody.followup.ends_at).toBe(expectedEnd);

    // Concluir reflete na listagem de /api/appointments com status 'done'
    const okComplete = await app.request(
      `/api/ecossistema/modulo/followups/${sbxBody.followup_id}/concluir`,
      { method: 'POST', headers: { authorization: `Bearer ${createdKey.api_key}` } },
      baseEnv,
    );
    expect(okComplete.status).toBe(200);
    expect(((await okComplete.json()) as { followup: { status: string } }).followup.status).toBe(
      'done',
    );

    const agendaAfter = await app.request(
      '/api/appointments',
      { headers: { cookie: cookieA } },
      baseEnv,
    );
    const agendaRows = (
      (await agendaAfter.json()) as {
        appointments: Array<{ id: string; status: string; startsAt: string }>;
      }
    ).appointments;
    const synced = agendaRows.find((a) => a.id === sbxBody.followup_id);
    expect(synced?.status).toBe('done');
    expect(synced?.startsAt).toBe(futureStart);

    // Filtro ?status=done funciona
    const doneFiltered = await app.request(
      '/api/ecossistema/modulo/followups?status=done',
      { headers: { authorization: `Bearer ${createdKey.api_key}` } },
      baseEnv,
    );
    expect(((await doneFiltered.json()) as { followups: unknown[] }).followups).toHaveLength(1);

    // Revogar chave -> 401 imediato
    const revRes = await app.request(
      `/api/ecossistema/modulo/chaves/${createdKey.key.id}`,
      { method: 'DELETE', headers: { cookie: cookieA } },
      baseEnv,
    );
    expect(revRes.status).toBe(200);

    const afterRevoke = await app.request(
      '/api/ecossistema/modulo/followups',
      { headers: { authorization: `Bearer ${createdKey.api_key}` } },
      baseEnv,
    );
    expect(afterRevoke.status).toBe(401);
  });

  it('standalone sem dor: sem configuração do ecossistema, funil e agenda funcionam e evento é recusado sem efeito', async () => {
    const cookie = await registerTenant(baseEnv, 'Clínica Standalone', 'standalone@example.com');

    // Integrações vazia não bloqueia nada
    const cfg = await app.request('/api/ecossistema/config', { headers: { cookie } }, baseEnv);
    expect(cfg.status).toBe(200);
    expect(((await cfg.json()) as { configs: unknown[] }).configs).toHaveLength(0);
    const keys = await app.request(
      '/api/ecossistema/modulo/chaves',
      { headers: { cookie } },
      baseEnv,
    );
    expect(((await keys.json()) as { keys: unknown[] }).keys).toHaveLength(0);

    // Evento assinado sem config correspondente: 401 e nenhum lead criado
    const orphan = await sendSignedEvent(
      baseEnv,
      {
        id: 'evt_standalone_1',
        type: 'lead.ganho',
        version: 1,
        occurred_at: new Date().toISOString(),
        source: 'ostiva',
        environment: 'sandbox',
        tenant_ref: 'emp_sem_config',
        correlation_id: 'corr_standalone_1',
        idempotency_key: 'idem_standalone_1',
        data: { nome: 'Não Deve Entrar', contato: '+55 11 90000-0000' },
      },
      { secret: `whsec_${Buffer.from('segredo-sem-config-standalone').toString('base64')}` },
    );
    expect(orphan.status).toBe(401);

    // Operação standalone completa: lead manual + agendamento + concluir pela agenda
    const leadRes = await app.request(
      '/api/leads',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ name: 'Paciente Standalone', channel: 'whatsapp', stage: 'nova' }),
      },
      baseEnv,
    );
    expect(leadRes.status).toBe(201);
    const lead = ((await leadRes.json()) as { lead: { id: string } }).lead;

    const startsAt = new Date(Date.now() + 48 * 3_600_000).toISOString().slice(0, 16);
    const endsAt = new Date(Date.now() + 49 * 3_600_000).toISOString().slice(0, 16);
    const aptRes = await app.request(
      '/api/appointments',
      {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie },
        body: JSON.stringify({ leadId: lead.id, title: 'Avaliação', startsAt, endsAt }),
      },
      baseEnv,
    );
    expect(aptRes.status).toBe(201);
    const apt = ((await aptRes.json()) as { appointment: { id: string } }).appointment;

    const doneRes = await app.request(
      `/api/appointments/${apt.id}/complete`,
      { method: 'POST', headers: { cookie } },
      baseEnv,
    );
    expect(doneRes.status).toBe(200);

    const leadsRes = await app.request('/api/leads', { headers: { cookie } }, baseEnv);
    const leadNames = ((await leadsRes.json()) as { leads: Array<{ name: string }> }).leads.map(
      (l) => l.name,
    );
    expect(leadNames).toContain('Paciente Standalone');
    expect(leadNames).not.toContain('Não Deve Entrar');
  });
});
