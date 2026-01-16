-- Initial Database Schema
-- Wearable Data Collection Platform
-- Created: 2025-12-10

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Table: users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    email_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);

-- Table: data_sources
CREATE TABLE data_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('fitbit', 'oura', 'whoop', 'googlefit', 'apple', 'healthconnect', 'garmin', 'samsung', 'xiaomi', 'polar', 'suunto')),
    connection_method VARCHAR(20) NOT NULL CHECK (connection_method IN ('oauth', 'upload')),
    connection_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (connection_status IN ('connected', 'disconnected', 'pending', 'error')),
    last_sync_at TIMESTAMP,
    oauth_access_token TEXT,
    oauth_refresh_token TEXT,
    oauth_token_expires_at TIMESTAMP,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_data_sources_user ON data_sources(user_id, type);
CREATE INDEX idx_data_sources_status ON data_sources(connection_status);

-- Table: heart_rate
CREATE TABLE heart_rate (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    timestamp TIMESTAMP NOT NULL,
    value INTEGER NOT NULL CHECK (value > 0 AND value < 300),
    resting_hr BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_heart_rate_user_time ON heart_rate(user_id, timestamp DESC);
CREATE INDEX idx_heart_rate_source ON heart_rate(source_id, timestamp DESC);

-- Table: hrv
CREATE TABLE hrv (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    timestamp TIMESTAMP NOT NULL,
    rmssd DECIMAL(10,2),
    sdnn DECIMAL(10,2),
    hrv_metric_type VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_hrv_user_time ON hrv(user_id, timestamp DESC);

-- Table: sleep_sessions
CREATE TABLE sleep_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 0),
    deep_minutes INTEGER CHECK (deep_minutes >= 0),
    light_minutes INTEGER CHECK (light_minutes >= 0),
    rem_minutes INTEGER CHECK (rem_minutes >= 0),
    awake_minutes INTEGER CHECK (awake_minutes >= 0),
    efficiency_percent DECIMAL(5,2) CHECK (efficiency_percent >= 0 AND efficiency_percent <= 100),
    sleep_score INTEGER CHECK (sleep_score >= 0 AND sleep_score <= 100),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_sleep_user_time ON sleep_sessions(user_id, start_time DESC);

-- Table: steps
CREATE TABLE steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    hour INTEGER CHECK (hour >= 0 AND hour <= 23),
    count INTEGER NOT NULL CHECK (count >= 0),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_steps_user_date ON steps(user_id, date DESC, hour);

-- Table: workouts
CREATE TABLE workouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 0),
    type VARCHAR(100) NOT NULL,
    calories_burned INTEGER CHECK (calories_burned >= 0),
    distance_meters DECIMAL(10,2) CHECK (distance_meters >= 0),
    avg_heart_rate INTEGER CHECK (avg_heart_rate > 0 AND avg_heart_rate < 300),
    max_heart_rate INTEGER CHECK (max_heart_rate > 0 AND max_heart_rate < 300),
    elevation_gain DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_workouts_user_time ON workouts(user_id, start_time DESC);
CREATE INDEX idx_workouts_type ON workouts(user_id, type, start_time DESC);

-- Table: raw_uploads
CREATE TABLE raw_uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID REFERENCES data_sources(id) ON DELETE SET NULL,
    filename VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    file_size BIGINT NOT NULL CHECK (file_size > 0),
    file_type VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    records_processed INTEGER DEFAULT 0,
    error_message TEXT,
    processing_started_at TIMESTAMP,
    processing_completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_raw_uploads_user ON raw_uploads(user_id, created_at DESC);
CREATE INDEX idx_raw_uploads_status ON raw_uploads(status, created_at DESC);

-- Update trigger for updated_at columns
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_data_sources_updated_at BEFORE UPDATE ON data_sources
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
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
-- Migration 004: Table Partitioning for High-Volume Time-Series Data
-- Partitions heart_rate and hrv tables by month for better query performance
-- Created: 2025-12-12
-- Implements: Milestone 5 - D5.4 High-Volume Data Optimization

-- ============================================================================
-- CRITICAL: This migration requires significant downtime (15-30 minutes)
-- Backs up existing data, recreates tables as partitioned, restores data
-- Recommended: Run during maintenance window with low traffic
-- ============================================================================

BEGIN;

-- ============================================================================
-- Step 1: Backup existing heart_rate data
-- ============================================================================

-- Create temporary backup table
CREATE TABLE heart_rate_backup AS
SELECT * FROM heart_rate;

-- Note record count for verification
DO $$
DECLARE
  record_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO record_count FROM heart_rate_backup;
  RAISE NOTICE 'Backed up % heart_rate records', record_count;
END $$;

-- ============================================================================
-- Step 2: Drop existing heart_rate table and recreate as partitioned
-- ============================================================================

-- Drop existing table (constraints will be dropped too)
DROP TABLE heart_rate CASCADE;

-- Recreate as partitioned table
CREATE TABLE heart_rate (
    id UUID DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    source_id UUID NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    value INTEGER NOT NULL CHECK (value > 0 AND value < 300),
    resting_hr BOOLEAN DEFAULT FALSE,
    original_timezone VARCHAR(20),
    device_name VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),

    PRIMARY KEY (user_id, timestamp, id)  -- Note: must include partition key
) PARTITION BY RANGE (timestamp);

