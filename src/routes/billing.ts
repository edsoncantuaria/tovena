import { Hono } from 'hono';
import { eq } from 'drizzle-orm';
import { createDb } from '../db/client.js';
import { channels, leads, tenants } from '../db/schema.js';
import type { Env } from '../env.js';
import { requireAuth, type AppVariables } from '../auth/middleware.js';
import { checkoutSchema } from '../lib/validation.js';
import { getPlanById, PLANS } from '../billing/plans.js';
import { createPlanCheckout, listTenantInvoices, retryFailedInvoice } from '../billing/service.js';

export const billingRoutes = new Hono<{ Bindings: Env; Variables: AppVariables }>();

billingRoutes.use('*', requireAuth);

billingRoutes.get('/', async (c) => {
  const session = c.get('session');
  const db = createDb(c.env.DB);

  const tenant = await db.select().from(tenants).where(eq(tenants.id, session.tenantId)).get();
  if (!tenant) return c.json({ error: 'Negócio não encontrado.' }, 404);

  const plan = getPlanById(tenant.planId);
  const tenantLeads = await db.select({ id: leads.id }).from(leads).where(eq(leads.tenantId, session.tenantId));
  const tenantChannels = await db.select().from(channels).where(eq(channels.tenantId, session.tenantId));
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
    invoices: invoiceList,
  });
});

billingRoutes.post('/checkout', async (c) => {
  const session = c.get('session');
  const body = await c.req.json().catch(() => null);
  const parsed = checkoutSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? 'Dados de cobrança inválidos.' }, 400);
  }

  const db = createDb(c.env.DB);
  try {
    const invoice = await createPlanCheckout(db, {
      tenantId: session.tenantId,
      ...parsed.data,
    });
    return c.json({ invoice }, 201);
  } catch (err) {
    if (err instanceof Error && err.message === 'INSTALLMENTS_REQUIRE_ANNUAL') {
      return c.json({ error: 'O parcelamento em 2 a 12× está disponível apenas no pacote anual.' }, 400);
    }
    return c.json({ error: 'Não foi possível concluir a cobrança.' }, 500);
  }
});

billingRoutes.post('/invoices/:id/retry', async (c) => {
  const session = c.get('session');
  const invoiceId = c.req.param('id');
  const db = createDb(c.env.DB);
  const updated = await retryFailedInvoice(db, session.tenantId, invoiceId);
  if (!updated) return c.json({ error: 'Fatura não encontrada ou já quitada.' }, 404);
  return c.json({ invoice: updated });
});
