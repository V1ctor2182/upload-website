# Database Documentation
## Wearable Data Collection Platform

**Database:** PostgreSQL 14+
**Version:** 8.0 (Includes all migrations through 010_terra_integration.sql)
**Last Updated:** January 22, 2026

---

## Table of Contents

1. [Overview](#overview)
2. [Architecture](#architecture)
3. [Core Tables](#core-tables)
4. [Aggregation Tables](#aggregation-tables)
5. [Admin System Tables](#admin-system-tables)
6. [System Configuration](#system-configuration)
7. [Terra Integration Tables](#terra-integration-tables)
8. [Advanced Features](#advanced-features)
9. [Indexes and Performance](#indexes-and-performance)
10. [Functions and Triggers](#functions-and-triggers)
11. [Views](#views)
12. [Migration History](#migration-history)

---

## Overview

This database stores multi-device health and wearable data in a unified, normalized structure optimized for time-series data analysis.

### Design Principles

1. **Device-agnostic storage** - Data from all sources uses the same schema
2. **Time-series optimization** - Partitioned tables and specialized indexes
3. **Audit trail** - Complete tracking of syncs, uploads, and admin actions
4. **Privacy-first** - OAuth tokens encrypted, PII minimized
5. **Scalable** - Designed for millions of data points per user
6. **Performance** - Pre-computed aggregations for dashboard queries

### Supported Devices

- **OAuth providers:** Fitbit, Oura, Whoop, Google Fit
- **Terra integration:** Garmin, Withings, Polar, Suunto, Samsung, Xiaomi, and 500+ more wearables
- **Manual upload:** Apple Health, Samsung Health, Xiaomi Health, Polar, Suunto, Health Connect

---

## Architecture

### Entity Relationship Diagram

```
┌─────────────┐         ┌──────────────┐         ┌─────────────────┐
│    users    │────1:N──│data_sources  │────1:N──│  heart_rate     │
│             │         │              │         │  (partitioned)  │
│ - id        │         │ - id         │         │                 │
│ - email     │         │ - user_id    │         │ - timestamp     │
│ - role      │         │ - type       │         │ - value         │
│ - timezone  │         │ - status     │         └─────────────────┘
└─────────────┘         │ - oauth_token│
       │                └──────────────┘
       │                       │1:N
       │    ┌──────────────────┼────────────────────────┐
       │    │                  │                        │
       │ ┌──▼─────────┐  ┌─────▼───────┐    ┌──────────▼───┐
       │ │    hrv     │  │sleep_sessions│   │     steps    │
       │ │(partitioned)│ │ - sleep_day  │   │ - date, hour │
       │ └────────────┘  └─────────────┘    └──────────────┘
       │
       │1:N                    Terra Integration
       │           ┌─────────────────────────────────────────┐
┌──────▼──────────┐│ ┌───────────────────┐ ┌───────────────┐│
│terra_user_mappings│ │terra_webhook_events│                ││
│ - terra_user_id │││ - payload_hash    │ │                ││
│ - terra_provider│││ - event_type      │ │                ││
└─────────────────┘│ └───────────────────┘ └───────────────┘│
                   └─────────────────────────────────────────┘

┌──────────────┐   ┌──────────────────┐   ┌─────────────────┐
│  workouts    │   │  raw_uploads     │   │  sync_runs      │
│              │   │  (audit trail)   │   │  (tracking)     │
└──────────────┘   └──────────────────┘   └─────────────────┘

        Aggregation Layer (Pre-computed for Performance)
┌─────────────────────┐  ┌──────────────────────┐
│ heart_rate_hourly   │  │  sleep_daily_summary │
│ heart_rate_daily    │  │  steps_daily_summary │
└─────────────────────┘  └──────────────────────┘
              │
              └─────────┬──────────────┐
                        │              │
           ┌────────────▼────────────────────────┐
           │  user_daily_health_summary          │
           │  (unified daily metrics)            │
           └─────────────────────────────────────┘
```

---

## Core Tables

### 1. users

User accounts with authentication and preferences.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique user identifier |
| email | VARCHAR(255) | UNIQUE, NOT NULL | User email address |
| password_hash | VARCHAR(255) | NOT NULL | Bcrypt hashed password |
| name | VARCHAR(255) | | User display name |
| email_verified | BOOLEAN | DEFAULT FALSE | Email verification status |
| role | user_role | | Admin role: 'admin' or 'viewer' (NULL for regular users) |
| timezone | VARCHAR(100) | DEFAULT 'America/New_York' | IANA timezone for display |
| timezone_offset | INTEGER | | Current offset from UTC in minutes (cached) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Account creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update time |

**Indexes:**
- `idx_users_email` on `(email)`
- `idx_users_role` on `(role)` WHERE role IS NOT NULL

**Notes:**
- Timezone is used for localizing all timestamp displays
- `timezone_offset` is cached and updated daily for performance

---

### 2. data_sources

Tracks connected devices and data sources per user.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique source identifier |
| user_id | UUID | FK → users(id) | Owner of this data source |
| type | VARCHAR(50) | NOT NULL | Device type (fitbit, oura, whoop, googlefit, apple, healthconnect, garmin, samsung, xiaomi, polar, suunto) |
| connection_method | VARCHAR(20) | NOT NULL | 'oauth', 'upload', or 'terra' |
| connection_status | VARCHAR(20) | DEFAULT 'pending' | 'connected', 'disconnected', 'pending', 'error' |
| last_sync_at | TIMESTAMPTZ | | Last successful data sync |
| oauth_access_token | TEXT | | Encrypted OAuth access token |
| oauth_refresh_token | TEXT | | Encrypted OAuth refresh token |
| oauth_token_expires_at | TIMESTAMPTZ | | Token expiration time |
| metadata | JSONB | | Device-specific metadata |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Source creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update time |

**Indexes:**
- `idx_data_sources_user` on `(user_id, type)`
- `idx_data_sources_status` on `(connection_status)`
- `idx_data_sources_unique` UNIQUE on `(user_id, type)` (one device per type per user)

---

### 3. heart_rate (Partitioned by Month)

Stores heart rate measurements. **Partitioned by timestamp** for optimal performance.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | DEFAULT gen_random_uuid() | Record identifier |
| user_id | UUID | FK → users(id), NOT NULL | Owner of this data |
| source_id | UUID | FK → data_sources(id), NOT NULL | Device that recorded this |
| timestamp | TIMESTAMPTZ | NOT NULL | Measurement time (UTC) |
| value | INTEGER | NOT NULL, CHECK (0-300) | Heart rate in BPM |
| resting_hr | BOOLEAN | DEFAULT FALSE | Is this a resting HR measurement |
| original_timezone | VARCHAR(20) | | Original timezone from device |
| device_name | VARCHAR(100) | | Device that recorded this |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Record creation time |

**Primary Key:** `(user_id, timestamp, id)` (includes partition key)

**Partitions:**
- Monthly partitions: `heart_rate_YYYY_MM` (e.g., `heart_rate_2025_12`)
- Default partition: `heart_rate_default` for out-of-range data
- Auto-created 6 months past, 12 months future

**Unique Constraint:**
- `(user_id, source_id, timestamp, resting_hr)` - prevents duplicate syncs

**Indexes per partition:**
- `idx_heart_rate_YYYY_MM_user_time` on `(user_id, timestamp DESC)`
- `idx_heart_rate_YYYY_MM_source_time` on `(source_id, timestamp DESC)`

---

### 4. hrv (Partitioned by Month)

Heart rate variability measurements. **Partitioned by timestamp**.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | DEFAULT gen_random_uuid() | Record identifier |
| user_id | UUID | FK → users(id), NOT NULL | Owner of this data |
| source_id | UUID | FK → data_sources(id), NOT NULL | Device that recorded this |
| timestamp | TIMESTAMPTZ | NOT NULL | Measurement time (UTC) |
| rmssd | DECIMAL(10,2) | | Root mean square of successive differences (ms) |
| sdnn | DECIMAL(10,2) | | Standard deviation of NN intervals (ms) |
| hrv_metric_type | VARCHAR(50) | | Device-specific HRV type |
| original_timezone | VARCHAR(20) | | Original timezone from device |
| device_name | VARCHAR(100) | | Device that recorded this |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Record creation time |

**Primary Key:** `(user_id, timestamp, id)`

**Partitions:** Monthly (`hrv_YYYY_MM`)

**Unique Constraint:** `(user_id, source_id, timestamp)`

---

### 5. sleep_sessions

Sleep periods with stage breakdown.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique session identifier |
| user_id | UUID | FK → users(id), NOT NULL | Owner of this data |
| source_id | UUID | FK → data_sources(id), NOT NULL | Device that recorded this |
| start_time | TIMESTAMPTZ | NOT NULL | Sleep start (UTC) |
| end_time | TIMESTAMPTZ | NOT NULL | Sleep end (UTC) |
| duration_minutes | INTEGER | NOT NULL, CHECK >= 0 | Total time in bed |
| deep_minutes | INTEGER | CHECK >= 0 | Deep sleep duration |
| light_minutes | INTEGER | CHECK >= 0 | Light sleep duration |
| rem_minutes | INTEGER | CHECK >= 0 | REM sleep duration |
| awake_minutes | INTEGER | CHECK >= 0 | Awake duration |
| efficiency_percent | DECIMAL(5,2) | CHECK 0-100 | Sleep efficiency |
| sleep_score | INTEGER | CHECK 0-100 | Device-specific sleep score |
| original_timezone | VARCHAR(20) | | Original timezone from device |
| device_name | VARCHAR(100) | | Device that recorded this |
| sleep_day | DATE | | The date this sleep belongs to (in user's timezone) |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Record creation time |

**Unique Constraint:** `(user_id, source_id, start_time)`

**Indexes:**
- `idx_sleep_user_time` on `(user_id, start_time DESC)`
- `idx_sleep_user_day` on `(user_id, sleep_day DESC)`
- `idx_sleep_recent` on `(user_id, start_time DESC)` WHERE start_time > NOW() - 90 days

**Notes:**
- `sleep_day` calculation: Sleep from 11 PM Jan 15 → 7 AM Jan 16 has `sleep_day = 2025-01-15`
- Function `calculate_sleep_day(sleep_start, user_timezone)` computes this automatically

---

### 6. steps

Step count data (hourly or daily granularity).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Record identifier |
| user_id | UUID | FK → users(id), NOT NULL | Owner of this data |
| source_id | UUID | FK → data_sources(id), NOT NULL | Device that recorded this |
| date | DATE | NOT NULL | Date of measurement |
| hour | INTEGER | CHECK 0-23 | Hour of day if hourly, NULL if daily |
| count | INTEGER | NOT NULL, CHECK >= 0 | Step count |
| original_timezone | VARCHAR(20) | | Original timezone from device |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Record creation time |

**Unique Constraint:** `(user_id, source_id, date, hour)`

**Index:** `idx_steps_user_date` on `(user_id, date DESC, hour)`

---

### 7. workouts

Exercise and activity sessions.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique workout identifier |
| user_id | UUID | FK → users(id), NOT NULL | Owner of this data |
| source_id | UUID | FK → data_sources(id), NOT NULL | Device that recorded this |
| start_time | TIMESTAMPTZ | NOT NULL | Workout start (UTC) |
| end_time | TIMESTAMPTZ | NOT NULL | Workout end (UTC) |
| duration_minutes | INTEGER | NOT NULL, CHECK >= 0 | Workout duration |
| type | VARCHAR(100) | NOT NULL | Activity type (running, cycling, etc.) |
| calories_burned | INTEGER | CHECK >= 0 | Estimated calories |
| distance_meters | DECIMAL(10,2) | CHECK >= 0 | Distance covered |
| avg_heart_rate | INTEGER | CHECK 0-300 | Average HR during workout |
| max_heart_rate | INTEGER | CHECK 0-300 | Max HR during workout |
| elevation_gain | DECIMAL(10,2) | | Elevation gain in meters |
| original_timezone | VARCHAR(20) | | Original timezone from device |
| device_name | VARCHAR(100) | | Device that recorded this |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Record creation time |

**Unique Constraint:** `(user_id, source_id, start_time)`

**Indexes:**
- `idx_workouts_user_time` on `(user_id, start_time DESC)`
- `idx_workouts_type` on `(user_id, type, start_time DESC)`

---

### 8. raw_uploads

Audit trail for manual file uploads.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique upload identifier |
| user_id | UUID | FK → users(id), NOT NULL | Uploader |
| source_id | UUID | FK → data_sources(id) | Associated device source |
| filename | VARCHAR(255) | NOT NULL | Original filename |
| file_path | TEXT | NOT NULL | Storage path |
| file_size | BIGINT | NOT NULL, CHECK > 0 | File size in bytes |
| file_type | VARCHAR(50) | NOT NULL | File extension/type |
| status | VARCHAR(20) | DEFAULT 'pending' | 'pending', 'processing', 'completed', 'failed' |
| records_processed | INTEGER | DEFAULT 0 | Number of records extracted |
| error_message | TEXT | | Error details if failed |
| processing_started_at | TIMESTAMPTZ | | Processing start time |
| processing_completed_at | TIMESTAMPTZ | | Processing completion time |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Upload time |

**Indexes:**
- `idx_raw_uploads_user` on `(user_id, created_at DESC)`
- `idx_raw_uploads_status` on `(status, created_at DESC)`

---

## Aggregation Tables

Pre-computed summaries for fast dashboard queries. **Expected performance improvement: 100-1000x** for dashboard queries.

### 9. heart_rate_hourly

Hourly heart rate statistics.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| user_id | UUID | FK → users(id) |
| source_id | UUID | FK → data_sources(id) |
| hour_start | TIMESTAMPTZ | Start of hour |
| count | INTEGER | Number of measurements |
| avg_value | DECIMAL(6,2) | Average heart rate |
| min_value | INTEGER | Minimum heart rate |
| max_value | INTEGER | Maximum heart rate |
| stddev_value | DECIMAL(6,2) | Standard deviation |
| median_value | INTEGER | Median heart rate |
| resting_hr_count | INTEGER | Count of resting HR measurements |
| avg_resting_hr | DECIMAL(6,2) | Average resting HR |
| min_resting_hr | INTEGER | Minimum resting HR |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Unique:** `(user_id, source_id, hour_start)`

---

### 10. heart_rate_daily

Daily heart rate statistics with activity zones.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| user_id | UUID | FK → users(id) |
| source_id | UUID | FK → data_sources(id) |
| date | DATE | Date of measurements |
| count | INTEGER | Number of measurements |
| avg_value | DECIMAL(6,2) | Average heart rate |
| min_value | INTEGER | Minimum heart rate |
| max_value | INTEGER | Maximum heart rate |
| stddev_value | DECIMAL(6,2) | Standard deviation |
| resting_hr | INTEGER | Resting heart rate for the day |
| resting_hr_time | TIMESTAMPTZ | When resting HR occurred |
| zone_resting_percent | DECIMAL(5,2) | % of time in resting zone |
| zone_fat_burn_percent | DECIMAL(5,2) | % of time in fat burn zone |
| zone_cardio_percent | DECIMAL(5,2) | % of time in cardio zone |
| zone_peak_percent | DECIMAL(5,2) | % of time in peak zone |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Unique:** `(user_id, source_id, date)`

---

### 11. sleep_daily_summary

Daily sleep summary combining all sessions and sources.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| user_id | UUID | FK → users(id) |
| sleep_day | DATE | Date this sleep belongs to |
| total_sleep_minutes | INTEGER | Total sleep across all sessions |
| total_deep_minutes | INTEGER | Total deep sleep |
| total_light_minutes | INTEGER | Total light sleep |
| total_rem_minutes | INTEGER | Total REM sleep |
| total_awake_minutes | INTEGER | Total awake time |
| primary_sleep_session_id | UUID | FK → sleep_sessions(id) |
| primary_sleep_start | TIMESTAMPTZ | Start of primary session |
| primary_sleep_end | TIMESTAMPTZ | End of primary session |
| nap_count | INTEGER | Number of naps |
| sleep_session_count | INTEGER | Total number of sessions |
| avg_efficiency_percent | DECIMAL(5,2) | Average efficiency |
| avg_sleep_score | INTEGER | Average sleep score |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Unique:** `(user_id, sleep_day)`

---

### 12. steps_daily_summary

Daily steps summary combining all sources.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| user_id | UUID | FK → users(id) |
| date | DATE | Date of measurement |
| total_steps | INTEGER | Total steps across all sources |
| source_breakdown | JSONB | Steps per source: `{"apple": 8432, "fitbit": 8450}` |
| hourly_distribution | JSONB | Hourly breakdown: `[{"hour": 8, "steps": 450}, ...]` |
| primary_source_id | UUID | FK → data_sources(id) |
| primary_source_steps | INTEGER | Steps from primary source |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Unique:** `(user_id, date)`

---

### 13. workouts_daily_summary

Daily workout summary.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| user_id | UUID | FK → users(id) |
| date | DATE | Date of workouts |
| workout_count | INTEGER | Number of workouts |
| total_duration_minutes | INTEGER | Total workout time |
| total_calories_burned | INTEGER | Total calories |
| total_distance_meters | DECIMAL(10,2) | Total distance |
| workout_types | JSONB | `[{"type": "running", "count": 2, "duration": 65}, ...]` |
| max_avg_heart_rate | INTEGER | Highest average HR |
| max_calories_workout_id | UUID | FK → workouts(id) |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Unique:** `(user_id, date)`

---

### 14. user_daily_health_summary

**Unified daily health summary** - All key metrics in one place for fast dashboard loading.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| user_id | UUID | FK → users(id) |
| date | DATE | Date of summary |
| total_sleep_minutes | INTEGER | Total sleep |
| sleep_efficiency_percent | DECIMAL(5,2) | Sleep efficiency |
| sleep_score | INTEGER | Sleep score |
| total_steps | INTEGER | Total steps |
| workout_count | INTEGER | Number of workouts |
| workout_duration_minutes | INTEGER | Total workout time |
| calories_burned | INTEGER | Total calories |
| resting_hr | INTEGER | Resting heart rate |
| avg_hr | INTEGER | Average heart rate |
| max_hr | INTEGER | Maximum heart rate |
| avg_hrv | DECIMAL(6,2) | Average HRV |
| has_sleep_data | BOOLEAN | Data completeness flag |
| has_heart_rate_data | BOOLEAN | Data completeness flag |
| has_steps_data | BOOLEAN | Data completeness flag |
| has_workout_data | BOOLEAN | Data completeness flag |
| has_hrv_data | BOOLEAN | Data completeness flag |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Unique:** `(user_id, date)`

**Performance:**
- Before aggregation: `SELECT AVG(value) FROM heart_rate WHERE user_id = $1 AND timestamp::DATE = $2` (scans 500K records)
- After aggregation: `SELECT avg_hr FROM user_daily_health_summary WHERE user_id = $1 AND date = $2` (scans 1 record)

---

## Admin System Tables

### 15. sync_runs

Tracks all sync operations with timing, status, and results.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| data_source_id | UUID | FK → data_sources(id) |
| user_id | UUID | FK → users(id) |
| provider | VARCHAR(50) | Provider name |
| trigger_type | VARCHAR(20) | 'scheduled', 'manual', 'oauth_callback' |
| triggered_by_admin_id | UUID | FK → users(id) if manually triggered |
| started_at | TIMESTAMPTZ | Sync start time |
| completed_at | TIMESTAMPTZ | Sync completion time |
| duration_ms | INTEGER | Duration in milliseconds |
| status | VARCHAR(20) | 'running', 'success', 'partial_success', 'failed' |
| records_attempted | INTEGER | Number of records attempted |
| records_succeeded | INTEGER | Number of records successfully synced |
| records_failed | INTEGER | Number of records failed |
| error_code | VARCHAR(50) | Error code if failed |
| error_message | TEXT | Error message |
| error_details | JSONB | Detailed error information |
| created_at | TIMESTAMPTZ | |

**Indexes:**
- `idx_sync_runs_data_source` on `(data_source_id, started_at DESC)`
- `idx_sync_runs_user` on `(user_id, started_at DESC)`
- `idx_sync_runs_status` on `(status, started_at DESC)`
- `idx_sync_runs_provider` on `(provider, started_at DESC)`
- `idx_sync_runs_started_at` on `(started_at DESC)`

---

### 16. sync_run_items

Granular tracking of each data type within a sync run.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| sync_run_id | UUID | FK → sync_runs(id) |
| data_type | VARCHAR(50) | 'heart_rate', 'sleep_sessions', etc. |
| started_at | TIMESTAMPTZ | Item start time |
| completed_at | TIMESTAMPTZ | Item completion time |
| duration_ms | INTEGER | Duration in milliseconds |
| status | VARCHAR(20) | 'running', 'success', 'failed', 'skipped' |
| records_fetched | INTEGER | Number of records fetched |
| records_inserted | INTEGER | Number of records inserted |
| records_updated | INTEGER | Number of records updated |
| records_skipped | INTEGER | Number of records skipped |
| error_message | TEXT | Error message |
| error_details | JSONB | Detailed error information |
| created_at | TIMESTAMPTZ | |

**Indexes:**
- `idx_sync_run_items_sync_run` on `(sync_run_id)`
- `idx_sync_run_items_data_type` on `(data_type, status)`

---

### 17. admin_audit_logs

Complete audit trail for all admin actions.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| admin_user_id | UUID | FK → users(id) |
| admin_email | VARCHAR(255) | Email (denormalized for history) |
| admin_role | user_role | Role at time of action |
| action | VARCHAR(50) | Action performed (e.g., 'trigger_sync', 'disable_source') |
| target_type | VARCHAR(50) | Type of target entity |
| target_id | UUID | ID of target entity |
| payload | JSONB | Additional context |
| ip_address | INET | IP address of admin |
| user_agent | TEXT | Browser/client user agent |
| created_at | TIMESTAMPTZ | Action timestamp |

**Indexes:**
- `idx_audit_logs_admin_user` on `(admin_user_id, created_at DESC)`
- `idx_audit_logs_action` on `(action, created_at DESC)`
- `idx_audit_logs_target` on `(target_type, target_id, created_at DESC)`
- `idx_audit_logs_created_at` on `(created_at DESC)`

---

### 18. error_groups

Aggregated error tracking for admin monitoring.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| error_code | VARCHAR(50) | Error code (e.g., 'AUTH_EXPIRED', 'RATE_LIMIT') |
| provider | VARCHAR(50) | Provider name (NULL for system-wide errors) |
| first_occurrence | TIMESTAMPTZ | First time this error occurred |
| last_occurrence | TIMESTAMPTZ | Most recent occurrence |
| occurrence_count | INTEGER | Total number of occurrences |
| affected_users_count | INTEGER | Number of affected users |
| affected_data_sources_count | INTEGER | Number of affected data sources |
| status | VARCHAR(20) | 'active', 'acknowledged', 'resolved' |
| acknowledged_by_admin_id | UUID | FK → users(id) |
| acknowledged_at | TIMESTAMPTZ | When acknowledged |
| sample_error_message | TEXT | Sample error message |
| sample_error_details | JSONB | Sample error details |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Indexes:**
- `idx_error_groups_status` on `(status, last_occurrence DESC)`
- `idx_error_groups_provider` on `(provider, status)`
- `idx_error_groups_code` on `(error_code, status)`

---

## System Configuration

### 19. system_settings

System-wide configuration settings.

| Column | Type | Description |
|--------|------|-------------|
| id | UUID | PRIMARY KEY |
| key | VARCHAR(100) | Setting key (unique) |
| value | JSONB | Setting value (flexible schema) |
| description | TEXT | Human-readable description |
| category | VARCHAR(50) | Category (e.g., 'sync', 'security', 'notifications') |
| updated_by_admin_id | UUID | FK → users(id) |
| updated_by_email | VARCHAR(255) | Email of admin who updated |
| created_at | TIMESTAMPTZ | |
| updated_at | TIMESTAMPTZ | |

**Unique:** `(key)`

**Default Settings:**
- `sync.frequency`: `{"interval_hours": 6, "cron": "0 */6 * * *"}`
- `sync.enabled`: `true`
- `sync.delay_between_sources_ms`: `1000`

---

## Terra Integration Tables

Terra API provides a unified integration for 500+ wearable devices. These tables support the webhook-based data flow.

### 20. terra_user_mappings

Links your internal user IDs to Terra's user IDs. When a user connects via Terra widget, Terra assigns its own user ID which must be mapped to your system.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique mapping identifier |
| user_id | UUID | FK → users(id), NOT NULL | Your internal user ID |
| terra_user_id | VARCHAR(255) | NOT NULL | Terra's assigned user ID |
| terra_provider | VARCHAR(100) | NOT NULL | Provider name from Terra (e.g., 'GARMIN', 'FITBIT', 'WITHINGS') |
| data_source_id | UUID | FK → data_sources(id) | Associated data source entry |
| created_at | TIMESTAMPTZ | DEFAULT NOW() | Mapping creation time |
| updated_at | TIMESTAMPTZ | DEFAULT NOW() | Last update time |

**Unique Constraint:** `(user_id, terra_provider)` - One mapping per provider per user

**Indexes:**
- `idx_terra_mappings_terra_user` on `(terra_user_id)` - For webhook lookups
- `idx_terra_mappings_user` on `(user_id)` - For user queries

**Notes:**
- When Terra sends a webhook, it includes `user.user_id` (Terra's ID). Use this table to find the corresponding internal user.
- The `reference_id` passed to Terra's widget session becomes queryable via this mapping.

---

### 21. terra_webhook_events

Tracks processed webhook events for idempotency. Terra may retry failed webhook deliveries, so this prevents duplicate processing.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique event identifier |
| event_id | VARCHAR(255) | | Terra's event reference (if provided) |
| event_type | VARCHAR(50) | NOT NULL | Event type (e.g., 'user_reauth', 'activity', 'sleep', 'body', 'deauth') |
| terra_user_id | VARCHAR(255) | | Terra's user ID for this event |
| payload_hash | VARCHAR(64) | UNIQUE | SHA256 hash of webhook payload for deduplication |
| processed_at | TIMESTAMPTZ | DEFAULT NOW() | When the event was processed |
| status | VARCHAR(20) | DEFAULT 'processed' | Processing status |

**Indexes:**
- `idx_terra_events_hash` on `(payload_hash)` - Fast lookup for deduplication
- `idx_terra_events_user` on `(terra_user_id, processed_at DESC)` - Event history per user

**Webhook Event Types:**
| Event | Description |
|-------|-------------|
| `user_reauth` | User connected or reconnected via Terra widget |
| `activity` | Activity/workout data pushed |
| `sleep` | Sleep session data pushed |
| `body` | Body metrics (heart rate, HRV, weight) pushed |
| `daily` | Daily summary data pushed |
| `deauth` | User disconnected their wearable |

---

## Advanced Features

### Timezone Normalization

All timestamps are stored in **UTC (TIMESTAMPTZ)** with timezone metadata preserved:

1. **Storage:** All `timestamp`, `start_time`, `end_time` columns use `TIMESTAMPTZ`
2. **Original timezone:** Preserved in `original_timezone` column (e.g., "-0500", "America/New_York")
3. **User timezone:** Each user has a `timezone` preference for display
4. **Sleep day calculation:** Sleep sessions have `sleep_day` based on when sleep started in user's local time

**Helper Functions:**
- `calculate_sleep_day(sleep_start, user_timezone)` - Calculates which day a sleep belongs to
- `parse_apple_timezone_offset(tz_string)` - Parses Apple Health timezone format
- `update_user_timezone_offsets()` - Updates cached timezone offsets (run daily)

---

### Table Partitioning

**heart_rate** and **hrv** tables are partitioned by month for optimal performance:

- **Partition naming:** `heart_rate_YYYY_MM` (e.g., `heart_rate_2025_12`)
- **Partition range:** 6 months past + current + 12 months future (19 partitions initially)
- **Default partition:** `heart_rate_default` for out-of-range data
- **Auto-creation:** Function `create_heart_rate_partition(partition_date)` creates new partitions

**Performance benefits:**
- Queries scanning 1 month of data: **10-50x faster**
- Only relevant partitions are scanned
- Smaller indexes per partition

**Maintenance:**
- Run `create_next_month_partitions()` on 1st of each month
- Run `drop_old_partitions(12)` monthly to enforce retention policy

---

### Data Deduplication

Unique constraints prevent duplicate data during syncs:

| Table | Unique Constraint |
|-------|-------------------|
| heart_rate | `(user_id, source_id, timestamp, resting_hr)` |
| hrv | `(user_id, source_id, timestamp)` |
| sleep_sessions | `(user_id, source_id, start_time)` |
| workouts | `(user_id, source_id, start_time)` |
| steps | `(user_id, source_id, date, hour)` |
| data_sources | `(user_id, type)` |

---

## Indexes and Performance

### Index Strategy

1. **User-first queries:** All indexes start with `user_id` (highest cardinality)
2. **Temporal ordering:** Descending timestamp indexes for recent-first queries
3. **Partial indexes:** For common filtered queries (e.g., recent data)
4. **Composite indexes:** For multi-column WHERE clauses

### Partial Indexes

```sql
-- Recent heart rate (last 30 days)
CREATE INDEX idx_heart_rate_recent ON heart_rate (user_id, timestamp DESC)
WHERE timestamp > NOW() - INTERVAL '30 days';

-- Recent sleep sessions (last 90 days)
CREATE INDEX idx_sleep_recent ON sleep_sessions (user_id, start_time DESC)
WHERE start_time > NOW() - INTERVAL '90 days';
```

### Query Optimization Tips

1. **Always filter by user_id first**
2. **Use date ranges to limit scans**
3. **Query aggregation tables for dashboard views**
4. **Use partition pruning with explicit date filters**

---

## Functions and Triggers

### Aggregation Functions

| Function | Purpose | Usage |
|----------|---------|-------|
| `aggregate_heart_rate_hourly(user_id, hour)` | Aggregate HR for one hour | Run hourly via cron |
| `aggregate_heart_rate_daily(user_id, date)` | Aggregate HR for one day | Run daily via cron |
| `aggregate_user_daily_summary(user_id, date)` | Unified daily summary | Run daily via cron |
| `backfill_aggregations(user_id, days)` | Backfill for N days | Run after data import |

### Partition Management Functions

| Function | Purpose | Schedule |
|----------|---------|----------|
| `create_heart_rate_partition(date)` | Create HR partition | As needed |
| `create_hrv_partition(date)` | Create HRV partition | As needed |
| `create_next_month_partitions()` | Create future partitions | Monthly (1st) |
| `drop_old_partitions(months)` | Drop old partitions | Monthly |

### Timezone Functions

| Function | Purpose | Schedule |
|----------|---------|----------|
| `calculate_sleep_day(start, tz)` | Calculate sleep day | N/A (immutable) |
| `parse_apple_timezone_offset(tz)` | Parse Apple timezone | N/A (immutable) |
| `update_user_timezone_offsets()` | Update cached offsets | Daily |

### Utility Functions

| Function | Purpose |
|----------|---------|
| `drop_partition_backups()` | Drop migration backup tables (run 7 days after partitioning migration) |

### Triggers

| Trigger | Table | Function |
|---------|-------|----------|
| `update_users_updated_at` | users | `update_updated_at_column()` |
| `update_data_sources_updated_at` | data_sources | `update_updated_at_column()` |
| `error_groups_updated_at` | error_groups | `update_updated_at_column()` |
| `system_settings_updated_at` | system_settings | `update_updated_at_column()` |

---

## Views

### Admin Dashboard Views

| View | Purpose |
|------|---------|
| `admin_overview_stats` | Pre-computed statistics for admin dashboard (total users, connected sources, sync stats, active errors) |
| `admin_stale_data_sources` | Connected OAuth sources with no sync in 7+ days |
| `admin_provider_sync_stats` | Sync performance metrics by provider (last 7 days) |

### User Data Views

| View | Purpose |
|------|---------|
| `heart_rate_local` | Heart rate data with timestamps in user's local timezone |
| `timezone_examples` | Example current times in different timezones (for testing) |

### Partition Information

| View | Purpose |
|------|---------|
| `partition_info` | Shows size and row estimates for all partitions |

---

## Migration History

| Migration | Date | Description |
|-----------|------|-------------|
| 001_init_schema.sql | 2025-12-10 | Initial schema: users, data_sources, health tables |
| 002_add_unique_constraints.sql | 2025-12-12 | Deduplication: unique constraints on all data tables |
| 003_timezone_normalization.sql | 2025-12-12 | Timezone support: TIMESTAMPTZ, timezone metadata, helper functions |
| 004_table_partitioning.sql | 2025-12-12 | Partitioning: heart_rate and hrv partitioned by month |
| 005_aggregation_tables.sql | 2025-12-12 | Performance: pre-computed aggregation tables, 100-1000x speedup |
| 006_admin_system.sql | 2025-12-12 | Admin: roles, sync tracking, audit logs, error monitoring |
| 007_system_settings.sql | 2025-12-12 | Configuration: system-wide settings table |
| 010_terra_integration.sql | 2026-01-21 | Terra API: connection_method constraint, terra_user_mappings, terra_webhook_events |

---

## Cron Jobs

Recommended scheduled tasks:

| Schedule | Task | Function |
|----------|------|----------|
| **Hourly** | Aggregate last hour's HR data | `aggregate_heart_rate_hourly()` |
| **Daily (midnight)** | Aggregate yesterday's summaries | `aggregate_user_daily_summary()` |
| **Daily** | Update timezone offsets | `update_user_timezone_offsets()` |
| **Monthly (1st)** | Create future partitions | `create_next_month_partitions()` |
| **Monthly** | Drop old partitions | `drop_old_partitions(12)` |
| **Weekly** | Backfill last 7 days | `backfill_aggregations(user_id, 7)` |

---

## Security

### Encryption

- **OAuth tokens:** Must be encrypted using AES-256 (PostgreSQL `pgcrypto` extension)
- **Password hashes:** Bcrypt with salt

### Access Control

- **Row-level security:** All queries include `user_id` filter
- **Admin roles:** Separate `admin` and `viewer` roles for administrative access
- **Audit trail:** All admin actions logged in `admin_audit_logs`

### PII Protection

- **Minimal PII:** Only `email` and `name` are personally identifiable
- **GDPR compliance:** User deletion cascades to all health data

---

## Performance Benchmarks

| Query Type | Before Optimization | After Optimization | Improvement |
|------------|--------------------|--------------------|-------------|
| Dashboard daily view | 500K row scan | 1 row scan | 500,000x |
| 30-day heart rate | Full table scan | 1 partition scan | 10-50x |
| Recent sleep data | 90-day scan | Partial index scan | 20-100x |

---

## Data Retention

| Data Type | Retention Period |
|-----------|------------------|
| User accounts | Until deletion requested (GDPR) |
| Health metrics | Indefinite (with consent) |
| Partitions (HR, HRV) | 12 months (configurable via `drop_old_partitions`) |
| Raw uploads | 90 days |
| Sync logs | 90 days |
| Admin audit logs | 1 year |

---

## Sample Queries

### Get last 7 days of heart rate (localized)
```sql
SELECT
  timestamp AT TIME ZONE u.timezone AS local_time,
  value,
  resting_hr
FROM heart_rate hr
JOIN users u ON hr.user_id = u.id
WHERE hr.user_id = $1
  AND hr.timestamp >= NOW() - INTERVAL '7 days'
ORDER BY hr.timestamp DESC;
```

### Get daily average steps (last 30 days)
```sql
SELECT date, total_steps
FROM steps_daily_summary
WHERE user_id = $1
  AND date >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY date DESC;
```

### Get unified daily health summary
```sql
SELECT
  date,
  total_sleep_minutes,
  total_steps,
  resting_hr,
  avg_hr,
  workout_count
FROM user_daily_health_summary
WHERE user_id = $1
  AND date >= CURRENT_DATE - INTERVAL '30 days'
ORDER BY date DESC;
```

### Admin: Get sync success rate by provider
```sql
SELECT * FROM admin_provider_sync_stats;
```

### Admin: Find stale data sources
```sql
SELECT * FROM admin_stale_data_sources
ORDER BY days_since_sync DESC;
```

---

## Database Setup

### Initial Setup
```bash
# Create database
createdb wearable_data

# Run migrations in order
psql -d wearable_data -f backend/migrations/001_init_schema.sql
psql -d wearable_data -f backend/migrations/002_add_unique_constraints.sql
psql -d wearable_data -f backend/migrations/003_timezone_normalization.sql
psql -d wearable_data -f backend/migrations/004_table_partitioning.sql
psql -d wearable_data -f backend/migrations/005_aggregation_tables.sql
psql -d wearable_data -f backend/migrations/006_admin_system.sql
psql -d wearable_data -f backend/migrations/007_system_settings.sql
psql -d wearable_data -f backend/migrations/010_terra_integration.sql
```

### Post-Migration
```sql
-- Verify partitions created
SELECT COUNT(*) FROM pg_tables WHERE tablename LIKE 'heart_rate_%';

-- Check partition sizes
SELECT * FROM partition_info;

-- After 7 days, drop migration backups
SELECT drop_partition_backups();
```

---

## Extensions Required

```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

---

## Document Metadata

- **Author:** Auto-generated from migration files
- **Database Version:** PostgreSQL 14+
- **Schema Version:** 8.0
- **Last Updated:** January 22, 2026
- **Migration Files:** `backend/migrations/*.sql`
