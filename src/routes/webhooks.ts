import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { createDb } from '../db/client.js';
import { tenants } from '../db/schema.js';
import type { Env } from '../env.js';
import { createOpenRouterProvider } from '../agent/provider.js';
import { processInboundMessage } from '../channels/inbound.js';
import { classifyInstagramDm } from '../channels/instagram.js';
import {
  verifyHeaderSecret,
  verifyMercadoPagoSignature,
  verifyMetaSignature,
  verifyStripeSignature,
} from '../channels/verify.js';
import { fetchMercadoPagoOutcome, fetchStripeOutcome } from '../billing/providers.js';
import { applyPaymentOutcome, recordWebhookIdempotent } from '../billing/service.js';
import { defaultLimiter, RATE_LIMITS } from '../lib/rate-limit.js';
import { clientIp } from '../lib/client-ip.js';

export const webhookRoutes = new Hono<{ Bindings: Env }>();

webhookRoutes.use('*', async (c, next) => {
  const ip = clientIp(c.req.url, (name) => c.req.header(name));
  const limit = defaultLimiter.check(`webhook:${ip}`, RATE_LIMITS.webhook);
  if (!limit.allowed) return c.json({ error: 'Rate limit exceeded.' }, 429);
  await next();
});

webhookRoutes.post('/waha/:slug', async (c) => {
  const secretOk = verifyHeaderSecret(c.req.header('x-waha-secret'), c.env.WAHA_WEBHOOK_SECRET);
  if (!secretOk) return c.json({ error: 'Invalid WAHA signature.' }, 401);

  const slug = c.req.param('slug');
  const body = (await c.req.json().catch(() => null)) as {
    payload?: { from?: string; body?: string; _data?: { notifyName?: string } };
  } | null;
  const text = body?.payload?.body?.trim() ?? '';
  const from = body?.payload?.from?.trim() ?? '';
  if (!text || !from) return c.json({ ignored: true });

  const db = createDb(c.env.DB);
  const tenant = await db.select().from(tenants).where(eq(tenants.slug, slug)).get();
  if (!tenant) return c.json({ error: 'Tenant not found.' }, 404);

  const outcome = await processInboundMessage(
    db,
    {
      tenantId: tenant.id,
      channel: 'whatsapp',
      senderName: body?.payload?._data?.notifyName ?? from,
      senderContact: from,
      text,
    },
    createOpenRouterProvider(c.env),
  );
  return c.json({ ok: true, leadId: outcome.leadId, reply: outcome.turn?.reply ?? null });
});

webhookRoutes.post('/meta/:slug', async (c) => {
  const rawBody = await c.req.text();
  const sigOk = await verifyMetaSignature(
    rawBody,
    c.req.header('x-hub-signature-256'),
    c.env.META_APP_SECRET,
  );
  if (!sigOk) return c.json({ error: 'Invalid Meta signature.' }, 401);

  const slug = c.req.param('slug');
  const parsed = JSON.parse(rawBody) as {
    entry?: Array<{
      changes?: Array<{
        value?: {
          contacts?: Array<{ profile?: { name?: string } }>;
          messages?: Array<{ from?: string; text?: { body?: string } }>;
        };
      }>;
    }>;
  };
  const msg = parsed.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  const senderName =
    parsed.entry?.[0]?.changes?.[0]?.value?.contacts?.[0]?.profile?.name ?? msg?.from ?? 'WhatsApp';
  if (!msg?.from || !msg.text?.body) return c.json({ ignored: true });

  const db = createDb(c.env.DB);
  const tenant = await db.select().from(tenants).where(eq(tenants.slug, slug)).get();
  if (!tenant) return c.json({ error: 'Tenant not found.' }, 404);

  const outcome = await processInboundMessage(
    db,
    {
      tenantId: tenant.id,
      channel: 'whatsapp',
      senderName,
      senderContact: msg.from,
      text: msg.text.body,
    },
    createOpenRouterProvider(c.env),
  );
  return c.json({ ok: true, leadId: outcome.leadId, reply: outcome.turn?.reply ?? null });
});

