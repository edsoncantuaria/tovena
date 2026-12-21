import { and, desc, eq, gt } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { channels, invoices, tenants, webhookEvents } from '../db/schema.js';
import { newId, randomToken, sha256Hex } from '../lib/crypto.js';
import type { Env } from '../env.js';
import { calculateCheckoutAmounts, getPlanById } from './plans.js';
import {
  createCheckoutSession,
  type PaymentMethod,
  type PaymentOutcome,
  type PaymentProvider,
} from './providers.js';

export interface CheckoutRequest {
  tenantId: string;
  planId: 'base' | 'estudio' | 'rede';
  billingCycle: 'monthly' | 'annual';
  paymentMethod: PaymentMethod;
  installments: number;
  provider: PaymentProvider;
}

type InvoiceRow = typeof invoices.$inferSelect;

function describeCharge(planId: string, cycle: string, receiptNumber: string): string {
  const plan = getPlanById(planId);
  return `Tovena ${plan.name} (${cycle === 'annual' ? 'anual' : 'mensal'}) · ${receiptNumber}`;
}

function firstChargeCents(invoice: InvoiceRow): number {
  return invoice.paymentMethod === 'partial_50'
    ? Math.ceil(invoice.amountCents / 2)
    : invoice.amountCents;
}

/** Cria a fatura pendente e o checkout no provedor real; a fatura só é paga quando o webhook confirmar. */
export async function createPlanCheckout(
  db: Database,
  env: Env,
  appUrl: string,
  req: CheckoutRequest,
) {
  const amounts = calculateCheckoutAmounts(req);
  const now = new Date().toISOString();
  const invoiceId = newId('inv');
  const receiptNumber = `TV-${new Date().getUTCFullYear()}-${randomToken(3).toUpperCase()}`;

  const session = await createCheckoutSession(env, req.provider, {
    invoiceId,
    description: describeCharge(req.planId, req.billingCycle, receiptNumber),
    amountCents: amounts.paidNowCents,
    method: req.paymentMethod,
    installments: amounts.installments,
    appUrl,
  });

  await db.insert(invoices).values({
    id: invoiceId,
    tenantId: req.tenantId,
    receiptNumber,
    planId: req.planId,
    billingCycle: req.billingCycle,
    amountCents: amounts.totalCents,
    paymentMethod: req.paymentMethod,
    installments: amounts.installments,
    paidCents: 0,
    remainingCents: amounts.totalCents,
    secondDueAt: amounts.secondDueIso,
    status: 'pending',
    provider: req.provider,
    providerRef: session.providerRef,
    chargeCents: amounts.paidNowCents,
    checkoutUrl: session.url,
    dueAt: now,
    createdAt: now,
  });

  return db.select().from(invoices).where(eq(invoices.id, invoiceId)).get();
}

/** Abre um novo checkout para o saldo em aberto (falha anterior ou segunda metade). */
export async function startInvoicePayment(
  db: Database,
  env: Env,
  appUrl: string,
  tenantId: string,
  invoiceId: string,
) {
  const invoice = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.tenantId, tenantId)))
    .get();
  if (!invoice || invoice.status === 'paid' || invoice.status === 'cancelled') return null;

  const chargeCents =
    invoice.status === 'partial' ? invoice.remainingCents : firstChargeCents(invoice);
  const provider = invoice.provider === 'stripe' ? 'stripe' : 'mercadopago';
  const session = await createCheckoutSession(env, provider, {
    invoiceId: invoice.id,
    description: describeCharge(invoice.planId, invoice.billingCycle, invoice.receiptNumber),
    amountCents: chargeCents,
    method: invoice.status === 'partial' ? 'pix' : (invoice.paymentMethod as PaymentMethod),
    installments: invoice.installments,
    appUrl,
  });

  await db
    .update(invoices)
    .set({
      status: invoice.status === 'failed' ? 'pending' : invoice.status,
      providerRef: session.providerRef,
      chargeCents,
      checkoutUrl: session.url,
    })
    .where(eq(invoices.id, invoice.id));
  return db.select().from(invoices).where(eq(invoices.id, invoice.id)).get();
}

