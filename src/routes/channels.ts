import { Hono } from 'hono';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import { createDb } from '../db/client.js';
import { channels, tenants } from '../db/schema.js';
import type { Env } from '../env.js';
import { requireAuth, type AppVariables } from '../auth/middleware.js';
import { getPlanById } from '../billing/plans.js';
import { createOpenRouterProvider } from '../agent/provider.js';
import { processInboundMessage } from '../channels/inbound.js';
import { issueVoiceSessionToken } from '../channels/voice.js';
import { defaultLimiter, RATE_LIMITS } from '../lib/rate-limit.js';
import { clientIp } from '../lib/client-ip.js';

export const channelRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

channelRoutes.get('/', requireAuth, async (c) => {
  const session = c.get('session');
  const db = createDb(c.env.DB);
  const rows = await db.select().from(channels).where(eq(channels.tenantId, session.tenantId));
  const plan = getPlanById(session.planId);
  const activeCount = rows.filter((r) => r.status === 'connected').length;

  return c.json({
    channels: rows,
    activeCount,
    maxChannels: plan.maxChannels,
    includesVoice: plan.includesVoice,
    widgetSnippet: `<script src="${(c.env.APP_URL ?? 'https://tovena.edsondev.com.br').replace(/\/$/, '')}/widget/${session.tenantSlug}.js" defer></script>`,
  });
});

const patchChannelSchema = z.object({
  action: z.enum(['connect', 'disconnect', 'reconnect']),
  config: z.record(z.string()).optional(),
});

channelRoutes.patch('/:kind', requireAuth, async (c) => {
  const session = c.get('session');
  const kind = c.req.param('kind');
  const body = await c.req.json().catch(() => null);
  const parsed = patchChannelSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: 'Ação de canal inválida.' }, 400);
  }

  const db = createDb(c.env.DB);
  const all = await db.select().from(channels).where(eq(channels.tenantId, session.tenantId));
  const target = all.find((ch) => ch.kind === kind);
  if (!target) return c.json({ error: 'Canal não encontrado.' }, 404);

  const plan = getPlanById(session.planId);
  const activeCount = all.filter((ch) => ch.status === 'connected').length;

  if (parsed.data.action === 'connect' || parsed.data.action === 'reconnect') {
    if (kind === 'voz' && !plan.includesVoice) {
      return c.json({ error: 'O canal de voz está disponível a partir do plano Rede.' }, 403);
    }
    if (target.status !== 'connected' && activeCount >= plan.maxChannels) {
      return c.json(
        { error: `Limite de ${plan.maxChannels} canais ativos atingido no plano ${plan.name}.` },
        403,
      );
    }
  }

  const nextStatus = parsed.data.action === 'disconnect' ? 'disconnected' : 'connected';
  const now = new Date().toISOString();
  await db
    .update(channels)
    .set({
      status: nextStatus,
      errorMessage: null,
      ...(parsed.data.config ? { configJson: JSON.stringify(parsed.data.config) } : {}),
      updatedAt: now,
    })
    .where(and(eq(channels.id, target.id), eq(channels.tenantId, session.tenantId)));

  const updated = await db.select().from(channels).where(eq(channels.id, target.id)).get();
  return c.json({ channel: updated });
});

const widgetMsgSchema = z.object({
  senderName: z.string().trim().min(1).max(80).default('Visitante'),
  senderContact: z.string().trim().max(120).default('widget-visitor'),
  text: z.string().trim().min(1, 'Escreva sua pergunta.').max(1500),
  channel: z.enum(['widget', 'voz']).default('widget'),
});

channelRoutes.post('/public/widget/:slug/message', async (c) => {
  const ip = clientIp(c.req.url, (name) => c.req.header(name));
  const limit = defaultLimiter.check(`widget:${ip}`, RATE_LIMITS.widget);
  if (!limit.allowed) {
    return c.json({ error: 'Muitas mensagens em sequência. Aguarde alguns segundos.' }, 429);
  }

  const slug = c.req.param('slug');
  const body = await c.req.json().catch(() => null);
  const parsed = widgetMsgSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Mensagem inválida.' }, 400);
  }

  const db = createDb(c.env.DB);
  const tenant = await db.select().from(tenants).where(eq(tenants.slug, slug)).get();
  if (!tenant) return c.json({ error: 'Negócio não encontrado.' }, 404);

  const llm = createOpenRouterProvider(c.env);
  const outcome = await processInboundMessage(
    db,
    {
      tenantId: tenant.id,
      channel: parsed.data.channel,
      senderName: parsed.data.senderName,
      senderContact: parsed.data.senderContact,
      text: parsed.data.text,
    },
    llm,
  );

  if (outcome.limitReached) {
    return c.json({ error: 'Limite mensal de conversas do plano atingido.' }, 429);
  }

  return c.json({
    leadId: outcome.leadId,
    reply: outcome.turn?.reply ?? null,
    citation: outcome.turn?.citation ?? null,
    needsHuman: outcome.turn?.needsHuman ?? false,
    latencyMs: outcome.turn?.latencyMs ?? 0,
  });
});

channelRoutes.post('/public/widget/:slug/voice-token', async (c) => {
  const slug = c.req.param('slug');
  const db = createDb(c.env.DB);
  const tenant = await db.select().from(tenants).where(eq(tenants.slug, slug)).get();
  if (!tenant) return c.json({ error: 'Negócio não encontrado.' }, 404);

  const plan = getPlanById(tenant.planId);
  if (!plan.includesVoice) {
    return c.json({ error: 'Canal de voz não habilitado neste plano.' }, 403);
  }
  const token = await issueVoiceSessionToken(c.env, tenant.id, tenant.slug);
  return c.json(token);
});
