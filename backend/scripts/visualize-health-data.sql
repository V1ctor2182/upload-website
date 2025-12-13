-- Interactive Health Data Visualization
-- Run with: psql -d wearable_data -f scripts/visualize-health-data.sql

\echo '╔════════════════════════════════════════════════════════════════╗'
\echo '║           Apple Health Data Summary                            ║'
\echo '╚════════════════════════════════════════════════════════════════╝'
\echo ''

-- Overall Statistics
\echo '📊 TOTAL RECORDS BY TYPE'
\echo '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'
SELECT
  'Steps' AS metric,
  COUNT(*) AS records,
  TO_CHAR(COUNT(*), 'FM999,999,999') AS formatted_count
FROM steps WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
UNION ALL
SELECT
  'Heart Rate',
  COUNT(*),
  TO_CHAR(COUNT(*), 'FM999,999,999')
FROM heart_rate WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
UNION ALL
SELECT
  'HRV',
  COUNT(*),
  TO_CHAR(COUNT(*), 'FM999,999,999')
FROM hrv WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
UNION ALL
SELECT
  'Sleep Sessions',
  COUNT(*),
  TO_CHAR(COUNT(*), 'FM999,999,999')
FROM sleep_sessions WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
UNION ALL
SELECT
  'Workouts',
  COUNT(*),
  TO_CHAR(COUNT(*), 'FM999,999,999')
FROM workouts WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
ORDER BY records DESC;

\echo ''
\echo '📅 DATE RANGE'
\echo '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'
WITH date_ranges AS (
  SELECT MIN(date) AS earliest, MAX(date) AS latest FROM steps
  WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
)
SELECT
  earliest,
  latest,
  (latest - earliest) AS days_of_data,
  ROUND((latest - earliest) / 365.0, 1) AS years_of_data
FROM date_ranges;

\echo ''
\echo '🚶 STEPS SUMMARY (Last 30 Days)'
\echo '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'
WITH recent_steps AS (
  SELECT date, count FROM steps
  WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
    AND date >= CURRENT_DATE - INTERVAL '30 days'
  ORDER BY date DESC
)
SELECT
  TO_CHAR(MIN(count), 'FM999,999') AS min_steps,
  TO_CHAR(MAX(count), 'FM999,999') AS max_steps,
  TO_CHAR(ROUND(AVG(count)), 'FM999,999') AS avg_steps,
  TO_CHAR(SUM(count), 'FM999,999,999') AS total_steps
FROM recent_steps;

\echo ''
\echo '📈 DAILY STEPS TREND (Last 14 Days)'
\echo '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'
WITH daily_steps AS (
  SELECT
    date,
    count,
    ROUND(count / 1000.0, 1) AS k_steps
  FROM steps
  WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
    AND date >= CURRENT_DATE - INTERVAL '14 days'
  ORDER BY date DESC
)
SELECT
  TO_CHAR(date, 'Mon DD') AS day,
  TO_CHAR(count, 'FM999,999') AS steps,
  REPEAT('█', LEAST(ROUND(k_steps)::int, 50)) AS bar
FROM daily_steps;

\echo ''
\echo '❤️  HEART RATE SUMMARY (All Time)'
\echo '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'
WITH hr_stats AS (
  SELECT value, resting_hr FROM heart_rate
  WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
)
SELECT
  MIN(value) AS min_bpm,
  MAX(value) AS max_bpm,
  ROUND(AVG(value), 1) AS avg_bpm,
  ROUND(AVG(value) FILTER (WHERE resting_hr = true), 1) AS avg_resting_bpm,
  COUNT(*) FILTER (WHERE resting_hr = true) AS resting_hr_readings
FROM hr_stats;

\echo ''
\echo '💤 SLEEP SUMMARY (Last 30 Days)'
\echo '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'
WITH recent_sleep AS (
  SELECT
    start_time::date AS date,
    duration_minutes,
    deep_minutes,
    light_minutes,
    rem_minutes,
    awake_minutes,
    efficiency_percent
  FROM sleep_sessions
  WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
    AND start_time >= CURRENT_TIMESTAMP - INTERVAL '30 days'
)
SELECT
  COUNT(*) AS nights,
  ROUND(AVG(duration_minutes) / 60.0, 1) AS avg_hours_in_bed,
  ROUND(AVG(deep_minutes), 0) AS avg_deep_min,
  ROUND(AVG(light_minutes), 0) AS avg_light_min,
  ROUND(AVG(rem_minutes), 0) AS avg_rem_min,
  ROUND(AVG(awake_minutes), 0) AS avg_awake_min,
  ROUND(AVG(efficiency_percent), 1) AS avg_efficiency
FROM recent_sleep;

\echo ''
\echo '😴 SLEEP TREND (Last 7 Nights)'
\echo '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'
WITH recent_nights AS (
  SELECT
    start_time::date AS date,
    ROUND(duration_minutes / 60.0, 1) AS hours,
    deep_minutes,
    light_minutes,
    rem_minutes
  FROM sleep_sessions
  WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
    AND start_time >= CURRENT_TIMESTAMP - INTERVAL '7 days'
  ORDER BY start_time DESC
)
SELECT
  TO_CHAR(date, 'Mon DD') AS night,
  hours || 'h' AS sleep,
  deep_minutes || 'm' AS deep,
  light_minutes || 'm' AS light,
  rem_minutes || 'm' AS rem,
  REPEAT('█', LEAST(ROUND(hours)::int, 12)) AS bar
FROM recent_nights;

\echo ''
\echo '🏃 WORKOUT SUMMARY'
\echo '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'
WITH workout_stats AS (
  SELECT
    workout_type,
    COUNT(*) AS count,
    ROUND(AVG(duration_minutes), 0) AS avg_duration,
    ROUND(SUM(duration_minutes) / 60.0, 1) AS total_hours,
    ROUND(AVG(calories), 0) AS avg_calories
  FROM workouts
  WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
  GROUP BY workout_type
)
SELECT
  workout_type,
  count,
  avg_duration || ' min' AS avg_duration,
  total_hours || ' hrs' AS total_time,
  avg_calories || ' cal' AS avg_cal
FROM workout_stats
ORDER BY count DESC
LIMIT 10;

\echo ''
\echo '📊 HRV SUMMARY (Last 30 Days)'
\echo '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━'
WITH recent_hrv AS (
  SELECT timestamp::date AS date, sdnn_ms FROM hrv
  WHERE source_id IN (SELECT id FROM data_sources WHERE type = 'apple')
    AND timestamp >= CURRENT_TIMESTAMP - INTERVAL '30 days'
    AND sdnn_ms IS NOT NULL
)
SELECT
  COUNT(*) AS readings,
  ROUND(MIN(sdnn_ms), 1) AS min_hrv,
  ROUND(MAX(sdnn_ms), 1) AS max_hrv,
  ROUND(AVG(sdnn_ms), 1) AS avg_hrv
FROM recent_hrv;

\echo ''
\echo '╔════════════════════════════════════════════════════════════════╗'
\echo '║                  Export Complete                               ║'
\echo '╚════════════════════════════════════════════════════════════════╝'
\echo ''
\echo 'For more detailed queries, try:'
\echo '  - Check specific date: SELECT * FROM steps WHERE date = ''2025-12-11'';'
\echo '  - Weekly average: SELECT DATE_TRUNC(''week'', date), AVG(count) FROM steps GROUP BY 1;'
\echo '  - Best workout day: SELECT start_time::date, COUNT(*) FROM workouts GROUP BY 1 ORDER BY 2 DESC;'
\echo ''