/** Aplica um pagamento aprovado pelo provedor. Idempotente: só consome a cobrança em aberto uma vez. */
export async function applyApprovedPayment(
  db: Database,
  outcome: PaymentOutcome,
): Promise<boolean> {
  const claimed = await db
    .update(invoices)
    .set({ chargeCents: 0, checkoutUrl: null })
    .where(
      and(
        eq(invoices.id, outcome.invoiceId),
        eq(invoices.chargeCents, outcome.amountCents),
        gt(invoices.chargeCents, 0),
      ),
    )
    .returning()
    .get();
  if (!claimed) return false;

  const now = new Date().toISOString();
  const paidCents = claimed.paidCents + outcome.amountCents;
  const remainingCents = Math.max(0, claimed.amountCents - paidCents);
  await db
    .update(invoices)
    .set({
      paidCents,
      remainingCents,
      status: remainingCents > 0 ? 'partial' : 'paid',
      paidAt: now,
    })
    .where(eq(invoices.id, claimed.id));

  if (claimed.status === 'pending') await activatePlan(db, claimed, now);
  return true;
}

export async function applyFailedPayment(db: Database, invoiceId: string): Promise<void> {
  const invoice = await db.select().from(invoices).where(eq(invoices.id, invoiceId)).get();
  if (!invoice || invoice.chargeCents === 0) return;
  await db
    .update(invoices)
    .set({
      status: invoice.status === 'pending' ? 'failed' : invoice.status,
      chargeCents: 0,
      checkoutUrl: null,
    })
    .where(eq(invoices.id, invoice.id));
}

async function activatePlan(db: Database, invoice: InvoiceRow, now: string): Promise<void> {
  await db
    .update(tenants)
    .set({ planId: invoice.planId, billingCycle: invoice.billingCycle })
    .where(eq(tenants.id, invoice.tenantId));

  if (getPlanById(invoice.planId).includesVoice) {
    await db
      .update(channels)
      .set({ status: 'disconnected', updatedAt: now })
      .where(
        and(
          eq(channels.tenantId, invoice.tenantId),
          eq(channels.kind, 'voz'),
          eq(channels.status, 'plan_locked'),
        ),
      );
  }
}

export function applyPaymentOutcome(db: Database, outcome: PaymentOutcome): Promise<unknown> {
  if (outcome.state === 'approved') return applyApprovedPayment(db, outcome);
  if (outcome.state === 'failed') return applyFailedPayment(db, outcome.invoiceId);
  return Promise.resolve();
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

export class InvoiceStateError extends Error {
  constructor(readonly code: 'ALREADY_PAID' | 'NO_PAYMENT') {
    super(code);
  }
}

/**
 * Cancela a cobrança em aberto sem tocar no que já foi pago: fatura sem pagamento vira
 * `cancelled`; fatura parcial só perde o link do saldo e continua `partial` com o valor pago.
 */
export async function cancelOpenInvoice(db: Database, tenantId: string, invoiceId: string) {
  const invoice = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.tenantId, tenantId)))
    .get();
  if (!invoice) return null;
  if (invoice.status === 'paid') throw new InvoiceStateError('ALREADY_PAID');
  await db
    .update(invoices)
    .set({
      chargeCents: 0,
      checkoutUrl: null,
      status: invoice.paidCents > 0 ? invoice.status : 'cancelled',
    })
    .where(eq(invoices.id, invoice.id));
  return db.select().from(invoices).where(eq(invoices.id, invoice.id)).get();
}

export async function getInvoiceReceipt(db: Database, tenantId: string, invoiceId: string) {
  const invoice = await db
    .select()
    .from(invoices)
    .where(and(eq(invoices.id, invoiceId), eq(invoices.tenantId, tenantId)))
    .get();
  if (!invoice) return null;
  if (invoice.paidCents === 0) throw new InvoiceStateError('NO_PAYMENT');
  const tenant = await db.select().from(tenants).where(eq(tenants.id, tenantId)).get();
  return {
    receiptNumber: invoice.receiptNumber,
    business: tenant?.name ?? '',
    planId: invoice.planId,
    billingCycle: invoice.billingCycle,
    paymentMethod: invoice.paymentMethod,
    installments: invoice.installments,
    amountCents: invoice.amountCents,
    paidCents: invoice.paidCents,
    remainingCents: invoice.remainingCents,
    secondDueAt: invoice.secondDueAt,
    status: invoice.status,
    paidAt: invoice.paidAt,
    issuedAt: invoice.createdAt,
  };
}
