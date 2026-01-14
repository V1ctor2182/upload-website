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