-- Add foreign keys (deferred for performance during import)
ALTER TABLE heart_rate
  ADD CONSTRAINT fk_heart_rate_user
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE heart_rate
  ADD CONSTRAINT fk_heart_rate_source
  FOREIGN KEY (source_id) REFERENCES data_sources(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;

-- ============================================================================
-- Step 3: Create monthly partitions
-- ============================================================================

-- Function to create a partition for a specific month
CREATE OR REPLACE FUNCTION create_heart_rate_partition(partition_date DATE)
RETURNS VOID AS $$
DECLARE
  partition_name TEXT;
  start_date TEXT;
  end_date TEXT;
BEGIN
  partition_name := 'heart_rate_' || TO_CHAR(partition_date, 'YYYY_MM');
  start_date := TO_CHAR(partition_date, 'YYYY-MM-01');
  end_date := TO_CHAR(partition_date + INTERVAL '1 month', 'YYYY-MM-01');

  EXECUTE FORMAT('
    CREATE TABLE IF NOT EXISTS %I PARTITION OF heart_rate
    FOR VALUES FROM (%L) TO (%L)
  ', partition_name, start_date, end_date);

  -- Create indexes on partition
  EXECUTE FORMAT('
    CREATE INDEX IF NOT EXISTS %I ON %I (user_id, timestamp DESC)
  ', 'idx_' || partition_name || '_user_time', partition_name);

  EXECUTE FORMAT('
    CREATE INDEX IF NOT EXISTS %I ON %I (source_id, timestamp DESC)
  ', 'idx_' || partition_name || '_source_time', partition_name);

  RAISE NOTICE 'Created partition: %', partition_name;
END;
$$ LANGUAGE plpgsql;

-- Create partitions for past 6 months and future 12 months
DO $$
DECLARE
  i INTEGER;
  partition_date DATE;
BEGIN
  -- Past 6 months
  FOR i IN 6 DOWNTO 0 LOOP
    partition_date := DATE_TRUNC('month', CURRENT_DATE) - (i || ' months')::INTERVAL;
    PERFORM create_heart_rate_partition(partition_date);
  END LOOP;

  -- Future 12 months
  FOR i IN 1..12 LOOP
    partition_date := DATE_TRUNC('month', CURRENT_DATE) + (i || ' months')::INTERVAL;
    PERFORM create_heart_rate_partition(partition_date);
  END LOOP;

  RAISE NOTICE 'Created 19 heart_rate partitions (6 past + current + 12 future months)';
END $$;

-- Create default partition for data outside range
CREATE TABLE heart_rate_default PARTITION OF heart_rate DEFAULT;

RAISE NOTICE 'Created default partition for out-of-range data';

-- ============================================================================
-- Step 4: Restore data from backup
-- ============================================================================

-- Disable constraints temporarily for faster insert
SET session_replication_role = replica;

-- Insert data back
INSERT INTO heart_rate
SELECT * FROM heart_rate_backup;

-- Re-enable constraints
SET session_replication_role = DEFAULT;

-- Verify counts match
DO $$
DECLARE
  backup_count INTEGER;
  restored_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO backup_count FROM heart_rate_backup;
  SELECT COUNT(*) INTO restored_count FROM heart_rate;

  IF backup_count != restored_count THEN
    RAISE EXCEPTION 'Data mismatch: backup has % records, restored has %',
      backup_count, restored_count;
  END IF;

  RAISE NOTICE 'Successfully restored % records', restored_count;
END $$;

-- ============================================================================
-- Step 5: Recreate unique constraint for deduplication
-- ============================================================================

-- Add unique constraint (this will create a unique index automatically)
ALTER TABLE heart_rate
  ADD CONSTRAINT unique_heart_rate
  UNIQUE (user_id, source_id, timestamp, resting_hr);

-- ============================================================================
-- Step 6: Do the same for HRV table
-- ============================================================================

-- Backup HRV data
CREATE TABLE hrv_backup AS SELECT * FROM hrv;

DO $$
DECLARE
  record_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO record_count FROM hrv_backup;
  RAISE NOTICE 'Backed up % HRV records', record_count;
END $$;

-- Recreate HRV as partitioned
DROP TABLE hrv CASCADE;

CREATE TABLE hrv (
    id UUID DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    source_id UUID NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    rmssd DECIMAL(10,2),
    sdnn DECIMAL(10,2),
    hrv_metric_type VARCHAR(50),
    original_timezone VARCHAR(20),
    device_name VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),

    PRIMARY KEY (user_id, timestamp, id)
) PARTITION BY RANGE (timestamp);

ALTER TABLE hrv
  ADD CONSTRAINT fk_hrv_user
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE hrv
  ADD CONSTRAINT fk_hrv_source
  FOREIGN KEY (source_id) REFERENCES data_sources(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;

-- Function to create HRV partition
CREATE OR REPLACE FUNCTION create_hrv_partition(partition_date DATE)
RETURNS VOID AS $$
DECLARE
  partition_name TEXT;
  start_date TEXT;
  end_date TEXT;
BEGIN
  partition_name := 'hrv_' || TO_CHAR(partition_date, 'YYYY_MM');
  start_date := TO_CHAR(partition_date, 'YYYY-MM-01');
  end_date := TO_CHAR(partition_date + INTERVAL '1 month', 'YYYY-MM-01');

  EXECUTE FORMAT('
    CREATE TABLE IF NOT EXISTS %I PARTITION OF hrv
    FOR VALUES FROM (%L) TO (%L)
  ', partition_name, start_date, end_date);

  EXECUTE FORMAT('
    CREATE INDEX IF NOT EXISTS %I ON %I (user_id, timestamp DESC)
  ', 'idx_' || partition_name || '_user_time', partition_name);

  RAISE NOTICE 'Created HRV partition: %', partition_name;
END;
$$ LANGUAGE plpgsql;

-- Create HRV partitions
DO $$
DECLARE
  i INTEGER;
  partition_date DATE;
BEGIN
  FOR i IN 6 DOWNTO 0 LOOP
    partition_date := DATE_TRUNC('month', CURRENT_DATE) - (i || ' months')::INTERVAL;
    PERFORM create_hrv_partition(partition_date);
  END LOOP;

  FOR i IN 1..12 LOOP
    partition_date := DATE_TRUNC('month', CURRENT_DATE) + (i || ' months')::INTERVAL;
    PERFORM create_hrv_partition(partition_date);
  END LOOP;
END $$;

CREATE TABLE hrv_default PARTITION OF hrv DEFAULT;

-- Restore HRV data
SET session_replication_role = replica;
INSERT INTO hrv SELECT * FROM hrv_backup;
SET session_replication_role = DEFAULT;

-- Verify HRV restore
DO $$
DECLARE
  backup_count INTEGER;
  restored_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO backup_count FROM hrv_backup;
  SELECT COUNT(*) INTO restored_count FROM hrv;

  IF backup_count != restored_count THEN
    RAISE EXCEPTION 'HRV data mismatch: backup has % records, restored has %',
      backup_count, restored_count;
  END IF;

  RAISE NOTICE 'Successfully restored % HRV records', restored_count;
END $$;

-- Add HRV unique constraint
ALTER TABLE hrv
  ADD CONSTRAINT unique_hrv
  UNIQUE (user_id, source_id, timestamp);

-- ============================================================================
-- Step 7: Create partition maintenance functions
-- ============================================================================

-- Function to automatically create next month's partition
CREATE OR REPLACE FUNCTION create_next_month_partitions()
RETURNS VOID AS $$
DECLARE
  next_month DATE;
BEGIN
  -- Create partitions for 2 months ahead
  FOR i IN 1..2 LOOP
    next_month := DATE_TRUNC('month', CURRENT_DATE) + (i || ' months')::INTERVAL;

    PERFORM create_heart_rate_partition(next_month);
    PERFORM create_hrv_partition(next_month);
  END LOOP;

  RAISE NOTICE 'Created partitions for next 2 months';
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION create_next_month_partitions IS
  'Creates partitions for upcoming months. Run monthly via cron on the 1st.';

-- Function to drop old partitions (data retention policy)
CREATE OR REPLACE FUNCTION drop_old_partitions(months_to_keep INTEGER DEFAULT 12)
RETURNS VOID AS $$
DECLARE
  partition_record RECORD;
  cutoff_date DATE;
  partition_date DATE;
BEGIN
  cutoff_date := DATE_TRUNC('month', CURRENT_DATE) - (months_to_keep || ' months')::INTERVAL;

  -- Drop old heart_rate partitions
  FOR partition_record IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename LIKE 'heart_rate_____\_\_'  -- Pattern: heart_rate_YYYY_MM
      AND tablename != 'heart_rate_default'
  LOOP
    -- Extract date from partition name (e.g., heart_rate_2024_01 → 2024-01-01)
    partition_date := TO_DATE(SUBSTRING(partition_record.tablename FROM 12), 'YYYY_MM');

    IF partition_date < cutoff_date THEN
      EXECUTE FORMAT('DROP TABLE IF EXISTS %I CASCADE', partition_record.tablename);
      RAISE NOTICE 'Dropped old partition: %', partition_record.tablename;
    END IF;
  END LOOP;

  -- Drop old HRV partitions
  FOR partition_record IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename LIKE 'hrv_____\_\_'
      AND tablename != 'hrv_default'
  LOOP
    partition_date := TO_DATE(SUBSTRING(partition_record.tablename FROM 5), 'YYYY_MM');

    IF partition_date < cutoff_date THEN
      EXECUTE FORMAT('DROP TABLE IF EXISTS %I CASCADE', partition_record.tablename);
      RAISE NOTICE 'Dropped old HRV partition: %', partition_record.tablename;
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION drop_old_partitions IS
  'Drops partitions older than specified months (default 12). Run monthly via cron.';

-- ============================================================================
-- Step 8: Create partition information view
-- ============================================================================

CREATE OR REPLACE VIEW partition_info AS
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size,
  (SELECT COUNT(*) FROM pg_class c
   WHERE c.relname = t.tablename) AS row_estimate
FROM pg_tables t
WHERE schemaname = 'public'
  AND (tablename LIKE 'heart_rate_%' OR tablename LIKE 'hrv_%')
ORDER BY tablename;

COMMENT ON VIEW partition_info IS
  'Shows size and row estimates for all partitions';

-- ============================================================================
-- Step 9: Drop backup tables (keep for 7 days for safety)
-- ============================================================================

-- Create a reminder function to drop backups after 7 days
CREATE OR REPLACE FUNCTION drop_partition_backups()
RETURNS VOID AS $$
BEGIN
  DROP TABLE IF EXISTS heart_rate_backup;
  DROP TABLE IF EXISTS hrv_backup;
  RAISE NOTICE 'Dropped partition migration backup tables';
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION drop_partition_backups IS
  'Drops backup tables created during partitioning migration. Run 7 days after migration.';

-- Don't drop immediately - keep backups for safety
RAISE NOTICE 'IMPORTANT: Backup tables heart_rate_backup and hrv_backup still exist.';
RAISE NOTICE 'Run drop_partition_backups() after 7 days to remove them.';

COMMIT;

-- ============================================================================
-- Post-Migration Verification
-- ============================================================================

-- Verify partitions were created
SELECT COUNT(*) AS heart_rate_partitions
FROM pg_tables
WHERE tablename LIKE 'heart_rate_%';

SELECT COUNT(*) AS hrv_partitions
FROM pg_tables
WHERE tablename LIKE 'hrv_%';

-- Show partition sizes
SELECT * FROM partition_info;

-- ============================================================================
-- Post-Migration Notes:
-- ============================================================================
-- 1. heart_rate and hrv tables now partitioned by month
-- 2. 19 partitions created initially (6 past + current + 12 future)
-- 3. Queries will automatically use correct partition
-- 4. Indexes created per partition for optimal performance
-- 5. Backup tables preserved for 7 days (drop manually after verification)
--
-- Cron Jobs to Set Up:
-- 1. Run create_next_month_partitions() on the 1st of each month
-- 2. Run drop_old_partitions(12) monthly to enforce retention policy
-- 3. Monitor partition sizes with: SELECT * FROM partition_info;
--
-- Expected Performance Improvement:
-- - Queries scanning 1 month of data: 10-50x faster
-- - Queries with time range: Only scan relevant partitions
-- - Insert performance: Slightly improved (smaller indexes)
-- ============================================================================
-- Migration 005: Aggregation Tables for Dashboard Performance
-- Creates pre-computed summary tables for fast dashboard queries
-- Created: 2025-12-12
-- Implements: Milestone 5 - D5.4 High-Volume Data Optimization (Aggregation)

-- ============================================================================
-- These aggregation tables store pre-computed summaries
-- Instead of scanning 500K raw heart rate records, query 24 hourly aggregates
-- Expected query performance improvement: 100-1000x faster
-- ============================================================================

BEGIN;

-- ============================================================================
-- PART 1: Heart Rate Aggregation Tables
-- ============================================================================

-- Hourly heart rate aggregates
CREATE TABLE heart_rate_hourly (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    hour_start TIMESTAMPTZ NOT NULL,

    -- Aggregated metrics
    count INTEGER NOT NULL CHECK (count > 0),
    avg_value DECIMAL(6,2) NOT NULL,
    min_value INTEGER NOT NULL,
    max_value INTEGER NOT NULL,
    stddev_value DECIMAL(6,2),
    median_value INTEGER,

    -- Resting HR specific
    resting_hr_count INTEGER DEFAULT 0,
    avg_resting_hr DECIMAL(6,2),
    min_resting_hr INTEGER,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, source_id, hour_start)
);

CREATE INDEX idx_hr_hourly_user_time ON heart_rate_hourly(user_id, hour_start DESC);
CREATE INDEX idx_hr_hourly_source ON heart_rate_hourly(source_id, hour_start DESC);

COMMENT ON TABLE heart_rate_hourly IS
  'Pre-computed hourly heart rate statistics for fast dashboard queries';

-- Daily heart rate aggregates
CREATE TABLE heart_rate_daily (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    date DATE NOT NULL,

    -- Aggregated metrics
    count INTEGER NOT NULL CHECK (count > 0),
    avg_value DECIMAL(6,2) NOT NULL,
    min_value INTEGER NOT NULL,
    max_value INTEGER NOT NULL,
    stddev_value DECIMAL(6,2),

    -- Resting HR (calculated from lowest readings)
    resting_hr INTEGER,
    resting_hr_time TIMESTAMPTZ,

    -- Activity zones (percentage of time in each zone)
    zone_resting_percent DECIMAL(5,2), -- < 60 bpm (example, varies by user)
    zone_fat_burn_percent DECIMAL(5,2), -- 60-70% max HR
    zone_cardio_percent DECIMAL(5,2), -- 70-85% max HR
    zone_peak_percent DECIMAL(5,2), -- 85%+ max HR

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, source_id, date)
);

CREATE INDEX idx_hr_daily_user_date ON heart_rate_daily(user_id, date DESC);
CREATE INDEX idx_hr_daily_source ON heart_rate_daily(source_id, date DESC);

COMMENT ON TABLE heart_rate_daily IS
  'Pre-computed daily heart rate statistics with activity zones';

-- ============================================================================
-- PART 2: Sleep Aggregation Tables
-- ============================================================================

-- Daily sleep summary (already have sleep_sessions, but this adds aggregation across sources)
CREATE TABLE sleep_daily_summary (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    sleep_day DATE NOT NULL,

    -- Combined from all sources for this day
    total_sleep_minutes INTEGER,
    total_deep_minutes INTEGER,
    total_light_minutes INTEGER,
    total_rem_minutes INTEGER,
    total_awake_minutes INTEGER,

    -- Best sleep session of the day
    primary_sleep_session_id UUID REFERENCES sleep_sessions(id) ON DELETE SET NULL,
    primary_sleep_start TIMESTAMPTZ,
    primary_sleep_end TIMESTAMPTZ,

    -- Counts
    nap_count INTEGER DEFAULT 0,
    sleep_session_count INTEGER NOT NULL,

    -- Aggregate scores
    avg_efficiency_percent DECIMAL(5,2),
    avg_sleep_score INTEGER,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, sleep_day)
);

CREATE INDEX idx_sleep_summary_user_day ON sleep_daily_summary(user_id, sleep_day DESC);

COMMENT ON TABLE sleep_daily_summary IS
  'Daily sleep summary combining all sleep sessions and sources for a given day';

-- ============================================================================
-- PART 3: Steps Aggregation Tables
-- ============================================================================

-- Daily steps summary (combining all sources)
CREATE TABLE steps_daily_summary (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,

    -- Combined from all sources
    total_steps INTEGER NOT NULL CHECK (total_steps >= 0),

    -- Per-source breakdown (if user has multiple devices)
    source_breakdown JSONB, -- { "apple": 8432, "fitbit": 8450 }

    -- Hourly distribution
    hourly_distribution JSONB, -- [{ "hour": 8, "steps": 450 }, ...]

    -- Most active source (in case of conflicts)
    primary_source_id UUID REFERENCES data_sources(id) ON DELETE SET NULL,
    primary_source_steps INTEGER,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, date)
);

CREATE INDEX idx_steps_summary_user_date ON steps_daily_summary(user_id, date DESC);

COMMENT ON TABLE steps_daily_summary IS
  'Daily steps summary combining all sources with conflict resolution';

-- ============================================================================
-- PART 4: Workout Aggregation Tables
-- ============================================================================

-- Daily workout summary
CREATE TABLE workouts_daily_summary (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,

    -- Counts
    workout_count INTEGER NOT NULL,

    -- Totals
    total_duration_minutes INTEGER NOT NULL,
    total_calories_burned INTEGER,
    total_distance_meters DECIMAL(10,2),

    -- Breakdown by type
    workout_types JSONB, -- [{ "type": "running", "count": 2, "duration": 65 }, ...]

    -- Most intense workout
    max_avg_heart_rate INTEGER,
    max_calories_workout_id UUID REFERENCES workouts(id) ON DELETE SET NULL,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, date)
);

CREATE INDEX idx_workouts_summary_user_date ON workouts_daily_summary(user_id, date DESC);

COMMENT ON TABLE workouts_daily_summary IS
  'Daily workout summary with totals and breakdowns by activity type';

-- ============================================================================
-- PART 5: User Daily Health Summary (Unified View)
-- ============================================================================

-- Combined daily health summary (all metrics in one place)
CREATE TABLE user_daily_health_summary (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,

    -- Sleep
    total_sleep_minutes INTEGER,
    sleep_efficiency_percent DECIMAL(5,2),
    sleep_score INTEGER,

    -- Activity
    total_steps INTEGER,
    workout_count INTEGER,
    workout_duration_minutes INTEGER,
    calories_burned INTEGER,

    -- Heart Rate
    resting_hr INTEGER,
    avg_hr INTEGER,
    max_hr INTEGER,

    -- HRV
    avg_hrv DECIMAL(6,2),

    -- Data completeness flags
    has_sleep_data BOOLEAN DEFAULT FALSE,
    has_heart_rate_data BOOLEAN DEFAULT FALSE,
    has_steps_data BOOLEAN DEFAULT FALSE,
    has_workout_data BOOLEAN DEFAULT FALSE,
    has_hrv_data BOOLEAN DEFAULT FALSE,

    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, date)
);

