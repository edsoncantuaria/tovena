import { and, desc, eq, isNull, or } from 'drizzle-orm';
import { z } from 'zod';
import type { Database } from '../db/client.js';
import { appointments, ecosystemConfigs, ecosystemEvents, leads, tenants } from '../db/schema.js';
import type { Env } from '../env.js';
import { newId } from '../lib/crypto.js';
import { CHANNEL_KINDS } from '../lib/validation.js';
import { decryptEcosystemSecret, encryptEcosystemSecret, hasEncryptionKey } from './crypto.js';
import { dispatchFollowupCallback, type EcosystemEnvironment } from './callback.js';
import { verifyStandardWebhook, type StandardWebhookHeaders } from './webhooks.js';

export const ECOSYSTEM_ENVIRONMENTS = ['sandbox', 'production'] as const;

export const ECOSYSTEM_DISCOVERY = {
  app: 'tovena',
  contract_version: 1,
  environments: ['sandbox', 'production'] as const,
  emits: ['followup.criado'] as const,
  consumes: ['lead.ganho'] as const,
  endpoints: {
    events: '/api/ecossistema/eventos',
    discovery: '/.well-known/ecossistema.json',
  },
  signature: 'standard-webhooks',
  module: {
    endpoints: {
      list: '/api/ecossistema/modulo/followups',
      detail: '/api/ecossistema/modulo/followups/:id',
      complete: '/api/ecossistema/modulo/followups/:id/concluir',
      reschedule: '/api/ecossistema/modulo/followups/:id/remarcar',
    },
    scopes: ['followups:read', 'followups:write'] as const,
    auth: 'bearer-api-key',
  },
};

export const ecosystemConfigInputSchema = z
  .object({
    environment: z.enum(ECOSYSTEM_ENVIRONMENTS),
    source_app: z.string().trim().min(2).max(60).optional(),
    sourceApp: z.string().trim().min(2).max(60).optional(),
    tenant_ref: z.string().trim().min(2).max(160).optional(),
    tenantRef: z.string().trim().min(2).max(160).optional(),
    secret: z.string().trim().min(8, 'Informe um segredo com pelo menos 8 caracteres.').max(512),
  })
  .transform((v) => ({
    environment: v.environment,
    sourceApp: (v.source_app ?? v.sourceApp ?? 'ostiva').toLowerCase(),
    tenantRef: (v.tenant_ref ?? v.tenantRef ?? '').trim(),
    secret: v.secret,
  }))
  .refine((v) => v.tenantRef.length >= 2, {
    message: 'Informe o identificador opaco (tenant_ref).',
    path: ['tenant_ref'],
  });

export const ecosystemEnvelopeSchema = z.object({
  id: z.string().trim().min(1).max(160),
  type: z.string().trim().min(1).max(120),
  version: z.literal(1),
  occurred_at: z.string().trim().min(1).max(80),
  source: z.string().trim().min(1).max(60),
  environment: z.enum(ECOSYSTEM_ENVIRONMENTS),
  tenant_ref: z.string().trim().min(1).max(160),
  correlation_id: z.string().trim().min(1).max(160),
  causation_id: z.string().trim().max(160).nullable().optional(),
  idempotency_key: z.string().trim().min(1).max(200),
  data: z.record(z.unknown()).default({}),
  links: z
    .object({
      status_callback: z.string().trim().max(1000).nullable().optional(),
    })
    .optional(),
});

export type EcosystemEnvelope = z.infer<typeof ecosystemEnvelopeSchema>;

export interface MaskedEcosystemConfig {
  id: string;
  environment: EcosystemEnvironment;
  sourceApp: string;
  tenantRef: string;
  configured: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  revokedAt: string | null;
}

function maskConfig(row: typeof ecosystemConfigs.$inferSelect): MaskedEcosystemConfig {
  return {
    id: row.id,
    environment: row.environment as EcosystemEnvironment,
    sourceApp: row.sourceApp,
    tenantRef: row.tenantRef,
    configured: true,
    active: row.revokedAt === null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    revokedAt: row.revokedAt,
  };
}

