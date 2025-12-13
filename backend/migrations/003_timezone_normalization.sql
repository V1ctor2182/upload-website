-- Migration 003: Timezone Normalization
-- Converts all timestamp columns to TIMESTAMPTZ (UTC)
-- Adds timezone metadata for preserving original device timezones
-- Created: 2025-12-12
-- Implements: Milestone 5 - D5.2 Timezone Normalization

-- ============================================================================
-- CRITICAL: This migration requires downtime as it modifies core tables
-- Estimated time: 5-10 minutes for tables with 1M+ records
-- ============================================================================

BEGIN;

-- Step 1: Add timezone settings to users table
-- ============================================================================
ALTER TABLE users
  ADD COLUMN timezone VARCHAR(100) DEFAULT 'America/New_York',
  ADD COLUMN timezone_offset INTEGER; -- Minutes offset from UTC for quick calculations

COMMENT ON COLUMN users.timezone IS 'IANA timezone (e.g., America/New_York, Europe/London)';
COMMENT ON COLUMN users.timezone_offset IS 'Current offset from UTC in minutes (cached, updated daily)';

-- Step 2: Add original_timezone metadata to time-series tables
-- ============================================================================

-- Heart Rate
ALTER TABLE heart_rate
  ADD COLUMN original_timezone VARCHAR(20),
  ADD COLUMN device_name VARCHAR(100);

-- Convert existing TIMESTAMP to TIMESTAMPTZ (assumes current data is in UTC)
ALTER TABLE heart_rate
  ALTER COLUMN timestamp TYPE TIMESTAMPTZ USING timestamp AT TIME ZONE 'UTC';

COMMENT ON COLUMN heart_rate.original_timezone IS 'Original timezone from device (e.g., -0500, UTC, America/New_York)';
COMMENT ON COLUMN heart_rate.device_name IS 'Device that recorded this measurement (e.g., Apple Watch, Fitbit Charge 5)';

-- HRV
ALTER TABLE hrv
  ADD COLUMN original_timezone VARCHAR(20),
  ADD COLUMN device_name VARCHAR(100);

ALTER TABLE hrv
  ALTER COLUMN timestamp TYPE TIMESTAMPTZ USING timestamp AT TIME ZONE 'UTC';

