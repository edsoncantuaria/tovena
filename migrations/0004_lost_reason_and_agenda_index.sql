ALTER TABLE leads ADD COLUMN lost_reason TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS idx_appointments_tenant_start ON appointments (tenant_id, starts_at);
