import type { Env } from '../env.js';

export type PaymentProvider = 'stripe' | 'mercadopago';
export type PaymentMethod = 'pix' | 'card_installments' | 'partial_50';

export interface ChargeRequest {
  invoiceId: string;
  description: string;
  amountCents: number;
  method: PaymentMethod;
  installments: number;
  appUrl: string;
}

export interface CheckoutSession {
  providerRef: string;
  url: string;
}

export interface PaymentOutcome {
  invoiceId: string;
  state: 'approved' | 'failed' | 'pending';
  amountCents: number;
}

export class ProviderNotConfiguredError extends Error {
  constructor(provider: PaymentProvider) {
    super(`O provedor de pagamento ${provider} não está configurado neste servidor.`);
    this.name = 'ProviderNotConfiguredError';
  }
}

export class ProviderRequestError extends Error {
  constructor(provider: PaymentProvider, status: number) {
    super(`O provedor ${provider} recusou a requisição (${status}).`);
    this.name = 'ProviderRequestError';
  }
}

const STRIPE_BASE = 'https://api.stripe.com';
const MERCADOPAGO_BASE = 'https://api.mercadopago.com';

function stripeConfig(env: Env): { key: string; base: string } {
  if (!env.STRIPE_SECRET_KEY) throw new ProviderNotConfiguredError('stripe');
  return { key: env.STRIPE_SECRET_KEY, base: env.STRIPE_API_BASE || STRIPE_BASE };
}

function mercadoPagoConfig(env: Env): { token: string; base: string } {
  if (!env.MERCADOPAGO_ACCESS_TOKEN) throw new ProviderNotConfiguredError('mercadopago');
  return {
    token: env.MERCADOPAGO_ACCESS_TOKEN,
    base: env.MERCADOPAGO_API_BASE || MERCADOPAGO_BASE,
  };
}

async function expectOk(res: Response, provider: PaymentProvider): Promise<unknown> {
  if (!res.ok) throw new ProviderRequestError(provider, res.status);
  return res.json();
}

async function createStripeSession(env: Env, req: ChargeRequest): Promise<CheckoutSession> {
  const { key, base } = stripeConfig(env);
  const body = new URLSearchParams({
    mode: 'payment',
    client_reference_id: req.invoiceId,
    'metadata[invoice_id]': req.invoiceId,
    success_url: `${req.appUrl}/cobranca?pagamento=ok`,
    cancel_url: `${req.appUrl}/cobranca?pagamento=cancelado`,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'brl',
    'line_items[0][price_data][unit_amount]': String(req.amountCents),
    'line_items[0][price_data][product_data][name]': req.description,
  });
  if (req.method === 'pix') {
    body.set('payment_method_types[0]', 'pix');
  } else {
    body.set('payment_method_types[0]', 'card');
    if (req.method === 'card_installments') {
      body.set('payment_method_options[card][installments][enabled]', 'true');
    }
  }
  const res = await fetch(`${base}/v1/checkout/sessions`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${key}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  const json = (await expectOk(res, 'stripe')) as { id?: string; url?: string };
  if (!json.id || !json.url) throw new ProviderRequestError('stripe', 502);
  return { providerRef: json.id, url: json.url };
}

async function createMercadoPagoPreference(env: Env, req: ChargeRequest): Promise<CheckoutSession> {
  const { token, base } = mercadoPagoConfig(env);
  const back = (state: string): string => `${req.appUrl}/cobranca?pagamento=${state}`;
  // Metade agora aceita Pix ou cartão; o parcelamento é só no cartão.
  const excludedByMethod: Record<PaymentMethod, string[]> = {
    pix: ['credit_card', 'debit_card', 'ticket'],
    card_installments: ['ticket', 'bank_transfer'],
    partial_50: ['ticket'],
  };
  const excluded = excludedByMethod[req.method].map((id) => ({ id }));
  const res = await fetch(`${base}/checkout/preferences`, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      items: [
        {
          title: req.description,
          quantity: 1,
          currency_id: 'BRL',
          unit_price: req.amountCents / 100,
        },
      ],
      external_reference: req.invoiceId,
      notification_url: `${req.appUrl}/api/webhooks/mercadopago`,
      back_urls: { success: back('ok'), pending: back('pendente'), failure: back('falhou') },
      ...(req.appUrl.startsWith('https://') ? { auto_return: 'approved' } : {}),
      payment_methods: {
        excluded_payment_types: excluded,
        installments: req.method === 'card_installments' ? req.installments : 1,
      },
    }),
  });
  const json = (await expectOk(res, 'mercadopago')) as { id?: string; init_point?: string };
  if (!json.id || !json.init_point) throw new ProviderRequestError('mercadopago', 502);
  return { providerRef: json.id, url: json.init_point };
}

export function createCheckoutSession(
  env: Env,
  provider: PaymentProvider,
  req: ChargeRequest,
): Promise<CheckoutSession> {
  return provider === 'stripe'
    ? createStripeSession(env, req)
    : createMercadoPagoPreference(env, req);
}

/** Consulta o provedor (nunca confia só no corpo do webhook) e devolve o estado real do pagamento. */
export async function fetchStripeOutcome(
  env: Env,
  sessionId: string,
): Promise<PaymentOutcome | null> {
  const { key, base } = stripeConfig(env);
  const res = await fetch(`${base}/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers: { authorization: `Bearer ${key}` },
  });
  const s = (await expectOk(res, 'stripe')) as {
    client_reference_id?: string | null;
    payment_status?: string;
    status?: string;
    amount_total?: number | null;
  };
  if (!s.client_reference_id) return null;
  const state =
    s.payment_status === 'paid' ? 'approved' : s.status === 'expired' ? 'failed' : 'pending';
  return { invoiceId: s.client_reference_id, state, amountCents: s.amount_total ?? 0 };
}

export async function fetchMercadoPagoOutcome(
  env: Env,
  paymentId: string,
): Promise<PaymentOutcome | null> {
  const { token, base } = mercadoPagoConfig(env);
  const res = await fetch(`${base}/v1/payments/${encodeURIComponent(paymentId)}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const p = (await expectOk(res, 'mercadopago')) as {
    external_reference?: string | null;
    status?: string;
    transaction_amount?: number;
  };
  if (!p.external_reference) return null;
  const failedStates = ['rejected', 'cancelled', 'refunded', 'charged_back'];
  const state =
    p.status === 'approved'
      ? 'approved'
      : failedStates.includes(p.status ?? '')
        ? 'failed'
        : 'pending';
  return {
    invoiceId: p.external_reference,
    state,
    amountCents: Math.round((p.transaction_amount ?? 0) * 100),
  };
}