export async function listTenantConfigs(
  db: Database,
  tenantId: string,
  env: Env,
): Promise<{
  configs: MaskedEcosystemConfig[];
  endpoints: { events: string; discovery: string };
  keyConfigured: boolean;
}> {
  const rows = await db
    .select()
    .from(ecosystemConfigs)
    .where(eq(ecosystemConfigs.tenantId, tenantId))
    .orderBy(desc(ecosystemConfigs.updatedAt));

  const appUrl = (env.APP_URL ?? 'https://tovena.edsondev.com.br').replace(/\/$/, '');
  return {
    configs: rows.map(maskConfig),
    endpoints: {
      events: `${appUrl}${ECOSYSTEM_DISCOVERY.endpoints.events}`,
      discovery: `${appUrl}${ECOSYSTEM_DISCOVERY.endpoints.discovery}`,
    },
    keyConfigured: hasEncryptionKey(env),
  };
}

export async function saveTenantConfig(
  db: Database,
  env: Env,
  tenantId: string,
  input: {
    environment: EcosystemEnvironment;
    sourceApp: string;
    tenantRef: string;
    secret: string;
  },
): Promise<
  { ok: true; config: MaskedEcosystemConfig } | { ok: false; status: 409 | 503; error: string }
> {
  // Verifica conflito de tenant_ref ativo no mesmo ambiente (outro tenant ou outro source_app)
  const conflict = await db
    .select({
      id: ecosystemConfigs.id,
      tenantId: ecosystemConfigs.tenantId,
      sourceApp: ecosystemConfigs.sourceApp,
    })
    .from(ecosystemConfigs)
    .where(
      and(
        eq(ecosystemConfigs.environment, input.environment),
        eq(ecosystemConfigs.tenantRef, input.tenantRef),
        isNull(ecosystemConfigs.revokedAt),
      ),
    )
    .get();

  if (conflict && (conflict.tenantId !== tenantId || conflict.sourceApp !== input.sourceApp)) {
    return {
      ok: false,
      status: 409,
      error: 'Este tenant_ref já está em uso neste ambiente.',
    };
  }

  let secretEncrypted: string;
  try {
    secretEncrypted = await encryptEcosystemSecret(env, input.secret);
  } catch (err) {
    return {
      ok: false,
      status: 503,
      error:
        err instanceof Error
          ? err.message
          : 'Chave de criptografia do ecossistema não configurada.',
    };
  }

  const now = new Date().toISOString();
  const existing = await db
    .select()
    .from(ecosystemConfigs)
    .where(
      and(
        eq(ecosystemConfigs.tenantId, tenantId),
        eq(ecosystemConfigs.environment, input.environment),
        eq(ecosystemConfigs.sourceApp, input.sourceApp),
      ),
    )
    .get();

  if (existing) {
    await db
      .update(ecosystemConfigs)
      .set({
        tenantRef: input.tenantRef,
        secretEncrypted,
        updatedAt: now,
        revokedAt: null,
      })
      .where(eq(ecosystemConfigs.id, existing.id));
    const updated = await db
      .select()
      .from(ecosystemConfigs)
      .where(eq(ecosystemConfigs.id, existing.id))
      .get();
    return { ok: true, config: maskConfig(updated!) };
  }

  const id = newId('eco');
  await db.insert(ecosystemConfigs).values({
    id,
    tenantId,
    environment: input.environment,
    sourceApp: input.sourceApp,
    tenantRef: input.tenantRef,
    secretEncrypted,
    createdAt: now,
    updatedAt: now,
    revokedAt: null,
  });

  const created = await db.select().from(ecosystemConfigs).where(eq(ecosystemConfigs.id, id)).get();
  return { ok: true, config: maskConfig(created!) };
}