CREATE INDEX idx_user_health_summary_user_date ON user_daily_health_summary(user_id, date DESC);

COMMENT ON TABLE user_daily_health_summary IS
  'Unified daily health summary with all key metrics for fast dashboard loading';

-- ============================================================================
-- PART 6: Aggregation Functions
-- ============================================================================

-- Function to aggregate heart rate data for a specific hour
CREATE OR REPLACE FUNCTION aggregate_heart_rate_hourly(
  target_user_id UUID,
  target_hour TIMESTAMPTZ
)
RETURNS VOID AS $$
DECLARE
  hour_end TIMESTAMPTZ;
BEGIN
  hour_end := target_hour + INTERVAL '1 hour';

  -- Upsert hourly aggregate
  INSERT INTO heart_rate_hourly (
    user_id, source_id, hour_start,
    count, avg_value, min_value, max_value, stddev_value,
    resting_hr_count, avg_resting_hr, min_resting_hr
  )
  SELECT
    user_id,
    source_id,
    target_hour AS hour_start,
    COUNT(*) AS count,
    AVG(value) AS avg_value,
    MIN(value) AS min_value,
    MAX(value) AS max_value,
    STDDEV(value) AS stddev_value,
    COUNT(*) FILTER (WHERE resting_hr = TRUE) AS resting_hr_count,
    AVG(value) FILTER (WHERE resting_hr = TRUE) AS avg_resting_hr,
    MIN(value) FILTER (WHERE resting_hr = TRUE) AS min_resting_hr
  FROM heart_rate
  WHERE user_id = target_user_id
    AND timestamp >= target_hour
    AND timestamp < hour_end
  GROUP BY user_id, source_id
  ON CONFLICT (user_id, source_id, hour_start)
  DO UPDATE SET
    count = EXCLUDED.count,
    avg_value = EXCLUDED.avg_value,
    min_value = EXCLUDED.min_value,
    max_value = EXCLUDED.max_value,
    stddev_value = EXCLUDED.stddev_value,
    resting_hr_count = EXCLUDED.resting_hr_count,
    avg_resting_hr = EXCLUDED.avg_resting_hr,
    min_resting_hr = EXCLUDED.min_resting_hr,
    updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- Function to aggregate heart rate data for a specific day
