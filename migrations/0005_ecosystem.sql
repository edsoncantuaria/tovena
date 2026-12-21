CREATE TABLE IF NOT EXISTS ecosystem_configs (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  environment TEXT NOT NULL,
  source_app TEXT NOT NULL DEFAULT 'ostiva',
  tenant_ref TEXT NOT NULL,
  secret_encrypted TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  revoked_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ecosystem_configs_active_ref
  ON ecosystem_configs (environment, tenant_ref)
  WHERE revoked_at IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_ecosystem_configs_tenant_env_source
  ON ecosystem_configs (tenant_id, environment, source_app);

CREATE TABLE IF NOT EXISTS ecosystem_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  config_id TEXT NOT NULL,
  environment TEXT NOT NULL,
  source TEXT NOT NULL,
  type TEXT NOT NULL,
  event_id TEXT NOT NULL,
  correlation_id TEXT NOT NULL,
  causation_id TEXT,
  idempotency_key TEXT NOT NULL,
  webhook_id TEXT NOT NULL,
  status TEXT NOT NULL,
  lead_id TEXT,
  appointment_id TEXT,
  callback_url TEXT,
  callback_status TEXT NOT NULL DEFAULT 'none',
  callback_attempts INTEGER NOT NULL DEFAULT 0,
  callback_last_error TEXT,
  summary_min TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ecosystem_events_idempotency
  ON ecosystem_events (tenant_id, environment, idempotency_key);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ecosystem_events_webhook
  ON ecosystem_events (tenant_id, environment, webhook_id);

CREATE INDEX IF NOT EXISTS idx_ecosystem_events_tenant_created
  ON ecosystem_events (tenant_id, created_at);

ALTER TABLE leads ADD COLUMN origin TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN external_ref TEXT NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN correlation_id TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS ecosystem_module_keys (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL,
  environment TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  key_prefix TEXT NOT NULL,
  scopes_json TEXT NOT NULL DEFAULT '[]',
  created_at TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_ecosystem_module_keys_tenant
  ON ecosystem_module_keys (tenant_id, environment);
