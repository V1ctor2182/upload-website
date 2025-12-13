-- Verify Apple Health Data Import
-- Run with: psql -d wearable_data -f scripts/verify-apple-data.sql

\echo '=== Upload Record ==='
SELECT
  id,
  filename,
  status,
  records_processed,
  file_size / 1024 / 1024 AS file_size_mb,
  processing_started_at,
  processing_completed_at,
  EXTRACT(EPOCH FROM (processing_completed_at - processing_started_at)) AS processing_seconds,
  error_message
FROM raw_uploads
WHERE filename LIKE '%export%' OR filename LIKE '%apple%'
ORDER BY created_at DESC
LIMIT 1;

\echo ''
\echo '=== Data Source ==='
SELECT
  id,
  type,
  connection_method,
  connection_status,
  last_sync_at,
  created_at
FROM data_sources
WHERE type = 'apple'
ORDER BY created_at DESC
LIMIT 1;

\echo ''
\echo '=== Record Counts by Type ==='
SELECT
  'Steps' AS data_type,
  COUNT(*) AS total_records,
  MIN(date) AS earliest_date,
  MAX(date) AS latest_date,
  ROUND(AVG(count), 0) AS avg_daily_steps
FROM steps
WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')

UNION ALL

SELECT
  'Heart Rate' AS data_type,
  COUNT(*) AS total_records,
  MIN(timestamp::date)::text AS earliest_date,
  MAX(timestamp::date)::text AS latest_date,
  ROUND(AVG(value), 0)::text AS avg_value
FROM heart_rate
WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')

UNION ALL

SELECT
  'Sleep Sessions' AS data_type,
  COUNT(*) AS total_records,
  MIN(start_time::date)::text AS earliest_date,
  MAX(start_time::date)::text AS latest_date,
  ROUND(AVG(duration_minutes), 0)::text AS avg_duration
FROM sleep_sessions
WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')

UNION ALL

SELECT
  'Workouts' AS data_type,
  COUNT(*) AS total_records,
  MIN(start_time::date)::text AS earliest_date,
  MAX(start_time::date)::text AS latest_date,
  NULL AS avg_value
FROM workouts
WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple');

\echo ''
\echo '=== Recent Steps (Last 10 Days) ==='
SELECT
  date,
  count AS steps,
  source
FROM steps
WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
ORDER BY date DESC
LIMIT 10;

\echo ''
\echo '=== Recent Heart Rate (Sample) ==='
SELECT
  timestamp,
  value AS bpm,
  resting_hr,
  source
FROM heart_rate
WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
ORDER BY timestamp DESC
LIMIT 10;

\echo ''
\echo '=== Recent Sleep Sessions ==='
SELECT
  start_time::date AS date,
  ROUND(duration_minutes / 60.0, 1) AS hours_slept,
  deep_minutes,
  light_minutes,
  rem_minutes,
  awake_minutes,
  efficiency_percent,
  sleep_score
FROM sleep_sessions
WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
ORDER BY start_time DESC
LIMIT 5;

\echo ''
\echo '=== Workouts Summary ==='
SELECT
  workout_type,
  COUNT(*) AS count,
  ROUND(AVG(duration_minutes), 0) AS avg_duration_min,
  ROUND(AVG(calories), 0) AS avg_calories
FROM workouts
WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
GROUP BY workout_type
ORDER BY count DESC;
