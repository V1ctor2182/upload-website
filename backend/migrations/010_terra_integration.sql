-- Migration: Terra API Integration
-- Adds support for Terra as a wearable data source
-- Created: 2026-01-21

-- 1. Update connection_method constraint to add 'terra'
ALTER TABLE data_sources DROP CONSTRAINT IF EXISTS data_sources_connection_method_check;
ALTER TABLE data_sources ADD CONSTRAINT data_sources_connection_method_check
  CHECK (connection_method IN ('oauth', 'upload', 'terra'));

-- 2. Terra user mappings (links your user_id to Terra's user_id)
-- Terra assigns its own user_id when users connect; we need to map it to our internal user_id
CREATE TABLE IF NOT EXISTS terra_user_mappings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    terra_user_id VARCHAR(255) NOT NULL,
    terra_provider VARCHAR(100) NOT NULL,  -- e.g., 'GARMIN', 'FITBIT', 'WITHINGS'
    data_source_id UUID REFERENCES data_sources(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, terra_provider)  -- One mapping per provider per user
);

CREATE INDEX IF NOT EXISTS idx_terra_mappings_terra_user ON terra_user_mappings(terra_user_id);
CREATE INDEX IF NOT EXISTS idx_terra_mappings_user ON terra_user_mappings(user_id);

-- Add trigger for updated_at
CREATE TRIGGER update_terra_user_mappings_updated_at
    BEFORE UPDATE ON terra_user_mappings
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 3. Webhook event log for idempotency
-- Prevents duplicate processing when Terra retries failed webhooks
CREATE TABLE IF NOT EXISTS terra_webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id VARCHAR(255),  -- Terra's event reference if provided
    event_type VARCHAR(50) NOT NULL,
    terra_user_id VARCHAR(255),
    payload_hash VARCHAR(64) UNIQUE,  -- SHA256 of payload for dedup
    processed_at TIMESTAMP DEFAULT NOW(),
    status VARCHAR(20) DEFAULT 'processed'
);

CREATE INDEX IF NOT EXISTS idx_terra_events_hash ON terra_webhook_events(payload_hash);
CREATE INDEX IF NOT EXISTS idx_terra_events_user ON terra_webhook_events(terra_user_id, processed_at DESC);

-- Comments for documentation
COMMENT ON TABLE terra_user_mappings IS 'Maps Terra user IDs to internal user IDs. Each user can connect multiple providers through Terra.';
COMMENT ON TABLE terra_webhook_events IS 'Tracks processed webhook events for idempotency. Terra may retry failed webhooks.';
COMMENT ON COLUMN terra_user_mappings.terra_provider IS 'The provider name as returned by Terra (e.g., GARMIN, FITBIT, OURA)';
COMMENT ON COLUMN terra_webhook_events.payload_hash IS 'SHA256 hash of the webhook payload for deduplication';