CREATE OR REPLACE FUNCTION aggregate_heart_rate_daily(
  target_user_id UUID,
  target_date DATE
)
RETURNS VOID AS $$
DECLARE
  day_start TIMESTAMPTZ;
  day_end TIMESTAMPTZ;
BEGIN
  day_start := target_date::TIMESTAMPTZ;
  day_end := day_start + INTERVAL '1 day';

  INSERT INTO heart_rate_daily (
    user_id, source_id, date,
    count, avg_value, min_value, max_value, stddev_value,
    resting_hr, resting_hr_time
  )
  SELECT
    user_id,
    source_id,
    target_date,
    COUNT(*) AS count,
    AVG(value) AS avg_value,
    MIN(value) AS min_value,
    MAX(value) AS max_value,
    STDDEV(value) AS stddev_value,
    MIN(value) FILTER (WHERE resting_hr = TRUE) AS resting_hr,
    (ARRAY_AGG(timestamp ORDER BY value ASC) FILTER (WHERE resting_hr = TRUE))[1] AS resting_hr_time
  FROM heart_rate
  WHERE user_id = target_user_id
    AND timestamp >= day_start
    AND timestamp < day_end
  GROUP BY user_id, source_id
  ON CONFLICT (user_id, source_id, date)
  DO UPDATE SET
    count = EXCLUDED.count,
    avg_value = EXCLUDED.avg_value,
    min_value = EXCLUDED.min_value,
    max_value = EXCLUDED.max_value,
    stddev_value = EXCLUDED.stddev_value,
    resting_hr = EXCLUDED.resting_hr,
    resting_hr_time = EXCLUDED.resting_hr_time,
    updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- Function to aggregate all metrics for a user-day
