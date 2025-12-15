-- ============================================================
-- Migration 007: System Settings
-- ============================================================
-- This migration adds support for:
-- 1. System-wide configuration settings (sync frequency, etc.)
-- 2. Flexible key-value storage for admin-configurable settings
-- ============================================================

-- ============================================================
-- 1. System settings table
-- ============================================================

CREATE TABLE IF NOT EXISTS system_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Setting key (unique identifier)
  key VARCHAR(100) UNIQUE NOT NULL,

  -- Setting value (stored as JSONB for flexibility)
  value JSONB NOT NULL,

  -- Metadata
  description TEXT,
  category VARCHAR(50), -- e.g., 'sync', 'security', 'notifications'

  -- Audit trail
  updated_by_admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_by_email VARCHAR(255),

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for fast lookups
CREATE INDEX IF NOT EXISTS idx_system_settings_key ON system_settings(key);
CREATE INDEX IF NOT EXISTS idx_system_settings_category ON system_settings(category);

COMMENT ON TABLE system_settings IS 'System-wide configuration settings';
COMMENT ON COLUMN system_settings.key IS 'Unique setting identifier (e.g., sync.frequency)';
COMMENT ON COLUMN system_settings.value IS 'Setting value stored as JSONB (flexible schema)';

-- Trigger for updated_at
DROP TRIGGER IF EXISTS system_settings_updated_at ON system_settings;
CREATE TRIGGER system_settings_updated_at
BEFORE UPDATE ON system_settings
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();

-- ============================================================
-- 2. Insert default settings
-- ============================================================

INSERT INTO system_settings (key, value, description, category)
VALUES
  (
    'sync.frequency',
    '{"interval_hours": 6, "cron": "0 */6 * * *"}',
    'Automatic sync frequency for OAuth data sources',
    'sync'
  ),
  (
    'sync.enabled',
    'true',
    'Enable/disable automatic syncing',
    'sync'
  ),
  (
    'sync.delay_between_sources_ms',
    '1000',
    'Delay between syncing different data sources (milliseconds)',
    'sync'
  )
ON CONFLICT (key) DO NOTHING;

-- ============================================================
-- Migration complete
-- ============================================================
