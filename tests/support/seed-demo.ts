import { eq } from 'drizzle-orm';
import type { Database } from '../../src/db/client.js';
import {
  appointments,
  channels,
  extractedDocs,
  invoices,
  leads,
  messages,
  tenants,
  users,
} from '../../src/db/schema.js';
import { hashPassword, newId } from '../../src/lib/crypto.js';
import { ingestDocument } from '../../src/rag/ingest.js';

export const DEMO_EMAIL = 'demo@tovena.test';
export const DEMO_PASSWORD = 'demo-tovena-2026';

/** Dados de demonstração nunca entram em produção: a variável de ambiente de produção barra o seed. */
export function assertDemoSeedAllowed(env: Record<string, string | undefined> = process.env): void {
  if (env.TOVENA_ENV === 'production' || env.NODE_ENV === 'production') {
    throw new Error('Seed de demonstração recusado: o ambiente é de produção.');
  }
}

export async function seedDemo(
  db: Database,
): Promise<{ email: string; password: string; tenantSlug: string }> {
  const existing = await db.select().from(tenants).where(eq(tenants.slug, 'estudio-vento')).get();
  if (existing) {
    return { email: DEMO_EMAIL, password: DEMO_PASSWORD, tenantSlug: existing.slug };
  }

  const now = new Date().toISOString();
  const tenantId = newId('ten');
  const userId = newId('usr');

  await db.insert(tenants).values({
    id: tenantId,
    name: 'Estúdio Vento',
    slug: 'estudio-vento',
    locale: 'pt-BR',
    openingHours: '07:00-20:00',
    agentName: 'Tovena',
    agentTone: 'profissional',
    followupHours: 4,
    minConfidence: 85,
    collectAfterHours: 1,
    planId: 'estudio',
    billingCycle: 'monthly',
    isDemo: 1,
    createdAt: now,
  });

  await db.insert(users).values({
    id: userId,
    tenantId,
    email: DEMO_EMAIL,
    name: 'Marina Duarte (Estúdio Vento)',
    passwordHash: await hashPassword(DEMO_PASSWORD),
    role: 'owner',
    createdAt: now,
  });

  const catalogDoc = await ingestDocument(db, tenantId, {
    title: 'Catálogo de aulas e planos',
    kind: 'document',
    isPriceSource: true,
    content: `# Planos
Aula avulsa: R$ 65.
Plano Essencial — 4 aulas/mês — R$ 240/mês.
Plano Ritmo — 8 aulas/mês, horário fixo — R$ 420/mês.
Plano Livre — aulas ilimitadas — R$ 560/mês.

# Experimental e Avaliação
A avaliação postural inicial é gratuita para alunos novos.
Aula experimental: R$ 30, valor abatido integralmente no primeiro plano.`,
  });

  await ingestDocument(db, tenantId, {
    title: 'Políticas do estúdio',
    kind: 'rules',
    isPriceSource: false,
    content: `# Remarcação e Cancelamento
Remarcações podem ser feitas com até 4 horas de antecedência sem custo.
Gestantes são bem-vindas com liberação médica a partir da 12ª semana.`,
  });

  await ingestDocument(db, tenantId, {
    title: 'FAQ do site',
    kind: 'faq',
    isPriceSource: false,
    content: `# Estrutura e Acesso
Temos estacionamento conveniado na rua ao lado com 2 horas gratuitas.
Recomendamos roupas confortáveis e meias antiderrapantes.`,
  });

  const channelSeeds = [
    {
      kind: 'whatsapp',
      label: '+55 21 99712-0438',
      status: 'connected',
      activity: 214,
      error: null,
    },
    {
      kind: 'widget',
      label: 'estudiovento.com.br',
      status: 'connected',
      activity: 1284,
      error: null,
    },
    { kind: 'instagram', label: '@estudiovento', status: 'connected', activity: 86, error: null },
    {
      kind: 'telegram',
      label: '@estudiovento_bot',
      status: 'error',
      activity: 19,
      error:
        'Token inválido desde ontem, 16:40. O bot foi recriado no BotFather e o Tovena ainda guarda o token antigo.',
    },
    {
      kind: 'voz',
      label: 'Atende, transcreve e agenda por telefone',
      status: 'plan_locked',
      activity: 0,
      error: null,
    },
  ];

  for (const ch of channelSeeds) {
    await db.insert(channels).values({
      id: newId('chn'),
      tenantId,
      kind: ch.kind,
      label: ch.label,
      status: ch.status,
      configJson: '{}',
      errorMessage: ch.error,
      activityCount: ch.activity,
      updatedAt: now,
    });
  }

  const leadSeeds = [
    {
      name: 'Beatriz Nogueira Fernandes',
      contact: '+5521998011001',
      channel: 'whatsapp',
      stage: 'nova',
      value: 42000,
      summary: 'Perguntou o valor do Plano Ritmo (8 aulas/mês).',
      needsHuman: 0,
    },
    {
      name: 'Rafael Monteiro da Costa',
      contact: 'widget-rafael',
      channel: 'widget',
      stage: 'nova',
      value: 24000,
      summary: 'Quer saber se há turma às 07:00.',
      needsHuman: 0,
    },
    {
      name: 'Camila Oliveira Peixoto',
      contact: 'ig:camila_p',
      channel: 'instagram',
      stage: 'em-conversa',
      value: 56000,
      summary: 'Pediu desconto para plano semestral em dupla.',
      needsHuman: 1,
    },
    {
      name: 'Thiago Vasconcelos',
      contact: 'tg:882910',
      channel: 'telegram',
      stage: 'em-conversa',
      value: 42000,
      summary: 'Enviou comprovante de aula experimental para conferência.',
      needsHuman: 1,
    },
    {
      name: 'Helena Prado',
      contact: '+5521998011005',
      channel: 'whatsapp',
      stage: 'agendada',
      value: 42000,
      summary: 'Avaliação postural marcada para amanhã às 09:00.',
      needsHuman: 0,
    },
    {
      name: 'Lucas Andrade',
      contact: 'widget-lucas',
      channel: 'widget',
      stage: 'agendada',
      value: 24000,
      summary: 'Experimental confirmada para quinta às 18:00.',
      needsHuman: 0,
    },
    {
      name: 'Fernanda Albuquerque',
      contact: '+5521998011007',
      channel: 'whatsapp',
      stage: 'cliente',
      value: 56000,
      summary: 'Assinou Plano Livre após aula experimental.',
      needsHuman: 0,
    },
    {
      name: 'Pedro Henrique Gomes',
      contact: 'ig:phgomes',
      channel: 'instagram',
      stage: 'perdida',
      value: 24000,
      summary: 'Procurava aula de crossfit, fora do catálogo.',
      needsHuman: 0,
    },
  ];

  const createdLeadIds: string[] = [];
  for (let i = 0; i < leadSeeds.length; i++) {
    const s = leadSeeds[i]!;
    const leadId = newId('led');
    createdLeadIds.push(leadId);
    const ts = new Date(Date.now() - (i + 1) * 18 * 60_000).toISOString();
    await db.insert(leads).values({
      id: leadId,
      tenantId,
      name: s.name,
      contact: s.contact,
      channel: s.channel,
      stage: s.stage,
      estimatedValueCents: s.value,
      summary: s.summary,
      needsHuman: s.needsHuman,
      assignedHuman: 0,
      lastMessageAt: ts,
      createdAt: ts,
    });
  }

  const firstLeadId = createdLeadIds[0]!;
  const handoffLeadId = createdLeadIds[2]!;
  const extractionLeadId = createdLeadIds[3]!;
  const bookedLeadId = createdLeadIds[4]!;

  await db.insert(messages).values([
    {
      id: newId('msg'),
      tenantId,
      leadId: firstLeadId,
      sender: 'lead',
      channel: 'whatsapp',
      content: 'Oi! Quanto custa o plano de 8 aulas por mês?',
      createdAt: new Date(Date.now() - 25 * 60_000).toISOString(),
    },
    {
      id: newId('msg'),
      tenantId,
      leadId: firstLeadId,
      sender: 'agent',
      channel: 'whatsapp',
      content:
        'O Plano Ritmo fica em R$ 420/mês — são 8 aulas por mês com horário fixo. A avaliação postural inicial é gratuita para alunos novos. Deseja reservar um horário?',
      sourceDocId: catalogDoc.docId,
      sourceAnchor: 'Catálogo de aulas e planos · #planos',
      sourceExcerpt:
        'Plano Ritmo — 8 aulas/mês, horário fixo — R$ 420/mês. A avaliação postural inicial é gratuita para alunos novos.',
      latencyMs: 2400,
      trajectoryJson: JSON.stringify({
        confidence: 0.94,
        model: 'grounded-rules',
        steps: [
          {
            tool: 'search_catalog',
            args: { query: 'plano 8 aulas' },
            resultSummary: 'Encontrou 1 trecho, topo: Catálogo de aulas e planos · #planos',
            durationMs: 14,
          },
          {
            tool: 'draft_reply',
            args: { citationAnchor: 'planos' },
            resultSummary: 'Resposta apoiada em Catálogo de aulas e planos (#planos).',
            durationMs: 8,
          },
        ],
      }),
      createdAt: new Date(Date.now() - 24 * 60_000).toISOString(),
    },
    {
      id: newId('msg'),
      tenantId,
      leadId: handoffLeadId,
      sender: 'lead',
      channel: 'instagram',
      content: 'Vocês conseguem dar 20% de desconto se eu fechar o plano semestral com minha irmã?',
      createdAt: new Date(Date.now() - 40 * 60_000).toISOString(),
    },
    {
      id: newId('msg'),
      tenantId,
      leadId: handoffLeadId,
      sender: 'agent',
      channel: 'instagram',
      content:
        'Passei esta conversa para o time com todo o contexto. Em instantes alguém continua por aqui.',
      latencyMs: 1100,
      trajectoryJson: JSON.stringify({
        confidence: 0.96,
        model: 'grounded-rules',
        handoffReason: 'Lead solicitou desconto fora da tabela padrão.',
        steps: [
          {
            tool: 'transfer_to_human',
            args: { reason: 'Negociação de desconto' },
            resultSummary: 'Encaminhado ao time.',
            durationMs: 9,
          },
        ],
      }),
      createdAt: new Date(Date.now() - 39 * 60_000).toISOString(),
    },
  ]);

  await db.insert(appointments).values({
    id: newId('apt'),
    tenantId,
    leadId: bookedLeadId,
    title: 'Avaliação postural — Helena Prado',
    startsAt: `${new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}T09:00:00`,
    endsAt: `${new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)}T10:00:00`,
    status: 'confirmed',
    reminderSent: 0,
    createdAt: now,
  });

  await db.insert(extractedDocs).values({
    id: newId('ext'),
    tenantId,
    leadId: extractionLeadId,
    docType: 'receipt',
    rawText: 'Comprovante Pix\nPagador: Thiago Vasconcelos\nValor: R$ 30,00\nRef: E2E20261211001',
    extractedJson: JSON.stringify({
      docType: 'receipt',
      payerOrClient: 'Thiago Vasconcelos',
      amountCents: 3000,
      currency: 'BRL',
      dateIso: null,
      referenceCode: 'E2E20261211001',
      paymentMethod: 'pix',
      items: [],
    }),
    confidence: 0.79,
    needsReview: 1,
    createdAt: now,
  });

  await db.insert(invoices).values([
    {
      id: newId('inv'),
      tenantId,
      receiptNumber: 'PR-2026-0298',
      planId: 'estudio',
      billingCycle: 'monthly',
      amountCents: 19700,
      paymentMethod: 'pix',
      installments: 1,
      paidCents: 19700,
      remainingCents: 0,
      status: 'paid',
      provider: 'mercadopago',
      dueAt: '2026-12-10T09:00:00.000Z',
      paidAt: '2026-12-10T09:12:00.000Z',
      createdAt: '2026-12-10T09:00:00.000Z',
    },
    {
      id: newId('inv'),
      tenantId,
      receiptNumber: 'PR-2026-0287',
      planId: 'estudio',
      billingCycle: 'monthly',
      amountCents: 19700,
      paymentMethod: 'partial_50',
      installments: 2,
      paidCents: 19700,
      remainingCents: 0,
      status: 'paid',
      provider: 'stripe',
      dueAt: '2026-11-10T09:00:00.000Z',
      paidAt: '2026-11-10T09:04:00.000Z',
      createdAt: '2026-11-10T09:00:00.000Z',
    },
    {
      id: newId('inv'),
      tenantId,
      receiptNumber: 'PR-2026-0271',
      planId: 'estudio',
      billingCycle: 'monthly',
      amountCents: 19700,
      paymentMethod: 'pix',
      installments: 1,
      paidCents: 0,
      remainingCents: 19700,
      status: 'failed',
      provider: 'stripe',
      dueAt: '2026-10-10T09:00:00.000Z',
      paidAt: null,
      createdAt: '2026-10-10T09:00:00.000Z',
    },
  ]);

  return { email: DEMO_EMAIL, password: DEMO_PASSWORD, tenantSlug: 'estudio-vento' };
}