export async function revokeTenantConfig(
  db: Database,
  tenantId: string,
  environment: EcosystemEnvironment,
  sourceApp?: string,
): Promise<{ revokedCount: number; revokedAt: string }> {
  const now = new Date().toISOString();
  const conditions = [
    eq(ecosystemConfigs.tenantId, tenantId),
    eq(ecosystemConfigs.environment, environment),
    isNull(ecosystemConfigs.revokedAt),
  ];
  if (sourceApp) {
    conditions.push(eq(ecosystemConfigs.sourceApp, sourceApp.toLowerCase()));
  }

  const active = await db
    .select({ id: ecosystemConfigs.id })
    .from(ecosystemConfigs)
    .where(and(...conditions));

  for (const row of active) {
    await db
      .update(ecosystemConfigs)
      .set({ revokedAt: now, updatedAt: now })
      .where(eq(ecosystemConfigs.id, row.id));
  }

  return { revokedCount: active.length, revokedAt: now };
}

export async function listTenantEvents(db: Database, tenantId: string, limit = 50) {
  return db
    .select()
    .from(ecosystemEvents)
    .where(eq(ecosystemEvents.tenantId, tenantId))
    .orderBy(desc(ecosystemEvents.createdAt))
    .limit(limit);
}

function readString(data: Record<string, unknown>, ...keys: string[]): string {
  for (const k of keys) {
    const val = data[k];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return '';
}

function readInt(data: Record<string, unknown>, ...keys: string[]): number {
  for (const k of keys) {
    const val = data[k];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
      return Math.min(Math.round(val), 100_000_000);
    }
    if (typeof val === 'string' && /^\d+$/.test(val.trim())) {
      return Math.min(Number(val.trim()), 100_000_000);
    }
  }
  return 0;
}

function resolveChannel(rawChannel: string, source: string): string {
  const normalized = rawChannel.trim().toLowerCase();
  if ((CHANNEL_KINDS as readonly string[]).includes(normalized)) {
    return normalized;
  }
  return source.trim().toLowerCase() || 'ostiva';
}

function parseFutureFollowupDate(raw: string): Date | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  if (parsed.getTime() <= Date.now()) return null;
  return parsed;
}

function toLocalIso(date: Date): string {
  return date.toISOString().slice(0, 19);
}

async function scheduleFollowupAppointment(
  db: Database,
  tenantId: string,
  leadId: string,
  leadName: string,
  source: string,
  followupAtRaw: string,
): Promise<string> {
  const tenant = await db
    .select({ followupHours: tenants.followupHours })
    .from(tenants)
    .where(eq(tenants.id, tenantId))
    .get();
  const defaultHours = tenant?.followupHours ?? 4;

  const parsedFuture = parseFutureFollowupDate(followupAtRaw);
  let startDate = parsedFuture ?? new Date(Date.now() + defaultHours * 3_600_000);
  // Arredonda para o minuto fechado
  startDate = new Date(Math.ceil(startDate.getTime() / 60_000) * 60_000);

  // Evita conflito de horário avançando em blocos de 30 min se necessário
  const confirmed = await db
    .select({ startsAt: appointments.startsAt, endsAt: appointments.endsAt })
    .from(appointments)
    .where(and(eq(appointments.tenantId, tenantId), eq(appointments.status, 'confirmed')));

  let startsAt = toLocalIso(startDate);
  let endsAt = toLocalIso(new Date(startDate.getTime() + 30 * 60_000));

  for (let i = 0; i < 48; i++) {
    const hasConflict = confirmed.some((a) => a.startsAt < endsAt && a.endsAt > startsAt);
    if (!hasConflict) break;
    startDate = new Date(startDate.getTime() + 30 * 60_000);
    startsAt = toLocalIso(startDate);
    endsAt = toLocalIso(new Date(startDate.getTime() + 30 * 60_000));
  }

  const id = newId('apt');
  const now = new Date().toISOString();
  const title = `Follow-up ${source}: ${leadName}`.slice(0, 120);

  await db.insert(appointments).values({
    id,
    tenantId,
    leadId,
    title,
    startsAt,
    endsAt,
    status: 'confirmed',
    reminderSent: 0,
    createdAt: now,
  });

  return id;
}

