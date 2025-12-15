-- ============================================================
-- Migration 006: Admin System
-- ============================================================
-- This migration adds support for:
-- 1. Admin roles (admin, viewer)
-- 2. Sync run tracking
-- 3. Admin audit logging
-- 4. Error grouping and monitoring
-- ============================================================

-- ============================================================
-- 1. Add role column to users table
-- ============================================================

DO $$
BEGIN
  -- Create role enum if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'viewer');
  END IF;
END $$;

ALTER TABLE users
ADD COLUMN IF NOT EXISTS role user_role DEFAULT NULL;

COMMENT ON COLUMN users.role IS 'Admin role: admin (full access) or viewer (read-only)';

-- Index for fast role lookups
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role) WHERE role IS NOT NULL;

-- ============================================================
-- 2. Sync runs table (track all sync operations)
-- ============================================================

CREATE TABLE IF NOT EXISTS sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- What was synced
  data_source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider VARCHAR(50) NOT NULL,

  -- Trigger metadata
  trigger_type VARCHAR(20) NOT NULL CHECK (trigger_type IN ('scheduled', 'manual', 'oauth_callback')),
  triggered_by_admin_id UUID REFERENCES users(id) ON DELETE SET NULL,

  -- Timing
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,

  -- Status
  status VARCHAR(20) NOT NULL CHECK (status IN ('running', 'success', 'partial_success', 'failed')),

  -- Results
  records_attempted INTEGER DEFAULT 0,
  records_succeeded INTEGER DEFAULT 0,
  records_failed INTEGER DEFAULT 0,

  -- Error tracking
  error_code VARCHAR(50),
  error_message TEXT,
  error_details JSONB,

  -- Created timestamp
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for admin queries
CREATE INDEX IF NOT EXISTS idx_sync_runs_data_source ON sync_runs(data_source_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_runs_user ON sync_runs(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_runs_status ON sync_runs(status, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_runs_provider ON sync_runs(provider, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_sync_runs_started_at ON sync_runs(started_at DESC);

COMMENT ON TABLE sync_runs IS 'Tracks all sync operations with timing, status, and results';

-- ============================================================
-- 3. Sync run items table (granular per-data-type tracking)
-- ============================================================

CREATE TABLE IF NOT EXISTS sync_run_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Parent sync run
  sync_run_id UUID NOT NULL REFERENCES sync_runs(id) ON DELETE CASCADE,

  -- Data type (heart_rate, sleep_sessions, etc.)
  data_type VARCHAR(50) NOT NULL,

  -- Timing
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,

  -- Status
  status VARCHAR(20) NOT NULL CHECK (status IN ('running', 'success', 'failed', 'skipped')),

  -- Results
  records_fetched INTEGER DEFAULT 0,
  records_inserted INTEGER DEFAULT 0,
  records_updated INTEGER DEFAULT 0,
  records_skipped INTEGER DEFAULT 0,

  -- Error tracking
  error_message TEXT,
  error_details JSONB,

  -- Created timestamp
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_sync_run_items_sync_run ON sync_run_items(sync_run_id);
CREATE INDEX IF NOT EXISTS idx_sync_run_items_data_type ON sync_run_items(data_type, status);

COMMENT ON TABLE sync_run_items IS 'Granular tracking of each data type within a sync run';

-- ============================================================
-- 4. Admin audit logs table
-- ============================================================

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Who performed the action
  admin_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  admin_email VARCHAR(255) NOT NULL, -- Denormalized for historical record
  admin_role user_role NOT NULL,

  -- What action was performed
  action VARCHAR(50) NOT NULL, -- e.g., 'trigger_sync', 'disable_source', 'ack_error'

  -- Target of the action
  target_type VARCHAR(50), -- e.g., 'user', 'data_source', 'sync_run', 'error_group'
  target_id UUID, -- ID of the target entity

  -- Action details
  payload JSONB, -- Additional context (e.g., {provider: 'fitbit', reason: 'auth_expired'})

  -- Request metadata
  ip_address INET,
  user_agent TEXT,

  -- Timestamp
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for audit queries
CREATE INDEX IF NOT EXISTS idx_audit_logs_admin_user ON admin_audit_logs(admin_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON admin_audit_logs(action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_target ON admin_audit_logs(target_type, target_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON admin_audit_logs(created_at DESC);

COMMENT ON TABLE admin_audit_logs IS 'Audit trail for all admin actions';

-- ============================================================
-- 5. Error groups table (aggregate similar errors)
-- ============================================================

CREATE TABLE IF NOT EXISTS error_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Error classification
  error_code VARCHAR(50) NOT NULL, -- e.g., 'AUTH_EXPIRED', 'RATE_LIMIT', 'API_ERROR'
  provider VARCHAR(50), -- NULL for system-wide errors

  -- Aggregation
  first_occurrence TIMESTAMPTZ NOT NULL,
  last_occurrence TIMESTAMPTZ NOT NULL,
  occurrence_count INTEGER NOT NULL DEFAULT 1,

  -- Affected entities
  affected_users_count INTEGER DEFAULT 0,
  affected_data_sources_count INTEGER DEFAULT 0,

  -- Status
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'acknowledged', 'resolved')),
  acknowledged_by_admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
  acknowledged_at TIMESTAMPTZ,

  -- Sample error details
  sample_error_message TEXT,
  sample_error_details JSONB,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_error_groups_status ON error_groups(status, last_occurrence DESC);
CREATE INDEX IF NOT EXISTS idx_error_groups_provider ON error_groups(provider, status);
CREATE INDEX IF NOT EXISTS idx_error_groups_code ON error_groups(error_code, status);

COMMENT ON TABLE error_groups IS 'Aggregated error tracking for admin monitoring';

-- ============================================================
-- 6. Helper views for admin dashboard
-- ============================================================

-- View: Admin overview statistics
CREATE OR REPLACE VIEW admin_overview_stats AS
SELECT
  (SELECT COUNT(*) FROM users) as total_users,
  (SELECT COUNT(*) FROM users WHERE created_at > NOW() - INTERVAL '7 days') as users_last_7_days,
  (SELECT COUNT(*) FROM users WHERE created_at > NOW() - INTERVAL '30 days') as users_last_30_days,

  (SELECT COUNT(*) FROM data_sources WHERE connection_status = 'connected') as connected_sources,
  (SELECT COUNT(*) FROM data_sources WHERE connection_status = 'error') as error_sources,
  (SELECT COUNT(*) FROM data_sources WHERE connection_status = 'disconnected') as disconnected_sources,

  (SELECT COUNT(*) FROM sync_runs WHERE started_at > NOW() - INTERVAL '24 hours') as syncs_last_24h,
  (SELECT COUNT(*) FROM sync_runs WHERE status = 'success' AND started_at > NOW() - INTERVAL '24 hours') as successful_syncs_last_24h,
  (SELECT COUNT(*) FROM sync_runs WHERE status = 'failed' AND started_at > NOW() - INTERVAL '24 hours') as failed_syncs_last_24h,

  (SELECT COUNT(*) FROM error_groups WHERE status = 'active') as active_error_groups;

COMMENT ON VIEW admin_overview_stats IS 'Pre-computed statistics for admin dashboard overview';

-- View: Data sources with stale data (connected but no recent sync)
CREATE OR REPLACE VIEW admin_stale_data_sources AS
SELECT
  ds.id,
  ds.user_id,
  u.email as user_email,
  ds.type as provider,
  ds.type as device_name,
  ds.connection_status,
  ds.last_sync_at,
  EXTRACT(EPOCH FROM (NOW() - ds.last_sync_at)) / 86400 as days_since_sync,
  ds.created_at
FROM data_sources ds
JOIN users u ON ds.user_id = u.id
WHERE ds.connection_status = 'connected'
  AND ds.connection_method = 'oauth'
  AND (ds.last_sync_at IS NULL OR ds.last_sync_at < NOW() - INTERVAL '7 days')
ORDER BY ds.last_sync_at ASC NULLS FIRST;

COMMENT ON VIEW admin_stale_data_sources IS 'Connected data sources with no sync in 7+ days';

-- View: Sync success rate by provider (last 7 days)
CREATE OR REPLACE VIEW admin_provider_sync_stats AS
SELECT
  provider,
  COUNT(*) as total_syncs,
  COUNT(*) FILTER (WHERE status = 'success') as successful_syncs,
  COUNT(*) FILTER (WHERE status = 'failed') as failed_syncs,
  COUNT(*) FILTER (WHERE status = 'partial_success') as partial_syncs,
  ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'success') / NULLIF(COUNT(*), 0), 2) as success_rate_pct,
  AVG(duration_ms) FILTER (WHERE status = 'success') as avg_duration_ms,
  MAX(started_at) as last_sync_at
FROM sync_runs
WHERE started_at > NOW() - INTERVAL '7 days'
GROUP BY provider
ORDER BY total_syncs DESC;

COMMENT ON VIEW admin_provider_sync_stats IS 'Sync performance metrics by provider (last 7 days)';

-- ============================================================
-- 7. Triggers for automatic timestamp updates
-- ============================================================

-- Trigger function for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to error_groups
DROP TRIGGER IF EXISTS error_groups_updated_at ON error_groups;
CREATE TRIGGER error_groups_updated_at
BEFORE UPDATE ON error_groups
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 8. Grant permissions (if using role-based DB access)
-- ============================================================

-- If you're using database roles, uncomment and modify as needed:
-- GRANT SELECT ON admin_overview_stats TO your_app_role;
-- GRANT SELECT ON admin_stale_data_sources TO your_app_role;
-- GRANT SELECT ON admin_provider_sync_stats TO your_app_role;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON sync_runs TO your_app_role;
-- GRANT SELECT, INSERT ON sync_run_items TO your_app_role;
-- GRANT SELECT, INSERT ON admin_audit_logs TO your_app_role;
-- GRANT SELECT, INSERT, UPDATE ON error_groups TO your_app_role;

-- ============================================================
-- Migration complete
-- ============================================================
