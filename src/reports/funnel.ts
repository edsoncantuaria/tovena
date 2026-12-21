import { LEAD_STAGES, type LeadStage } from '../lib/validation.js';

export interface ReportLead {
  stage: string;
  channel: string;
  estimatedValueCents: number;
  createdAt: string;
}

export interface ReportInvoice {
  paidCents: number;
  paidAt: string | null;
}

export interface FunnelReport {
  days: number;
  from: string;
  newLeads: number;
  customers: number;
  conversionPercent: number;
  byStage: Array<{ stage: LeadStage; count: number; valueCents: number }>;
  byChannel: Array<{ channel: string; leads: number; customers: number }>;
  appointments: { confirmed: number; done: number; cancelled: number };
  paidCents: number;
}

/** Relatório do período calculado só com dados reais da conta; nada é estimado. */
export function buildFunnelReport(input: {
  days: number;
  now: Date;
  leads: ReportLead[];
  appointmentStatuses: Array<{ status: string; startsAt: string }>;
  invoices: ReportInvoice[];
}): FunnelReport {
  const from = new Date(input.now.getTime() - input.days * 86_400_000).toISOString();
  const inPeriod = input.leads.filter((l) => l.createdAt >= from);
  const customers = inPeriod.filter((l) => l.stage === 'cliente');

  const channels = new Map<string, { leads: number; customers: number }>();
  for (const lead of inPeriod) {
    const entry = channels.get(lead.channel) ?? { leads: 0, customers: 0 };
    entry.leads += 1;
    if (lead.stage === 'cliente') entry.customers += 1;
    channels.set(lead.channel, entry);
  }

  const appointments = { confirmed: 0, done: 0, cancelled: 0 };
  for (const apt of input.appointmentStatuses) {
    if (apt.startsAt < from.slice(0, 19)) continue;
    if (apt.status === 'confirmed' || apt.status === 'done' || apt.status === 'cancelled') {
      appointments[apt.status] += 1;
    }
  }

  return {
    days: input.days,
    from,
    newLeads: inPeriod.length,
    customers: customers.length,
    conversionPercent:
      inPeriod.length === 0 ? 0 : Math.round((customers.length / inPeriod.length) * 100),
    byStage: LEAD_STAGES.map((stage) => {
      const rows = input.leads.filter((l) => l.stage === stage);
      return {
        stage,
        count: rows.length,
        valueCents: rows.reduce((sum, l) => sum + l.estimatedValueCents, 0),
      };
    }),
    byChannel: [...channels.entries()]
      .map(([channel, v]) => ({ channel, ...v }))
      .sort((a, b) => b.leads - a.leads),
    appointments,
    paidCents: input.invoices
      .filter((i) => i.paidAt !== null && i.paidAt >= from)
      .reduce((sum, i) => sum + i.paidCents, 0),
  };
}