export type IngestResult =
  | { status: 400 | 401 | 422 | 503; body: { error: string } }
  | {
      status: 200 | 201 | 202;
      body: {
        status: string;
        replay?: boolean;
        event_id: string;
        lead_id?: string | null;
        appointment_id?: string | null;
        followup_id?: string | null;
        correlation_id: string;
        callback_status: string;
      };
    };

export async function ingestEcosystemEvent(
  db: Database,
  env: Env,
  rawBody: string,
  headers: StandardWebhookHeaders,
): Promise<IngestResult> {
  let rawJson: unknown;
  try {
    rawJson = JSON.parse(rawBody);
  } catch {
    return { status: 400, body: { error: 'Corpo JSON inválido.' } };
  }

  const parsed = ecosystemEnvelopeSchema.safeParse(rawJson);
  if (!parsed.success) {
    return {
      status: 400,
      body: { error: parsed.error.issues[0]?.message ?? 'Envelope do ecossistema inválido.' },
    };
  }
  const envelope = parsed.data;
  const sourceNormalized = envelope.source.toLowerCase();

  if (
    !headers.webhookId.trim() ||
    !headers.webhookTimestamp.trim() ||
    !headers.webhookSignature.trim()
  ) {
    return { status: 401, body: { error: 'Assinatura ou origem inválida.' } };
  }

  // Localiza config ativa por (environment, tenant_ref)
  const config = await db
    .select()
    .from(ecosystemConfigs)
    .where(
      and(
        eq(ecosystemConfigs.environment, envelope.environment),
        eq(ecosystemConfigs.tenantRef, envelope.tenant_ref),
        isNull(ecosystemConfigs.revokedAt),
      ),
    )
    .get();

  if (!config || config.sourceApp !== sourceNormalized) {
    return { status: 401, body: { error: 'Assinatura ou origem inválida.' } };
  }

  let secret: string;
  try {
    secret = await decryptEcosystemSecret(env, config.secretEncrypted);
  } catch (err) {
    return {
      status: 503,
      body: {
        error:
          err instanceof Error
            ? err.message
            : 'Chave de criptografia do ecossistema não configurada.',
      },
    };
  }

  const validSig = await verifyStandardWebhook(secret, headers, rawBody);
  if (!validSig) {
    return { status: 401, body: { error: 'Assinatura ou origem inválida.' } };
  }

  const webhookId = headers.webhookId.trim();

  // Idempotência: mesma idempotency_key OU mesmo webhook-id no mesmo tenant/ambiente
  const existing = await db
    .select()
    .from(ecosystemEvents)
    .where(
      and(
        eq(ecosystemEvents.tenantId, config.tenantId),
        eq(ecosystemEvents.environment, envelope.environment),
        or(
          eq(ecosystemEvents.idempotencyKey, envelope.idempotency_key),
          eq(ecosystemEvents.webhookId, webhookId),
        ),
      ),
    )
    .get();

  if (existing) {
    let callbackStatus = existing.callbackStatus;
    if (
      existing.callbackStatus === 'failed' &&
      existing.callbackUrl &&
      existing.leadId &&
      existing.appointmentId
    ) {
      const retry = await dispatchFollowupCallback({
        callbackUrl: existing.callbackUrl,
        secret,
        environment: existing.environment as EcosystemEnvironment,
        tenantRef: config.tenantRef,
        correlationId: existing.correlationId,
        receivedEventId: existing.eventId,
        ecosystemEventId: existing.id,
        leadId: existing.leadId,
        appointmentId: existing.appointmentId,
      });
      callbackStatus = retry.status;
      await db
        .update(ecosystemEvents)
        .set({
          callbackStatus: retry.status,
          callbackAttempts: existing.callbackAttempts + retry.attempts,
          callbackLastError: retry.lastError,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(ecosystemEvents.id, existing.id));
    }

    return {
      status: 200,
      body: {
        status: 'duplicado',
        replay: true,
        event_id: existing.id,
        lead_id: existing.leadId,
        appointment_id: existing.appointmentId,
        followup_id: existing.appointmentId,
        correlation_id: existing.correlationId,
        callback_status: callbackStatus,
      },
    };
  }

  const now = new Date().toISOString();
  const ecoEventId = newId('eev');
  const callbackUrl = envelope.links?.status_callback?.trim() || null;

  if (envelope.type === 'lead.ganho') {
    const leadRef = readString(envelope.data, 'lead_ref', 'ref');
    const nameRaw = readString(envelope.data, 'nome', 'name');
    const contact = readString(envelope.data, 'contato', 'contact').slice(0, 120);
    const channelRaw = readString(envelope.data, 'canal', 'channel');
    const estimatedValueCents = readInt(
      envelope.data,
      'valor_estimado_centavos',
      'estimated_value_cents',
    );
    const summary = readString(envelope.data, 'resumo', 'summary').slice(0, 400);
    const followupAtRaw = readString(envelope.data, 'followup_at');

    if (!nameRaw && !contact && !leadRef) {
      return {
        status: 422,
        body: { error: 'Payload exige ao menos nome, contato ou lead_ref.' },
      };
    }

    const leadName = (nameRaw || contact || leadRef).slice(0, 120);
    const channel = resolveChannel(channelRaw, sourceNormalized);
    const leadId = newId('led');

    await db.insert(leads).values({
      id: leadId,
      tenantId: config.tenantId,
      name: leadName,
      contact,
      channel,
      stage: 'cliente',
      estimatedValueCents,
      summary:
        summary ||
        (leadRef ? `Origem ${sourceNormalized} (${leadRef})` : `Origem ${sourceNormalized}`),
      photoUrl: '',
      lostReason: '',
      origin: sourceNormalized,
      externalRef: leadRef.slice(0, 120),
      correlationId: envelope.correlation_id,
      needsHuman: 0,
      assignedHuman: 0,
      lastMessageAt: now,
      createdAt: now,
    });

    const appointmentId = await scheduleFollowupAppointment(
      db,
      config.tenantId,
      leadId,
      leadName,
      sourceNormalized,
      followupAtRaw,
    );

    const summaryMin = `${envelope.type} · ${leadRef || leadId}`;
    await db.insert(ecosystemEvents).values({
      id: ecoEventId,
      tenantId: config.tenantId,
      configId: config.id,
      environment: envelope.environment,
      source: sourceNormalized,
      type: envelope.type,
      eventId: envelope.id,
      correlationId: envelope.correlation_id,
      causationId: envelope.causation_id ?? null,
      idempotencyKey: envelope.idempotency_key,
      webhookId,
      status: 'processed',
      leadId,
      appointmentId,
      callbackUrl,
      callbackStatus: 'none',
      callbackAttempts: 0,
      callbackLastError: null,
      summaryMin,
      createdAt: now,
      updatedAt: now,
    });

    let callbackStatus = 'none';
    if (callbackUrl) {
      const dispatch = await dispatchFollowupCallback({
        callbackUrl,
        secret,
        environment: envelope.environment,
        tenantRef: config.tenantRef,
        correlationId: envelope.correlation_id,
        receivedEventId: envelope.id,
        ecosystemEventId: ecoEventId,
        leadId,
        appointmentId,
      });
      callbackStatus = dispatch.status;
      await db
        .update(ecosystemEvents)
        .set({
          callbackStatus: dispatch.status,
          callbackAttempts: dispatch.attempts,
          callbackLastError: dispatch.lastError,
          updatedAt: new Date().toISOString(),
        })
        .where(eq(ecosystemEvents.id, ecoEventId));
    }

    return {
      status: 201,
      body: {
        status: 'processado',
        event_id: ecoEventId,
        lead_id: leadId,
        appointment_id: appointmentId,
        followup_id: appointmentId,
        correlation_id: envelope.correlation_id,
        callback_status: callbackStatus,
      },
    };
  }

  // Qualquer outro tipo está fora do piloto: registra como ignorado sem efeito e sem declarar consumo
  await db.insert(ecosystemEvents).values({
    id: ecoEventId,
    tenantId: config.tenantId,
    configId: config.id,
    environment: envelope.environment,
    source: sourceNormalized,
    type: envelope.type,
    eventId: envelope.id,
    correlationId: envelope.correlation_id,
    causationId: envelope.causation_id ?? null,
    idempotencyKey: envelope.idempotency_key,
    webhookId,
    status: 'ignored',
    leadId: null,
    appointmentId: null,
    callbackUrl: null,
    callbackStatus: 'none',
    callbackAttempts: 0,
    callbackLastError: null,
    summaryMin: `ignorado · ${envelope.type.slice(0, 80)}`,
    createdAt: now,
    updatedAt: now,
  });

  return {
    status: 202,
    body: {
      status: 'ignorado',
      event_id: ecoEventId,
      correlation_id: envelope.correlation_id,
      callback_status: 'none',
    },
  };
}

export async function resendEventCallback(
  db: Database,
  env: Env,
  tenantId: string,
  eventId: string,
): Promise<
  | { ok: true; event: typeof ecosystemEvents.$inferSelect }
  | { ok: false; status: 400 | 404 | 503; error: string }
> {
  const row = await db
    .select()
    .from(ecosystemEvents)
    .where(and(eq(ecosystemEvents.id, eventId), eq(ecosystemEvents.tenantId, tenantId)))
    .get();

  if (!row) {
    return { ok: false, status: 404, error: 'Evento não encontrado.' };
  }
  if (!row.callbackUrl || !row.leadId || !row.appointmentId) {
    return { ok: false, status: 400, error: 'Este evento não possui callback de follow-up.' };
  }

  const config = await db
    .select()
    .from(ecosystemConfigs)
    .where(
      and(
        eq(ecosystemConfigs.id, row.configId),
        eq(ecosystemConfigs.tenantId, tenantId),
        isNull(ecosystemConfigs.revokedAt),
      ),
    )
    .get();

  if (!config) {
    return {
      ok: false,
      status: 400,
      error: 'Configuração deste ambiente foi revogada. Salve um novo segredo antes de reenviar.',
    };
  }

  let secret: string;
  try {
    secret = await decryptEcosystemSecret(env, config.secretEncrypted);
  } catch (err) {
    return {
      ok: false,
      status: 503,
      error:
        err instanceof Error
          ? err.message
          : 'Chave de criptografia do ecossistema não configurada.',
    };
  }

  const dispatch = await dispatchFollowupCallback({
    callbackUrl: row.callbackUrl,
    secret,
    environment: row.environment as EcosystemEnvironment,
    tenantRef: config.tenantRef,
    correlationId: row.correlationId,
    receivedEventId: row.eventId,
    ecosystemEventId: row.id,
    leadId: row.leadId,
    appointmentId: row.appointmentId,
  });

  await db
    .update(ecosystemEvents)
    .set({
      callbackStatus: dispatch.status,
      callbackAttempts: row.callbackAttempts + dispatch.attempts,
      callbackLastError: dispatch.lastError,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(ecosystemEvents.id, row.id));

  const updated = await db
    .select()
    .from(ecosystemEvents)
    .where(eq(ecosystemEvents.id, row.id))
    .get();
  return { ok: true, event: updated! };
}