-- Sleep Sessions
ALTER TABLE sleep_sessions
  ADD COLUMN original_timezone VARCHAR(20),
  ADD COLUMN device_name VARCHAR(100),
  ADD COLUMN sleep_day DATE; -- The "day" this sleep belongs to (in user's timezone)

ALTER TABLE sleep_sessions
  ALTER COLUMN start_time TYPE TIMESTAMPTZ USING start_time AT TIME ZONE 'UTC',
  ALTER COLUMN end_time TYPE TIMESTAMPTZ USING end_time AT TIME ZONE 'UTC';

COMMENT ON COLUMN sleep_sessions.sleep_day IS 'The date this sleep session belongs to (in user local time). Sleep from 11 PM Jan 15 → 7 AM Jan 16 has sleep_day = 2025-01-15';

-- Add index for querying sleep by day
CREATE INDEX idx_sleep_user_day ON sleep_sessions(user_id, sleep_day DESC);

-- Steps
ALTER TABLE steps
  ADD COLUMN original_timezone VARCHAR(20);

-- Steps.date is already DATE type, no conversion needed

-- Workouts
ALTER TABLE workouts
  ADD COLUMN original_timezone VARCHAR(20),
  ADD COLUMN device_name VARCHAR(100);

ALTER TABLE workouts
  ALTER COLUMN start_time TYPE TIMESTAMPTZ USING start_time AT TIME ZONE 'UTC',
  ALTER COLUMN end_time TYPE TIMESTAMPTZ USING end_time AT TIME ZONE 'UTC';

-- Step 3: Update data_sources timestamps
-- ============================================================================
ALTER TABLE data_sources
  ALTER COLUMN last_sync_at TYPE TIMESTAMPTZ USING last_sync_at AT TIME ZONE 'UTC',
  ALTER COLUMN oauth_token_expires_at TYPE TIMESTAMPTZ USING oauth_token_expires_at AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

-- Step 4: Update users timestamps
-- ============================================================================
ALTER TABLE users
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC',
  ALTER COLUMN updated_at TYPE TIMESTAMPTZ USING updated_at AT TIME ZONE 'UTC';

-- Step 5: Update raw_uploads timestamps
-- ============================================================================
ALTER TABLE raw_uploads
  ALTER COLUMN processing_started_at TYPE TIMESTAMPTZ USING processing_started_at AT TIME ZONE 'UTC',
  ALTER COLUMN processing_completed_at TYPE TIMESTAMPTZ USING processing_completed_at AT TIME ZONE 'UTC',
  ALTER COLUMN created_at TYPE TIMESTAMPTZ USING created_at AT TIME ZONE 'UTC';

-- Step 6: Create helper functions for timezone operations
-- ============================================================================

-- Function to calculate sleep day based on user's timezone
CREATE OR REPLACE FUNCTION calculate_sleep_day(
  sleep_start TIMESTAMPTZ,
  user_timezone VARCHAR(100)
)
RETURNS DATE AS $$
BEGIN
  -- Convert UTC start time to user's local time, then extract date
  -- This ensures sleep from 11 PM → 7 AM is counted as the first day
  RETURN (sleep_start AT TIME ZONE user_timezone)::DATE;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

COMMENT ON FUNCTION calculate_sleep_day IS
  'Calculates which day a sleep session belongs to based on when it started in the user local timezone';

-- Function to parse Apple Health timezone offset
CREATE OR REPLACE FUNCTION parse_apple_timezone_offset(tz_string VARCHAR(20))
RETURNS INTEGER AS $$
DECLARE
  sign INTEGER;
  hours INTEGER;
  minutes INTEGER;
BEGIN
  -- Parse "-0500" format to minutes offset
  IF tz_string IS NULL OR tz_string = '' THEN
    RETURN 0;
  END IF;

  IF LEFT(tz_string, 1) = '-' THEN
    sign := -1;
  ELSE
    sign := 1;
  END IF;

  hours := SUBSTRING(tz_string FROM 2 FOR 2)::INTEGER;
  minutes := SUBSTRING(tz_string FROM 4 FOR 2)::INTEGER;

  RETURN sign * (hours * 60 + minutes);
END;
$$ LANGUAGE plpgsql IMMUTABLE;

COMMENT ON FUNCTION parse_apple_timezone_offset IS
  'Parses Apple Health timezone format (-0500) to minutes offset from UTC';

-- Function to update user's timezone offset (should be run daily)
CREATE OR REPLACE FUNCTION update_user_timezone_offsets()
RETURNS VOID AS $$
BEGIN
  UPDATE users
  SET timezone_offset = EXTRACT(EPOCH FROM (
    NOW() AT TIME ZONE timezone - NOW() AT TIME ZONE 'UTC'
  ))::INTEGER / 60;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION update_user_timezone_offsets IS
  'Updates all users timezone_offset based on their current timezone setting. Run daily via cron.';

-- Initialize timezone offsets for existing users
SELECT update_user_timezone_offsets();

-- Step 7: Create view for localized timestamps
-- ============================================================================

-- View to show heart rate in user's local time
CREATE OR REPLACE VIEW heart_rate_local AS
SELECT
  hr.id,
  hr.user_id,
  hr.source_id,
  hr.timestamp AS timestamp_utc,
  (hr.timestamp AT TIME ZONE u.timezone) AS timestamp_local,
  hr.value,
  hr.resting_hr,
  hr.original_timezone,
  hr.device_name,
  u.timezone AS user_timezone
FROM heart_rate hr
JOIN users u ON hr.user_id = u.id;

COMMENT ON VIEW heart_rate_local IS
  'Heart rate data with timestamps converted to each user local timezone for display';

-- Step 8: Update unique constraints to account for timezone normalization
-- ============================================================================

-- The existing unique constraints in migration 002 are still valid
-- because we're storing in UTC, duplicates will still have the same timestamp

-- However, we may want to add a partial index for recent data queries
CREATE INDEX idx_heart_rate_recent ON heart_rate (user_id, timestamp DESC)
  WHERE timestamp > NOW() - INTERVAL '30 days';

COMMENT ON INDEX idx_heart_rate_recent IS
  'Optimized index for querying recent heart rate data (last 30 days)';

CREATE INDEX idx_sleep_recent ON sleep_sessions (user_id, start_time DESC)
  WHERE start_time > NOW() - INTERVAL '90 days';

COMMENT ON INDEX idx_sleep_recent IS
  'Optimized index for querying recent sleep sessions (last 90 days)';

-- Step 9: Add validation constraints
-- ============================================================================

-- Validate timezone is a valid IANA timezone
-- (This will be enforced in application layer, but document it here)
COMMENT ON COLUMN users.timezone IS
  'Must be a valid IANA timezone identifier. Application validates against known list.';

-- Step 10: Create timezone conversion utility view
-- ============================================================================

CREATE OR REPLACE VIEW timezone_examples AS
SELECT
  'UTC' AS timezone_name,
  NOW() AS utc_time,
  NOW() AT TIME ZONE 'America/New_York' AS ny_time,
  NOW() AT TIME ZONE 'Europe/London' AS london_time,
  NOW() AT TIME ZONE 'Asia/Tokyo' AS tokyo_time;

COMMENT ON VIEW timezone_examples IS
  'Example view showing current time in different timezones for testing';

COMMIT;

-- ============================================================================
-- Post-Migration Notes:
-- ============================================================================
-- 1. All timestamps now stored in UTC (TIMESTAMPTZ)
-- 2. Original device timezones preserved in original_timezone column
-- 3. Users have timezone preference for display
-- 4. Sleep sessions have sleep_day for accurate daily grouping
-- 5. Helper functions available for timezone operations
-- 6. Views available for localized time display
--
-- Next Steps:
-- 1. Update application code to use TIMESTAMPTZ
-- 2. Implement timezone parsing in device parsers
-- 3. Update dashboard queries to use user's timezone
-- 4. Run update_user_timezone_offsets() daily via cron
-- ============================================================================
