import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const tenants = sqliteTable('tenants', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  locale: text('locale').notNull().default('pt-BR'),
  openingHours: text('opening_hours').notNull().default('07:00-20:00'),
  agentName: text('agent_name').notNull().default('Tovena'),
  agentTone: text('agent_tone').notNull().default('profissional'),
  followupHours: integer('followup_hours').notNull().default(4),
  minConfidence: integer('min_confidence').notNull().default(85),
  collectAfterHours: integer('collect_after_hours').notNull().default(1),
  planId: text('plan_id').notNull().default('estudio'),
  billingCycle: text('billing_cycle').notNull().default('monthly'),
  isDemo: integer('is_demo').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  passwordHash: text('password_hash').notNull(),
  role: text('role').notNull().default('owner'),
  createdAt: text('created_at').notNull(),
});

export const sessions = sqliteTable('sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  tenantId: text('tenant_id').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: text('expires_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const passwordResets = sqliteTable('password_resets', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  expiresAt: text('expires_at').notNull(),
  usedAt: text('used_at'),
  createdAt: text('created_at').notNull(),
});

export const leads = sqliteTable('leads', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  name: text('name').notNull(),
  contact: text('contact').notNull().default(''),
  channel: text('channel').notNull().default('widget'),
  stage: text('stage').notNull().default('nova'),
  estimatedValueCents: integer('estimated_value_cents').notNull().default(0),
  summary: text('summary').notNull().default(''),
  photoUrl: text('photo_url').notNull().default(''),
  lostReason: text('lost_reason').notNull().default(''),
  origin: text('origin').notNull().default(''),
  externalRef: text('external_ref').notNull().default(''),
  correlationId: text('correlation_id').notNull().default(''),
  needsHuman: integer('needs_human').notNull().default(0),
  assignedHuman: integer('assigned_human').notNull().default(0),
  lastMessageAt: text('last_message_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const messages = sqliteTable('messages', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  leadId: text('lead_id').notNull(),
  sender: text('sender').notNull(),
  channel: text('channel').notNull(),
  content: text('content').notNull(),
  sourceDocId: text('source_doc_id'),
  sourceAnchor: text('source_anchor'),
  sourceExcerpt: text('source_excerpt'),
  latencyMs: integer('latency_ms'),
  trajectoryJson: text('trajectory_json'),
  createdAt: text('created_at').notNull(),
});

export const knowledgeDocs = sqliteTable('knowledge_docs', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  title: text('title').notNull(),
  kind: text('kind').notNull().default('document'),
  content: text('content').notNull(),
  isPriceSource: integer('is_price_source').notNull().default(0),
  usageCount: integer('usage_count').notNull().default(0),
  updatedAt: text('updated_at').notNull(),
  createdAt: text('created_at').notNull(),
});

export const knowledgeChunks = sqliteTable('knowledge_chunks', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  docId: text('doc_id').notNull(),
  anchor: text('anchor').notNull(),
  content: text('content').notNull(),
  tokenCount: integer('token_count').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const appointments = sqliteTable('appointments', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  leadId: text('lead_id').notNull(),
  title: text('title').notNull(),
  startsAt: text('starts_at').notNull(),
  endsAt: text('ends_at').notNull(),
  status: text('status').notNull().default('confirmed'),
  reminderSent: integer('reminder_sent').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const channels = sqliteTable('channels', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  kind: text('kind').notNull(),
  label: text('label').notNull(),
  status: text('status').notNull().default('disconnected'),
  configJson: text('config_json').notNull().default('{}'),
  errorMessage: text('error_message'),
  activityCount: integer('activity_count').notNull().default(0),
  updatedAt: text('updated_at').notNull(),
});

export const extractedDocs = sqliteTable('extracted_docs', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  leadId: text('lead_id').notNull(),
  docType: text('doc_type').notNull(),
  rawText: text('raw_text').notNull(),
  extractedJson: text('extracted_json').notNull(),
  confidence: real('confidence').notNull(),
  needsReview: integer('needs_review').notNull().default(0),
  reviewedBy: text('reviewed_by'),
  reviewedAt: text('reviewed_at'),
  createdAt: text('created_at').notNull(),
});

export const invoices = sqliteTable('invoices', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  receiptNumber: text('receipt_number').notNull().unique(),
  planId: text('plan_id').notNull(),
  billingCycle: text('billing_cycle').notNull().default('monthly'),
  amountCents: integer('amount_cents').notNull(),
  paymentMethod: text('payment_method').notNull(),
  installments: integer('installments').notNull().default(1),
  paidCents: integer('paid_cents').notNull().default(0),
  remainingCents: integer('remaining_cents').notNull().default(0),
  secondDueAt: text('second_due_at'),
  status: text('status').notNull().default('paid'),
  provider: text('provider').notNull().default('mercadopago'),
  providerRef: text('provider_ref'),
  chargeCents: integer('charge_cents').notNull().default(0),
  checkoutUrl: text('checkout_url'),
  dueAt: text('due_at').notNull(),
  paidAt: text('paid_at'),
  createdAt: text('created_at').notNull(),
});

export const webhookEvents = sqliteTable('webhook_events', {
  id: text('id').primaryKey(),
  provider: text('provider').notNull(),
  eventId: text('event_id').notNull(),
  payloadHash: text('payload_hash').notNull(),
  processedAt: text('processed_at').notNull(),
});

export const mcpTokens = sqliteTable('mcp_tokens', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  name: text('name').notNull(),
  tokenHash: text('token_hash').notNull().unique(),
  allowedToolsJson: text('allowed_tools_json').notNull(),
  createdAt: text('created_at').notNull(),
  revokedAt: text('revoked_at'),
});

export const ecosystemConfigs = sqliteTable('ecosystem_configs', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  environment: text('environment').notNull(),
  sourceApp: text('source_app').notNull().default('ostiva'),
  tenantRef: text('tenant_ref').notNull(),
  secretEncrypted: text('secret_encrypted').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  revokedAt: text('revoked_at'),
});

export const ecosystemEvents = sqliteTable('ecosystem_events', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  configId: text('config_id').notNull(),
  environment: text('environment').notNull(),
  source: text('source').notNull(),
  type: text('type').notNull(),
  eventId: text('event_id').notNull(),
  correlationId: text('correlation_id').notNull(),
  causationId: text('causation_id'),
  idempotencyKey: text('idempotency_key').notNull(),
  webhookId: text('webhook_id').notNull(),
  status: text('status').notNull(),
  leadId: text('lead_id'),
  appointmentId: text('appointment_id'),
  callbackUrl: text('callback_url'),
  callbackStatus: text('callback_status').notNull().default('none'),
  callbackAttempts: integer('callback_attempts').notNull().default(0),
  callbackLastError: text('callback_last_error'),
  summaryMin: text('summary_min').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const ecosystemModuleKeys = sqliteTable('ecosystem_module_keys', {
  id: text('id').primaryKey(),
  tenantId: text('tenant_id').notNull(),
  environment: text('environment').notNull(),
  keyHash: text('key_hash').notNull().unique(),
  keyPrefix: text('key_prefix').notNull(),
  scopesJson: text('scopes_json').notNull().default('[]'),
  createdAt: text('created_at').notNull(),
  lastUsedAt: text('last_used_at'),
  revokedAt: text('revoked_at'),
});
