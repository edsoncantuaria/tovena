export interface PlanDefinition {
  id: 'base' | 'estudio' | 'rede';
  name: string;
  monthlyCents: number;
  annualCents: number;
  maxChannels: number;
  maxConversationsPerMonth: number;
  includesVoice: boolean;
  features: {
    'pt-BR': string[];
    en: string[];
    es: string[];
  };
}

export const PLANS: Record<'base' | 'estudio' | 'rede', PlanDefinition> = {
  base: {
    id: 'base',
    name: 'Base',
    monthlyCents: 9700,
    annualCents: 97000,
    maxChannels: 2,
    maxConversationsPerMonth: 200,
    includesVoice: false,
    features: {
      'pt-BR': ['2 canais', '200 conversas/mês', 'widget + WhatsApp'],
      en: ['2 channels', '200 conversations/month', 'site widget + WhatsApp'],
      es: ['2 canales', '200 conversaciones/mes', 'widget + WhatsApp'],
    },
  },
  estudio: {
    id: 'estudio',
    name: 'Estúdio',
    monthlyCents: 19700,
    annualCents: 197000,
    maxChannels: 4,
    maxConversationsPerMonth: 600,
    includesVoice: false,
    features: {
      'pt-BR': ['4 canais', '600 conversas/mês', 'agendamento na agenda do negócio'],
      en: ['4 channels', '600 conversations/month', 'direct calendar booking'],
      es: ['4 canales', '600 conversaciones/mes', 'agenda directa del negocio'],
    },
  },
  rede: {
    id: 'rede',
    name: 'Rede',
    monthlyCents: 39700,
    annualCents: 397000,
    maxChannels: 99,
    maxConversationsPerMonth: 2000,
    includesVoice: true,
    features: {
      'pt-BR': [
        'canais ilimitados + voz',
        '2.000 conversas/mês',
        'fila prioritária no atendimento',
      ],
      en: ['unlimited channels + voice', '2,000 conversations/month', 'priority human queue'],
      es: ['canales ilimitados + voz', '2.000 conversaciones/mes', 'fila prioritaria humana'],
    },
  },
};

export function getPlanById(planId: string): PlanDefinition {
  if (planId === 'base' || planId === 'estudio' || planId === 'rede') {
    return PLANS[planId];
  }
  return PLANS.base;
}

export function calculateCheckoutAmounts(input: {
  planId: 'base' | 'estudio' | 'rede';
  billingCycle: 'monthly' | 'annual';
  paymentMethod: 'pix' | 'card_installments' | 'partial_50';
  installments: number;
}): {
  totalCents: number;
  paidNowCents: number;
  remainingCents: number;
  installments: number;
  installmentCents: number;
  secondDueIso: string | null;
} {
  const plan = PLANS[input.planId];
  const totalCents = input.billingCycle === 'annual' ? plan.annualCents : plan.monthlyCents;

  if (input.paymentMethod === 'card_installments') {
    if (input.billingCycle !== 'annual') {
      throw new Error('INSTALLMENTS_REQUIRE_ANNUAL');
    }
    const count = Math.max(2, Math.min(12, input.installments));
    return {
      totalCents,
      paidNowCents: totalCents,
      remainingCents: 0,
      installments: count,
      installmentCents: Math.round(totalCents / count),
      secondDueIso: null,
    };
  }

  if (input.paymentMethod === 'partial_50') {
    const firstHalf = Math.ceil(totalCents / 2);
    const secondHalf = totalCents - firstHalf;
    const secondDueIso = new Date(Date.now() + 15 * 86_400_000).toISOString();
    return {
      totalCents,
      paidNowCents: firstHalf,
      remainingCents: secondHalf,
      installments: 2,
      installmentCents: firstHalf,
      secondDueIso,
    };
  }

  return {
    totalCents,
    paidNowCents: totalCents,
    remainingCents: 0,
    installments: 1,
    installmentCents: totalCents,
    secondDueIso: null,
  };
}