CREATE OR REPLACE FUNCTION aggregate_user_daily_summary(
  target_user_id UUID,
  target_date DATE
)
RETURNS VOID AS $$
BEGIN
  INSERT INTO user_daily_health_summary (
    user_id, date,
    total_sleep_minutes, sleep_efficiency_percent, sleep_score,
    total_steps, workout_count, workout_duration_minutes, calories_burned,
    resting_hr, avg_hr, max_hr, avg_hrv,
    has_sleep_data, has_heart_rate_data, has_steps_data, has_workout_data, has_hrv_data
  )
  SELECT
    target_user_id,
    target_date,
    -- Sleep
    (SELECT SUM(duration_minutes) FROM sleep_sessions
     WHERE user_id = target_user_id AND sleep_day = target_date),
    (SELECT AVG(efficiency_percent) FROM sleep_sessions
     WHERE user_id = target_user_id AND sleep_day = target_date),
    (SELECT AVG(sleep_score) FROM sleep_sessions
     WHERE user_id = target_user_id AND sleep_day = target_date),
    -- Steps
    (SELECT SUM(total_steps) FROM steps_daily_summary
     WHERE user_id = target_user_id AND date = target_date),
    -- Workouts
    (SELECT COUNT(*) FROM workouts
     WHERE user_id = target_user_id AND start_time::DATE = target_date),
    (SELECT SUM(duration_minutes) FROM workouts
     WHERE user_id = target_user_id AND start_time::DATE = target_date),
    (SELECT SUM(calories_burned) FROM workouts
     WHERE user_id = target_user_id AND start_time::DATE = target_date),
    -- Heart Rate
    (SELECT MIN(resting_hr) FROM heart_rate_daily
     WHERE user_id = target_user_id AND date = target_date),
    (SELECT AVG(avg_value) FROM heart_rate_daily
     WHERE user_id = target_user_id AND date = target_date),
    (SELECT MAX(max_value) FROM heart_rate_daily
     WHERE user_id = target_user_id AND date = target_date),
    -- HRV
    (SELECT AVG(rmssd) FROM hrv
     WHERE user_id = target_user_id AND timestamp::DATE = target_date),
    -- Flags
    EXISTS(SELECT 1 FROM sleep_sessions WHERE user_id = target_user_id AND sleep_day = target_date),
    EXISTS(SELECT 1 FROM heart_rate WHERE user_id = target_user_id AND timestamp::DATE = target_date),
    EXISTS(SELECT 1 FROM steps WHERE user_id = target_user_id AND date = target_date),
    EXISTS(SELECT 1 FROM workouts WHERE user_id = target_user_id AND start_time::DATE = target_date),
    EXISTS(SELECT 1 FROM hrv WHERE user_id = target_user_id AND timestamp::DATE = target_date)
  ON CONFLICT (user_id, date)
  DO UPDATE SET
    total_sleep_minutes = EXCLUDED.total_sleep_minutes,
    sleep_efficiency_percent = EXCLUDED.sleep_efficiency_percent,
    sleep_score = EXCLUDED.sleep_score,
    total_steps = EXCLUDED.total_steps,
    workout_count = EXCLUDED.workout_count,
    workout_duration_minutes = EXCLUDED.workout_duration_minutes,
    calories_burned = EXCLUDED.calories_burned,
    resting_hr = EXCLUDED.resting_hr,
    avg_hr = EXCLUDED.avg_hr,
    max_hr = EXCLUDED.max_hr,
    avg_hrv = EXCLUDED.avg_hrv,
    has_sleep_data = EXCLUDED.has_sleep_data,
    has_heart_rate_data = EXCLUDED.has_heart_rate_data,
    has_steps_data = EXCLUDED.has_steps_data,
    has_workout_data = EXCLUDED.has_workout_data,
    has_hrv_data = EXCLUDED.has_hrv_data,
    updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION aggregate_user_daily_summary IS
  'Aggregates all health metrics for a specific user and date into unified summary table';

