import { Hono, type Context } from 'hono';
import { eq } from 'drizzle-orm';
import { createDb } from '../db/client.js';
import { channels, leads, tenants } from '../db/schema.js';
import type { Env } from '../env.js';
import { requireAuth, type AppVariables } from '../auth/middleware.js';
import { checkoutSchema } from '../lib/validation.js';
import { getPlanById, PLANS } from '../billing/plans.js';
import { ProviderNotConfiguredError, ProviderRequestError } from '../billing/providers.js';
import {
  cancelOpenInvoice,
  createPlanCheckout,
  getInvoiceReceipt,
  InvoiceStateError,
  listTenantInvoices,
  startInvoicePayment,
} from '../billing/service.js';

export const billingRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

billingRoutes.use('*', requireAuth);

billingRoutes.get('/', async (c) => {
  const session = c.get('session');
  const db = createDb(c.env.DB);

  const tenant = await db.select().from(tenants).where(eq(tenants.id, session.tenantId)).get();
  if (!tenant) return c.json({ error: 'Negócio não encontrado.' }, 404);

  const plan = getPlanById(tenant.planId);
  const tenantLeads = await db
    .select({ id: leads.id })
    .from(leads)
    .where(eq(leads.tenantId, session.tenantId));
  const tenantChannels = await db
    .select()
    .from(channels)
    .where(eq(channels.tenantId, session.tenantId));
  const activeChannels = tenantChannels.filter((ch) => ch.status === 'connected').length;
  const invoiceList = await listTenantInvoices(db, session.tenantId);

  return c.json({
    currentPlan: plan,
    billingCycle: tenant.billingCycle,
    usage: {
      conversations: tenantLeads.length,
      maxConversations: plan.maxConversationsPerMonth,
      activeChannels,
      maxChannels: plan.maxChannels,
    },
    plans: Object.values(PLANS),
    providers: configuredProviders(c.env),
    invoices: invoiceList,
  });
});

billingRoutes.post('/checkout', async (c) => {
  const session = c.get('session');
  const body = await c.req.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? 'Dados de cobrança inválidos.' },
      400,
    );
  }

  const db = createDb(c.env.DB);
  try {
    const invoice = await createPlanCheckout(db, c.env, appUrlOf(c.env), {
      tenantId: session.tenantId,
      ...parsed.data,
    });
    return c.json({ invoice, checkoutUrl: invoice?.checkoutUrl ?? null }, 201);
  } catch (err) {
    return paymentError(c, err);
  }
});

billingRoutes.post('/invoices/:id/pay', async (c) => {
  const session = c.get('session');
  const db = createDb(c.env.DB);
  try {
    const invoice = await startInvoicePayment(
      db,
      c.env,
      appUrlOf(c.env),
      session.tenantId,
      c.req.param('id'),
    );
    if (!invoice) return c.json({ error: 'Fatura não encontrada ou já quitada.' }, 404);
    return c.json({ invoice, checkoutUrl: invoice.checkoutUrl });
  } catch (err) {
    return paymentError(c, err);
  }
});

billingRoutes.post('/invoices/:id/cancel', async (c) => {
  const db = createDb(c.env.DB);
  try {
    const invoice = await cancelOpenInvoice(db, c.get('session').tenantId, c.req.param('id'));
    if (!invoice) return c.json({ error: 'Fatura não encontrada.' }, 404);
    return c.json({ invoice });
  } catch (err) {
    if (err instanceof InvoiceStateError) {
      return c.json({ error: 'Fatura já quitada: não há cobrança aberta para cancelar.' }, 409);
    }
    throw err;
  }
});

billingRoutes.get('/invoices/:id/receipt', async (c) => {
  const db = createDb(c.env.DB);
  try {
    const receipt = await getInvoiceReceipt(db, c.get('session').tenantId, c.req.param('id'));
    if (!receipt) return c.json({ error: 'Fatura não encontrada.' }, 404);
    return c.json({ receipt });
  } catch (err) {
    if (err instanceof InvoiceStateError) {
      return c.json({ error: 'Esta fatura ainda não tem pagamento confirmado.' }, 409);
    }
    throw err;
  }
});

function configuredProviders(env: Env): Array<'mercadopago' | 'stripe'> {
  const list: Array<'mercadopago' | 'stripe'> = [];
  if (env.MERCADOPAGO_ACCESS_TOKEN) list.push('mercadopago');
  if (env.STRIPE_SECRET_KEY) list.push('stripe');
  return list;
}

function appUrlOf(env: Env): string {
  return (env.APP_URL ?? 'http://127.0.0.1:8791').replace(/\/$/, '');
}

function paymentError(c: Context, err: unknown) {
  if (err instanceof Error && err.message === 'INSTALLMENTS_REQUIRE_ANNUAL') {
    return c.json(
      { error: 'O parcelamento em 2 a 12× está disponível apenas no pacote anual.' },
      400,
    );
  }
  if (err instanceof ProviderNotConfiguredError) return c.json({ error: err.message }, 503);
  if (err instanceof ProviderRequestError)
    return c.json({ error: 'O provedor de pagamento recusou a cobrança. Tente de novo.' }, 502);
  return c.json({ error: 'Não foi possível concluir a cobrança.' }, 500);
}
