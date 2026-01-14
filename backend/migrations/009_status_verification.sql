-- Migration 009: Add status verification tracking for data sources
-- This allows admins to verify and double-check connection status

-- Add status_verified_at column to track when status was last verified
ALTER TABLE data_sources
ADD COLUMN IF NOT EXISTS status_verified_at TIMESTAMPTZ;

-- Add index for querying unverified or stale verifications
CREATE INDEX IF NOT EXISTS idx_data_sources_status_verified_at
ON data_sources(status_verified_at)
WHERE connection_method = 'oauth';

-- Comment explaining the column
COMMENT ON COLUMN data_sources.status_verified_at IS 'Timestamp when connection status was last verified by admin';