-- Function to aggregate all data for last N days (for backfill)
CREATE OR REPLACE FUNCTION backfill_aggregations(
  target_user_id UUID,
  days_back INTEGER DEFAULT 30
)
RETURNS VOID AS $$
DECLARE
  current_date DATE;
BEGIN
  FOR i IN 0..days_back LOOP
    current_date := CURRENT_DATE - i;

    -- Aggregate HR hourly (24 hours per day)
    FOR h IN 0..23 LOOP
      PERFORM aggregate_heart_rate_hourly(
        target_user_id,
        (current_date + (h || ' hours')::INTERVAL)::TIMESTAMPTZ
      );
    END LOOP;

    -- Aggregate HR daily
    PERFORM aggregate_heart_rate_daily(target_user_id, current_date);

    -- Aggregate daily summary
    PERFORM aggregate_user_daily_summary(target_user_id, current_date);
  END LOOP;

  RAISE NOTICE 'Backfilled aggregations for % days', days_back;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION backfill_aggregations IS
  'Backfills aggregation tables for a user for the last N days. Run after initial data import.';

-- ============================================================================
-- PART 7: Trigger to auto-aggregate on data insert
-- ============================================================================

-- Trigger function to aggregate when new HR data inserted
CREATE OR REPLACE FUNCTION trigger_heart_rate_aggregate()
RETURNS TRIGGER AS $$
BEGIN
  -- Aggregate the hour this reading belongs to
  PERFORM aggregate_heart_rate_hourly(
    NEW.user_id,
    DATE_TRUNC('hour', NEW.timestamp)
  );

  -- Aggregate the day (less frequent, but keep it up to date)
  PERFORM aggregate_heart_rate_daily(
    NEW.user_id,
    NEW.timestamp::DATE
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger (but only for small batches, not bulk imports)
-- CREATE TRIGGER after_heart_rate_insert
-- AFTER INSERT ON heart_rate
-- FOR EACH ROW
-- EXECUTE FUNCTION trigger_heart_rate_aggregate();

-- Note: Trigger commented out because it will slow down bulk imports
-- Instead, run aggregation functions manually or via scheduled job

COMMIT;

-- ============================================================================
-- Post-Migration Notes:
-- ============================================================================
-- 1. Aggregation tables created for fast dashboard queries
-- 2. Query performance: 100-1000x faster for dashboard
-- 3. Functions provided for manual and scheduled aggregation
-- 4. Triggers available but commented out (use scheduled jobs instead)
--
-- Next Steps:
-- 1. Run backfill_aggregations(user_id, 30) for existing users
-- 2. Set up cron job to run aggregations every hour:
--    - aggregate_heart_rate_hourly() for last hour
--    - aggregate_user_daily_summary() for current day
-- 3. Update dashboard queries to use aggregation tables
--
-- Cron Schedule (recommended):
-- - Every hour: Aggregate last hour's HR data
-- - Every day at midnight: Aggregate yesterday's daily summaries
-- - Weekly: Backfill last 7 days (for late data imports)
--
-- Example Dashboard Query (before vs after):
--
-- Before (slow - scans 500K records):
--   SELECT AVG(value) FROM heart_rate
--   WHERE user_id = $1 AND timestamp::DATE = $2;
--
-- After (fast - scans 1 record):
--   SELECT avg_hr FROM user_daily_health_summary
--   WHERE user_id = $1 AND date = $2;
-- ============================================================================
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
-- Migration: Add OAuth Login Support
-- Description: Add columns to support Google and Apple OAuth authentication
-- Date: 2025-12-15

-- Add OAuth columns to users table
ALTER TABLE users
ADD COLUMN IF NOT EXISTS oauth_provider VARCHAR(50),     -- 'google', 'apple', or NULL for email/password users
ADD COLUMN IF NOT EXISTS oauth_id VARCHAR(255),          -- Provider's unique user ID
ADD COLUMN IF NOT EXISTS oauth_email VARCHAR(255),       -- Email from OAuth provider
ADD COLUMN IF NOT EXISTS picture_url TEXT;               -- Profile picture URL from OAuth provider

-- Make password_hash nullable for OAuth-only users
ALTER TABLE users
ALTER COLUMN password_hash DROP NOT NULL;

-- Create index for OAuth lookups
CREATE INDEX IF NOT EXISTS idx_users_oauth ON users(oauth_provider, oauth_id);

-- Create index for picture URLs (for future profile features)
CREATE INDEX IF NOT EXISTS idx_users_picture ON users(picture_url) WHERE picture_url IS NOT NULL;

-- Add constraint to ensure OAuth users have oauth_id
ALTER TABLE users
ADD CONSTRAINT chk_oauth_id CHECK (
  (oauth_provider IS NULL AND oauth_id IS NULL) OR
  (oauth_provider IS NOT NULL AND oauth_id IS NOT NULL)
);

-- Add comment explaining the OAuth fields
COMMENT ON COLUMN users.oauth_provider IS 'OAuth provider name (google, apple) or NULL for email/password accounts';
COMMENT ON COLUMN users.oauth_id IS 'Unique user ID from OAuth provider';
COMMENT ON COLUMN users.oauth_email IS 'Original email address from OAuth provider (may differ from primary email)';
COMMENT ON COLUMN users.picture_url IS 'Profile picture URL from OAuth provider or user upload';
-- Migration 008: File Deduplication and Record Tracking
-- Adds file hash for duplicate detection, inserted/skipped tracking, and cross-device duplicate marking

-- ============================================
-- 1. File-level deduplication
-- ============================================

-- Add file hash column to raw_uploads
ALTER TABLE raw_uploads ADD COLUMN IF NOT EXISTS file_hash VARCHAR(64);

-- Index for fast duplicate lookup (per user)
CREATE INDEX IF NOT EXISTS idx_raw_uploads_hash ON raw_uploads(user_id, file_hash);

-- ============================================
-- 2. Record-level tracking (inserted vs skipped)
-- ============================================

-- Add columns to track inserted vs skipped records
ALTER TABLE raw_uploads ADD COLUMN IF NOT EXISTS records_inserted INTEGER DEFAULT 0;
ALTER TABLE raw_uploads ADD COLUMN IF NOT EXISTS records_skipped INTEGER DEFAULT 0;

-- ============================================
-- 3. Cross-device duplicate detection
-- ============================================

-- Add duplicate tracking to workouts
ALTER TABLE workouts ADD COLUMN IF NOT EXISTS duplicate_of UUID REFERENCES workouts(id) ON DELETE SET NULL;
ALTER TABLE workouts ADD COLUMN IF NOT EXISTS is_primary BOOLEAN DEFAULT true;

-- Add duplicate tracking to sleep_sessions
ALTER TABLE sleep_sessions ADD COLUMN IF NOT EXISTS duplicate_of UUID REFERENCES sleep_sessions(id) ON DELETE SET NULL;
ALTER TABLE sleep_sessions ADD COLUMN IF NOT EXISTS is_primary BOOLEAN DEFAULT true;

-- Index for finding primary records efficiently
CREATE INDEX IF NOT EXISTS idx_workouts_primary ON workouts(user_id, is_primary) WHERE is_primary = true;
CREATE INDEX IF NOT EXISTS idx_sleep_primary ON sleep_sessions(user_id, is_primary) WHERE is_primary = true;

-- Index for cross-device matching (by timestamp)
CREATE INDEX IF NOT EXISTS idx_workouts_cross_device ON workouts(user_id, start_time, type);
CREATE INDEX IF NOT EXISTS idx_sleep_cross_device ON sleep_sessions(user_id, start_time);

-- ============================================
-- 4. Views for potential duplicates (for admin/debugging)
-- ============================================

-- View to find potential workout duplicates across devices
CREATE OR REPLACE VIEW potential_workout_duplicates AS
SELECT
  w1.user_id,
  w1.id as workout_id_1,
  w2.id as workout_id_2,
  ds1.type as device_1,
  ds2.type as device_2,
  w1.start_time,
  w1.type as activity_type,
  w1.duration_minutes as duration_1,
  w2.duration_minutes as duration_2,
  ABS(COALESCE(w1.duration_minutes, 0) - COALESCE(w2.duration_minutes, 0)) as duration_diff,
  w1.is_primary as w1_is_primary,
  w2.is_primary as w2_is_primary
FROM workouts w1
JOIN workouts w2 ON
  w1.user_id = w2.user_id
  AND w1.start_time = w2.start_time
  AND w1.type = w2.type
  AND w1.source_id != w2.source_id
  AND ABS(COALESCE(w1.duration_minutes, 0) - COALESCE(w2.duration_minutes, 0)) <= 2
JOIN data_sources ds1 ON w1.source_id = ds1.id
JOIN data_sources ds2 ON w2.source_id = ds2.id
WHERE w1.id < w2.id;

-- View to find potential sleep duplicates across devices
CREATE OR REPLACE VIEW potential_sleep_duplicates AS
SELECT
  s1.user_id,
  s1.id as sleep_id_1,
  s2.id as sleep_id_2,
  ds1.type as device_1,
  ds2.type as device_2,
  DATE(s1.start_time) as sleep_date,
  s1.start_time as start_time_1,
  s2.start_time as start_time_2,
  EXTRACT(EPOCH FROM (s1.start_time - s2.start_time)) / 60 as start_diff_minutes,
  s1.duration_minutes as duration_1,
  s2.duration_minutes as duration_2,
  s1.is_primary as s1_is_primary,
  s2.is_primary as s2_is_primary
FROM sleep_sessions s1
JOIN sleep_sessions s2 ON
  s1.user_id = s2.user_id
  AND DATE(s1.start_time) = DATE(s2.start_time)
  AND s1.source_id != s2.source_id
  AND ABS(EXTRACT(EPOCH FROM (s1.start_time - s2.start_time)) / 60) <= 30
  AND ABS(COALESCE(s1.duration_minutes, 0) - COALESCE(s2.duration_minutes, 0)) <= 60
JOIN data_sources ds1 ON s1.source_id = ds1.id
JOIN data_sources ds2 ON s2.source_id = ds2.id
WHERE s1.id < s2.id;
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
