import { z } from 'zod';
import { isValidLocalDateTime, isValidOpeningHours } from './datetime.js';
import { isAcceptableContact } from './phone.js';

export const LEAD_STAGES = ['nova', 'em-conversa', 'agendada', 'cliente', 'perdida'] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const CHANNEL_KINDS = ['whatsapp', 'widget', 'instagram', 'telegram', 'voz'] as const;
export type ChannelKind = (typeof CHANNEL_KINDS)[number];

export const LOCALES = ['en', 'pt-BR', 'es'] as const;
export type AppLocale = (typeof LOCALES)[number];

export const registerSchema = z.object({
  businessName: z.string().trim().min(2, 'Informe o nome do negócio.').max(120),
  email: z.string().trim().email('E-mail inválido.').max(160),
  password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres.').max(128),
  locale: z.enum(LOCALES).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email('E-mail inválido.'),
  password: z.string().min(1, 'Informe sua senha.'),
});

export const forgotSchema = z.object({
  email: z.string().trim().email('E-mail inválido.'),
});

export const resetSchema = z.object({
  token: z.string().min(16, 'Token inválido.'),
  password: z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres.').max(128),
});

const leadName = z.string().trim().min(2, 'Informe o nome do lead.').max(120);
const leadContact = z
  .string()
  .trim()
  .max(120)
  .refine(isAcceptableContact, 'Telefone inválido. Use DDD + número.');

export const createLeadSchema = z.object({
  name: leadName,
  contact: leadContact.optional().default(''),
  channel: z.enum(CHANNEL_KINDS).default('widget'),
  summary: z.string().trim().max(400).optional().default(''),
  estimatedValueCents: z.number().int().min(0).max(100_000_000).optional().default(0),
  photoUrl: z
    .string()
    .trim()
    .max(360_000)
    .refine(
      (v) => v === '' || /^https:\/\//.test(v) || /^data:image\/(png|jpeg|webp);base64,/.test(v),
      'Foto inválida.',
    )
    .optional()
    .default(''),
});

export const updateLeadSchema = z.object({
  name: leadName.optional(),
  // validado na rota apenas quando muda, para não bloquear cadastros antigos
  contact: z.string().trim().max(120).optional(),
  stage: z.enum(LEAD_STAGES).optional(),
  lostReason: z.string().trim().max(200).optional(),
  needsHuman: z.boolean().optional(),
  assignedHuman: z.boolean().optional(),
  summary: z.string().trim().max(400).optional(),
  estimatedValueCents: z.number().int().min(0).max(100_000_000).optional(),
  photoUrl: z
    .string()
    .trim()
    .max(360_000)
    .refine(
      (v) => v === '' || /^https:\/\//.test(v) || /^data:image\/(png|jpeg|webp);base64,/.test(v),
      'Foto inválida.',
    )
    .optional(),
});

export const agentConfigSchema = z.object({
  agentName: z.string().trim().min(1).max(60),
  locale: z.enum(LOCALES),
  agentTone: z.enum(['profissional', 'humanizado']),
  openingHours: z
    .string()
    .trim()
    .regex(/^\d{2}:\d{2}-\d{2}:\d{2}$/, 'Use o formato HH:MM-HH:MM.')
    .refine(isValidOpeningHours, 'Horário inválido: o fim precisa ser depois do início.'),
  followupHours: z.number().int().min(1).max(72),
  minConfidence: z.number().int().min(50).max(99),
  collectAfterHours: z.boolean(),
});

export const knowledgeDocSchema = z.object({
  title: z.string().trim().min(2, 'Informe o nome do documento.').max(140),
  kind: z.enum(['document', 'calendar', 'rules', 'faq']).default('document'),
  content: z.string().trim().min(5, 'Cole o conteúdo do documento.').max(40_000),
  isPriceSource: z.boolean().optional().default(false),
});

export const checkoutSchema = z.object({
  planId: z.enum(['base', 'estudio', 'rede']),
  billingCycle: z.enum(['monthly', 'annual']).default('monthly'),
  paymentMethod: z.enum(['pix', 'card_installments', 'partial_50']),
  installments: z.number().int().min(1).max(12).default(1),
  provider: z.enum(['stripe', 'mercadopago']).default('mercadopago'),
});

const localDateTime = z.string().refine(isValidLocalDateTime, 'Data e hora inválidas.');

export const createAppointmentSchema = z.object({
  leadId: z.string().min(1, 'Escolha o lead.'),
  title: z.string().trim().min(2, 'Informe o título.').max(120),
  startsAt: localDateTime,
  endsAt: localDateTime,
});

export const rescheduleAppointmentSchema = z.object({
  startsAt: localDateTime,
  endsAt: localDateTime.optional(),
  title: z.string().trim().min(2).max(120).optional(),
});
