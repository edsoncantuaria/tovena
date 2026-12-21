import { Hono } from 'hono';
import { createDb } from '../db/client.js';
import type { Env } from '../env.js';
import { requireAuth, type AppContext, type AppVariables } from '../auth/middleware.js';
import {
  ECOSYSTEM_ENVIRONMENTS,
  ecosystemConfigInputSchema,
  ingestEcosystemEvent,
  listTenantConfigs,
  listTenantEvents,
  resendEventCallback,
  revokeTenantConfig,
  saveTenantConfig,
} from '../ecosystem/service.js';
import type { EcosystemEnvironment } from '../ecosystem/callback.js';
import {
  authenticateModuleKey,
  completeModuleFollowup,
  createModuleKey,
  getModuleFollowup,
  listModuleFollowups,
  listModuleKeys,
  moduleKeyInputSchema,
  rescheduleModuleFollowup,
  revokeModuleKey,
  type ModuleAuth,
  type ModuleScope,
} from '../ecosystem/module.js';

export const ecosystemRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

// 1) Ingestão pública de eventos do ecossistema (autenticada só por Standard Webhooks)
ecosystemRoutes.post('/eventos', async (c) => {
  const rawBody = await c.req.text();
  const db = createDb(c.env.DB);
  const result = await ingestEcosystemEvent(db, c.env, rawBody, {
    webhookId: c.req.header('webhook-id') ?? '',
    webhookTimestamp: c.req.header('webhook-timestamp') ?? '',
    webhookSignature: c.req.header('webhook-signature') ?? '',
  });
  return c.json(result.body, result.status);
});

// 2) Rotas autenticadas e isoladas por tenant
ecosystemRoutes.get('/config', requireAuth, async (c) => {
  const session = c.get('session');
  const db = createDb(c.env.DB);
  const data = await listTenantConfigs(db, session.tenantId, c.env);
  return c.json(data);
});

async function handleSaveConfig(c: AppContext) {
  const session = c.get('session');
  const body = await c.req.json().catch(() => null);
  const parsed = ecosystemConfigInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
  }
  const db = createDb(c.env.DB);
  const res = await saveTenantConfig(db, c.env, session.tenantId, parsed.data);
  if (!res.ok) {
    return c.json({ error: res.error }, res.status);
  }
  return c.json({ config: res.config }, 200);
}

ecosystemRoutes.put('/config', requireAuth, handleSaveConfig);
ecosystemRoutes.post('/config', requireAuth, handleSaveConfig);

ecosystemRoutes.delete('/config/:environment', requireAuth, async (c) => {
  const session = c.get('session');
  const envParam = c.req.param('environment') ?? '';
  if (!(ECOSYSTEM_ENVIRONMENTS as readonly string[]).includes(envParam)) {
    return c.json({ error: 'Ambiente inválido. Use sandbox ou production.' }, 400);
  }
  const sourceApp = c.req.query('source_app') ?? undefined;
  const db = createDb(c.env.DB);
  const res = await revokeTenantConfig(
    db,
    session.tenantId,
    envParam as EcosystemEnvironment,
    sourceApp,
  );
  return c.json({ ok: true, environment: envParam, ...res });
});

ecosystemRoutes.get('/eventos', requireAuth, async (c) => {
  const session = c.get('session');
  const db = createDb(c.env.DB);
  const events = await listTenantEvents(db, session.tenantId);
  return c.json({ events });
});

ecosystemRoutes.post('/eventos/:id/reenviar-callback', requireAuth, async (c) => {
  const session = c.get('session');
  const eventId = c.req.param('id') ?? '';
  const db = createDb(c.env.DB);
  const res = await resendEventCallback(db, c.env, session.tenantId, eventId);
  if (!res.ok) {
    return c.json({ error: res.error }, res.status);
  }
  return c.json({ event: res.event });
});

// 3) API de módulo para a casca Ostiva (visão única, sem login separado)
// Gestão de chaves: sessão autenticada do tenant; a chave aparece uma única vez.
ecosystemRoutes.post('/modulo/chaves', requireAuth, async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = moduleKeyInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Dados inválidos.' }, 400);
  }
  const db = createDb(c.env.DB);
  const created = await createModuleKey(db, c.get('session').tenantId, parsed.data);
  return c.json({ api_key: created.apiKey, key: created.key }, 201);
});

ecosystemRoutes.get('/modulo/chaves', requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const keys = await listModuleKeys(db, c.get('session').tenantId);
  return c.json({ keys });
});

ecosystemRoutes.delete('/modulo/chaves/:id', requireAuth, async (c) => {
  const db = createDb(c.env.DB);
  const ok = await revokeModuleKey(db, c.get('session').tenantId, c.req.param('id') ?? '');
  if (!ok) return c.json({ error: 'Chave não encontrada.' }, 404);
  return c.json({ ok: true });
});

// Consumo pela casca: só a chave escopada (Bearer), sem sessão.
async function moduleAuth(
  c: AppContext,
  scope: ModuleScope,
): Promise<{ auth: ModuleAuth } | { response: Response }> {
  const db = createDb(c.env.DB);
  const auth = await authenticateModuleKey(db, c.req.header('authorization') ?? '');
  if (!auth) return { response: c.json({ error: 'Chave de módulo inválida ou revogada.' }, 401) };
  if (!auth.scopes.includes(scope)) {
    return { response: c.json({ error: `Escopo necessário: ${scope}.` }, 403) };
  }
  return { auth };
}

ecosystemRoutes.get('/modulo/followups', async (c) => {
  const gate = await moduleAuth(c, 'followups:read');
  if ('response' in gate) return gate.response;
  const db = createDb(c.env.DB);
  const followups = await listModuleFollowups(db, gate.auth, c.req.query('status') || undefined);
  return c.json({ environment: gate.auth.environment, followups });
});

ecosystemRoutes.get('/modulo/followups/:id', async (c) => {
  const gate = await moduleAuth(c, 'followups:read');
  if ('response' in gate) return gate.response;
  const db = createDb(c.env.DB);
  const followup = await getModuleFollowup(db, gate.auth, c.req.param('id') ?? '');
  if (!followup) return c.json({ error: 'Follow-up não encontrado.' }, 404);
  return c.json({ environment: gate.auth.environment, followup });
});

ecosystemRoutes.post('/modulo/followups/:id/concluir', async (c) => {
  const gate = await moduleAuth(c, 'followups:write');
  if ('response' in gate) return gate.response;
  const db = createDb(c.env.DB);
  const res = await completeModuleFollowup(db, gate.auth, c.req.param('id') ?? '');
  if (!res.ok) return c.json({ error: res.error }, res.status);
  return c.json({ followup: res.followup });
});

ecosystemRoutes.post('/modulo/followups/:id/remarcar', async (c) => {
  const gate = await moduleAuth(c, 'followups:write');
  if ('response' in gate) return gate.response;
  const body = (await c.req.json().catch(() => null)) as {
    starts_at?: string;
    startsAt?: string;
  } | null;
  const startsAt = body?.starts_at ?? body?.startsAt ?? '';
  if (!startsAt) return c.json({ error: 'Informe starts_at.' }, 400);
  const db = createDb(c.env.DB);
  const res = await rescheduleModuleFollowup(db, gate.auth, c.req.param('id') ?? '', startsAt);
  if (!res.ok) return c.json({ error: res.error }, res.status);
  return c.json({ followup: res.followup });
});