webhookRoutes.post('/telegram/:slug', async (c) => {
  const secretOk = verifyHeaderSecret(
    c.req.header('x-telegram-bot-api-secret-token'),
    c.env.TELEGRAM_WEBHOOK_SECRET,
  );
  if (!secretOk) return c.json({ error: 'Invalid Telegram secret token.' }, 401);

  const slug = c.req.param('slug');
  const body = (await c.req.json().catch(() => null)) as {
    message?: {
      chat?: { id?: number };
      from?: { first_name?: string; username?: string };
      text?: string;
    };
  } | null;
  const text = body?.message?.text?.trim() ?? '';
  const chatId = body?.message?.chat?.id;
  if (!text || chatId === undefined) return c.json({ ignored: true });

  const db = createDb(c.env.DB);
  const tenant = await db.select().from(tenants).where(eq(tenants.slug, slug)).get();
  if (!tenant) return c.json({ error: 'Tenant not found.' }, 404);

  const outcome = await processInboundMessage(
    db,
    {
      tenantId: tenant.id,
      channel: 'telegram',
      senderName:
        body?.message?.from?.first_name ?? body?.message?.from?.username ?? `tg_${chatId}`,
      senderContact: `tg:${chatId}`,
      text,
    },
    createOpenRouterProvider(c.env),
  );
  return c.json({ ok: true, leadId: outcome.leadId, reply: outcome.turn?.reply ?? null });
});

webhookRoutes.post('/instagram/:slug', async (c) => {
  const rawBody = await c.req.text();
  const sigOk = await verifyMetaSignature(
    rawBody,
    c.req.header('x-hub-signature-256'),
    c.env.INSTAGRAM_APP_SECRET,
  );
  if (!sigOk) return c.json({ error: 'Invalid Instagram signature.' }, 401);

  const slug = c.req.param('slug');
  const parsed = JSON.parse(rawBody) as {
    entry?: Array<{ messaging?: Array<{ sender?: { id?: string }; message?: { text?: string } }> }>;
  };
  const evt = parsed.entry?.[0]?.messaging?.[0];
  const text = evt?.message?.text?.trim() ?? '';
  const senderId = evt?.sender?.id ?? '';
  if (!text || !senderId) return c.json({ ignored: true });

  const intent = classifyInstagramDm(text);
  if (intent === 'spam') {
    return c.json({ ok: true, ignored: true, classification: 'spam' });
  }

  const db = createDb(c.env.DB);
  const tenant = await db.select().from(tenants).where(eq(tenants.slug, slug)).get();
  if (!tenant) return c.json({ error: 'Tenant not found.' }, 404);

  const outcome = await processInboundMessage(
    db,
    {
      tenantId: tenant.id,
      channel: 'instagram',
      senderName: `Instagram ${senderId.slice(-4)}`,
      senderContact: `ig:${senderId}`,
      text,
    },
    createOpenRouterProvider(c.env),
  );
  return c.json({
    ok: true,
    classification: intent,
    leadId: outcome.leadId,
    reply: outcome.turn?.reply ?? null,
  });
});

webhookRoutes.post('/stripe', async (c) => {
  const rawBody = await c.req.text();
  const sigOk = await verifyStripeSignature(
    rawBody,
    c.req.header('stripe-signature'),
    c.env.STRIPE_WEBHOOK_SECRET,
  );
  if (!sigOk) return c.json({ error: 'Invalid Stripe signature.' }, 401);

  const event = JSON.parse(rawBody) as {
    id?: string;
    type?: string;
    data?: { object?: { id?: string } };
  };
  if (!event.id) return c.json({ error: 'Missing event id.' }, 400);

  const db = createDb(c.env.DB);
  const sessionId = event.data?.object?.id;
  if (event.type?.startsWith('checkout.session.') && sessionId) {
    try {
      const outcome = await fetchStripeOutcome(c.env, sessionId);
      if (outcome) await applyPaymentOutcome(db, outcome);
    } catch {
      return c.json({ error: 'Could not confirm payment with provider.' }, 502);
    }
  }
  const { duplicate } = await recordWebhookIdempotent(db, 'stripe', event.id, rawBody);
  return c.json({ ok: true, duplicate });
});

webhookRoutes.post('/mercadopago', async (c) => {
  const rawBody = await c.req.text();
  const body = (safeJson(rawBody) ?? {}) as {
    id?: string | number;
    type?: string;
    data?: { id?: string | number };
  };
  const dataId = String(c.req.query('data.id') ?? body.data?.id ?? '');
  const sigOk = await verifyMercadoPagoSignature(
    c.req.header('x-signature'),
    c.req.header('x-request-id'),
    dataId,
    c.env.MERCADOPAGO_WEBHOOK_SECRET,
  );
  if (!sigOk) return c.json({ error: 'Invalid Mercado Pago signature.' }, 401);

  const db = createDb(c.env.DB);
  if ((c.req.query('type') ?? body.type) === 'payment') {
    try {
      const outcome = await fetchMercadoPagoOutcome(c.env, dataId);
      if (outcome) await applyPaymentOutcome(db, outcome);
    } catch {
      return c.json({ error: 'Could not confirm payment with provider.' }, 502);
    }
  }
  const { duplicate } = await recordWebhookIdempotent(
    db,
    'mercadopago',
    `${body.id ?? dataId}:${dataId}`,
    rawBody,
  );
  return c.json({ ok: true, duplicate });
});

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
