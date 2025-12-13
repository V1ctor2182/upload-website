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
