import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { channels, invoices, tenants, webhookEvents } from '../db/schema.js';
import { newId, randomToken, sha256Hex } from '../lib/crypto.js';
import { calculateCheckoutAmounts, getPlanById } from './plans.js';

export interface CheckoutRequest {
  tenantId: string;
  planId: 'base' | 'estudio' | 'rede';
  billingCycle: 'monthly' | 'annual';
  paymentMethod: 'pix' | 'card_installments' | 'partial_50';
  installments: number;
  provider: 'stripe' | 'mercadopago';
}

export async function createPlanCheckout(db: Database, req: CheckoutRequest) {
  const amounts = calculateCheckoutAmounts(req);
  const now = new Date().toISOString();
  const invoiceId = newId('inv');
  const receiptNumber = `PR-${new Date().getUTCFullYear()}-${randomToken(2).toUpperCase()}`;

  await db.insert(invoices).values({
    id: invoiceId,
    tenantId: req.tenantId,
    receiptNumber,
    planId: req.planId,
    billingCycle: req.billingCycle,
    amountCents: amounts.totalCents,
    paymentMethod: req.paymentMethod,
    installments: amounts.installments,
    paidCents: amounts.paidNowCents,
    remainingCents: amounts.remainingCents,
    secondDueAt: amounts.secondDueIso,
    status: amounts.remainingCents > 0 ? 'partial' : 'paid',
    provider: req.provider,
    providerRef: `${req.provider}_${randomToken(6)}`,
    dueAt: now,
    paidAt: now,
    createdAt: now,
  });

  await db
    .update(tenants)
    .set({ planId: req.planId, billingCycle: req.billingCycle })
    .where(eq(tenants.id, req.tenantId));

  const plan = getPlanById(req.planId);
  if (plan.includesVoice) {
    await db
      .update(channels)
      .set({ status: 'disconnected', updatedAt: now })
      .where(and(eq(channels.tenantId, req.tenantId), eq(channels.kind, 'voz'), eq(channels.status, 'plan_locked')));
  }

  return db.select().from(invoices).where(eq(invoices.id, invoiceId)).get();
}

export async function retryFailedInvoice(db: Database, tenantId: string, invoiceId: string) {
  const existing = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.tenantId, tenantId)))
    .get();
  if (!existing || existing.status !== 'failed') return null;

  const now = new Date().toISOString();
  await db
    .update(invoices)
    .set({ status: 'paid', paidCents: existing.amountCents, remainingCents: 0, paidAt: now })
    .where(eq(invoices.id, existing.id));

  return db.select().from(invoices).where(eq(invoices.id, existing.id)).get();
}

export async function recordWebhookIdempotent(
  db: Database,
  provider: string,
  eventId: string,
  rawBody: string,
): Promise<{ duplicate: boolean }> {
  const existing = await db
    .select({ id: webhookEvents.id })
    .from(webhookEvents)
    .where(and(eq(webhookEvents.provider, provider), eq(webhookEvents.eventId, eventId)))
    .get();
  if (existing) return { duplicate: true };

  await db.insert(webhookEvents).values({
    id: newId('whk'),
    provider,
    eventId,
    payloadHash: await sha256Hex(rawBody),
    processedAt: new Date().toISOString(),
  });
  return { duplicate: false };
}

export async function listTenantInvoices(db: Database, tenantId: string) {
  return db
    .select()
    .from(invoices)
    .where(eq(invoices.tenantId, tenantId))
    .orderBy(desc(invoices.createdAt));
}
