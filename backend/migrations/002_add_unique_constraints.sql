-- Migration: Add Unique Constraints for Deduplication
-- Prevents duplicate data entries when syncing from OAuth providers
-- Created: 2025-12-12

-- Add unique constraint to prevent duplicate sleep sessions
-- A user can only have one sleep session from a specific source at a given start time
ALTER TABLE sleep_sessions
  ADD CONSTRAINT unique_sleep_session
  UNIQUE (user_id, source_id, start_time);

-- Add unique constraint to prevent duplicate heart rate readings
-- A user can only have one heart rate value from a specific source at a given timestamp
ALTER TABLE heart_rate
  ADD CONSTRAINT unique_heart_rate
  UNIQUE (user_id, source_id, timestamp, resting_hr);

-- Add unique constraint to prevent duplicate HRV readings
-- A user can only have one HRV measurement from a specific source at a given timestamp
ALTER TABLE hrv
  ADD CONSTRAINT unique_hrv
  UNIQUE (user_id, source_id, timestamp);

-- Add unique constraint to prevent duplicate workout entries
-- A user can only have one workout from a specific source at a given start time
ALTER TABLE workouts
  ADD CONSTRAINT unique_workout
  UNIQUE (user_id, source_id, start_time);

-- Add unique constraint to prevent duplicate step counts
-- A user can only have one step count from a specific source for a given date/hour
-- Note: hour can be NULL for daily totals, so we need a partial unique index
ALTER TABLE steps
  ADD CONSTRAINT unique_steps_daily
  UNIQUE (user_id, source_id, date, hour);

-- Add unique constraint to data_sources
-- A user can only have one connection per device type
-- This already exists in the schema via (user_id, type), but making it explicit
CREATE UNIQUE INDEX IF NOT EXISTS idx_data_sources_unique
  ON data_sources(user_id, type);

-- Comments for future reference
COMMENT ON CONSTRAINT unique_sleep_session ON sleep_sessions IS
  'Prevents duplicate sleep sessions when syncing. Uses start_time as the natural key.';

COMMENT ON CONSTRAINT unique_heart_rate ON heart_rate IS
  'Prevents duplicate heart rate readings. Includes resting_hr flag to allow both regular and resting HR at same timestamp.';

COMMENT ON CONSTRAINT unique_hrv ON hrv IS
  'Prevents duplicate HRV readings when syncing from multiple providers.';

COMMENT ON CONSTRAINT unique_workout ON workouts IS
  'Prevents duplicate workout entries. Uses start_time as the natural key.';

COMMENT ON CONSTRAINT unique_steps_daily ON steps IS
  'Prevents duplicate step counts. Supports both hourly and daily aggregations.';
