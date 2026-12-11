export interface PlanInfo {
  id: 'base' | 'estudio' | 'rede';
  name: string;
  monthlyCents: number;
  annualCents: number;
  maxChannels: number;
  maxConversationsPerMonth: number;
  features: Record<string, string[]>;
}

export interface InvoiceInfo {
  id: string;
  receiptNumber: string;
  planId: string;
  billingCycle: string;
  amountCents: number;
  paymentMethod: string;
  installments: number;
  paidCents: number;
  remainingCents: number;
  secondDueAt: string | null;
  status: string;
  dueAt: string;
  paidAt: string | null;
}

export type Provider = 'mercadopago' | 'stripe';

export const PROVIDER_LABEL: Record<Provider, string> = {
  mercadopago: 'Mercado Pago',
  stripe: 'Stripe',
};

export interface BillingData {
  currentPlan: PlanInfo;
  billingCycle: 'monthly' | 'annual';
  usage: {
    conversations: number;
    maxConversations: number;
    activeChannels: number;
    maxChannels: number;
  };
  plans: PlanInfo[];
  invoices: InvoiceInfo[];
  providers: Provider[];
}
