# Database Schema Design
## Wearable Data Collection Platform

**Version:** 1.0
**Last Updated:** December 10, 2025
**Database:** PostgreSQL 14+

---

## Overview

This document defines the complete database schema for storing multi-device health data in a unified, normalized structure.

## Design Principles

1. **Device-agnostic storage** - Data from all sources uses the same schema
2. **Time-series optimization** - Indexed for temporal queries
3. **Audit trail** - Raw uploads preserved for debugging
4. **Privacy-first** - OAuth tokens encrypted, PII minimized
5. **Scalable** - Designed for millions of data points per user

---

## Entity Relationship Diagram

```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│    users    │────1:N──│data_sources  │────1:N──│ heart_rate  │
│             │         │              │         │             │
│ - id        │         │ - id         │         │ - id        │
│ - email     │         │ - user_id    │         │ - user_id   │
│ - name      │         │ - type       │         │ - source_id │
│ - ...       │         │ - status     │         │ - timestamp │
└─────────────┘         │ - oauth_token│         │ - value     │
                        └──────────────┘         └─────────────┘
                                │
                                │1:N
                                ├──────┬──────────┬─────────────┬────────────┐
                                │      │          │             │            │
                        ┌───────▼┐  ┌─▼─────┐  ┌─▼──────────┐ ┌▼─────────┐ │
                        │  hrv   │  │ sleep │  │   steps    │ │ workouts │ │
                        │        │  │sessions│  │            │ │          │ │
                        └────────┘  └────────┘  └────────────┘ └──────────┘ │
                                                                             │
                        ┌────────────────────────────────────────────────────▼─┐
                        │                 raw_uploads                           │
                        │ - stores original files for audit/reprocessing        │
                        └────────────────────────────────────────────────────────┘
```

---

## Table Definitions

### 1. users

Stores user account information.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique user identifier |
| email | VARCHAR(255) | UNIQUE, NOT NULL | User email address |
| password_hash | VARCHAR(255) | NOT NULL | Bcrypt hashed password |
| name | VARCHAR(255) | | User display name |
| email_verified | BOOLEAN | DEFAULT FALSE | Email verification status |
| created_at | TIMESTAMP | DEFAULT NOW() | Account creation time |
| updated_at | TIMESTAMP | DEFAULT NOW() | Last update time |

**Indexes:**
- `idx_users_email` on `(email)`

**SQL:**
```sql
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
```

---

### 2. data_sources

Tracks connected devices and upload sources per user.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique source identifier |
| user_id | UUID | FOREIGN KEY → users(id) | Owner of this data source |
| type | VARCHAR(50) | NOT NULL | Device type (fitbit, oura, whoop, googlefit, apple, healthconnect, garmin, samsung, xiaomi, polar, suunto) |
| connection_method | VARCHAR(20) | NOT NULL | 'oauth' or 'upload' |
| connection_status | VARCHAR(20) | NOT NULL | 'connected', 'disconnected', 'pending', 'error' |
| last_sync_at | TIMESTAMP | | Last successful data fetch |
| oauth_access_token | TEXT | | Encrypted OAuth access token |
| oauth_refresh_token | TEXT | | Encrypted OAuth refresh token |
| oauth_token_expires_at | TIMESTAMP | | Token expiration time |
| metadata | JSONB | | Device-specific metadata |
| created_at | TIMESTAMP | DEFAULT NOW() | Source creation time |
| updated_at | TIMESTAMP | DEFAULT NOW() | Last update time |

**Indexes:**
- `idx_data_sources_user` on `(user_id, type)`
- `idx_data_sources_status` on `(connection_status)`

**SQL:**
```sql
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
```

---

### 3. heart_rate

Stores heart rate measurements with timestamps.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique record identifier |
| user_id | UUID | FOREIGN KEY → users(id) | Owner of this data |
| source_id | UUID | FOREIGN KEY → data_sources(id) | Device that recorded this |
| timestamp | TIMESTAMP | NOT NULL | Measurement time (UTC) |
| value | INTEGER | NOT NULL | Heart rate in BPM |
| resting_hr | BOOLEAN | DEFAULT FALSE | Is this a resting HR measurement |
| created_at | TIMESTAMP | DEFAULT NOW() | Record creation time |

**Indexes:**
- `idx_heart_rate_user_time` on `(user_id, timestamp DESC)`
- `idx_heart_rate_source` on `(source_id, timestamp DESC)`

**SQL:**
```sql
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
```

---

### 4. hrv

Stores heart rate variability measurements.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique record identifier |
| user_id | UUID | FOREIGN KEY → users(id) | Owner of this data |
| source_id | UUID | FOREIGN KEY → data_sources(id) | Device that recorded this |
| timestamp | TIMESTAMP | NOT NULL | Measurement time (UTC) |
| rmssd | DECIMAL(10,2) | | Root mean square of successive differences (ms) |
| sdnn | DECIMAL(10,2) | | Standard deviation of NN intervals (ms) |
| hrv_metric_type | VARCHAR(50) | | Device-specific HRV type |
| created_at | TIMESTAMP | DEFAULT NOW() | Record creation time |

**Indexes:**
- `idx_hrv_user_time` on `(user_id, timestamp DESC)`

**SQL:**
```sql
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
```

---

### 5. sleep_sessions

Stores sleep periods with stage breakdown.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique session identifier |
| user_id | UUID | FOREIGN KEY → users(id) | Owner of this data |
| source_id | UUID | FOREIGN KEY → data_sources(id) | Device that recorded this |
| start_time | TIMESTAMP | NOT NULL | Sleep start (UTC) |
| end_time | TIMESTAMP | NOT NULL | Sleep end (UTC) |
| duration_minutes | INTEGER | NOT NULL | Total time in bed |
| deep_minutes | INTEGER | | Deep sleep duration |
| light_minutes | INTEGER | | Light sleep duration |
| rem_minutes | INTEGER | | REM sleep duration |
| awake_minutes | INTEGER | | Awake duration |
| efficiency_percent | DECIMAL(5,2) | | Sleep efficiency (0-100) |
| sleep_score | INTEGER | | Device-specific sleep score |
| created_at | TIMESTAMP | DEFAULT NOW() | Record creation time |

**Indexes:**
- `idx_sleep_user_time` on `(user_id, start_time DESC)`

**SQL:**
```sql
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
```

---

### 6. steps

Stores step count data (hourly or daily granularity).

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique record identifier |
| user_id | UUID | FOREIGN KEY → users(id) | Owner of this data |
| source_id | UUID | FOREIGN KEY → data_sources(id) | Device that recorded this |
| date | DATE | NOT NULL | Date of measurement |
| hour | INTEGER | | Hour of day (0-23) if hourly, NULL if daily |
| count | INTEGER | NOT NULL | Step count |
| created_at | TIMESTAMP | DEFAULT NOW() | Record creation time |

**Indexes:**
- `idx_steps_user_date` on `(user_id, date DESC, hour)`

**SQL:**
```sql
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
```

---

### 7. workouts

Stores exercise and activity sessions.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique workout identifier |
| user_id | UUID | FOREIGN KEY → users(id) | Owner of this data |
| source_id | UUID | FOREIGN KEY → data_sources(id) | Device that recorded this |
| start_time | TIMESTAMP | NOT NULL | Workout start (UTC) |
| end_time | TIMESTAMP | NOT NULL | Workout end (UTC) |
| duration_minutes | INTEGER | NOT NULL | Workout duration |
| type | VARCHAR(100) | NOT NULL | Activity type (running, cycling, etc.) |
| calories_burned | INTEGER | | Estimated calories |
| distance_meters | DECIMAL(10,2) | | Distance covered |
| avg_heart_rate | INTEGER | | Average HR during workout |
| max_heart_rate | INTEGER | | Max HR during workout |
| elevation_gain | DECIMAL(10,2) | | Elevation gain in meters |
| created_at | TIMESTAMP | DEFAULT NOW() | Record creation time |

**Indexes:**
- `idx_workouts_user_time` on `(user_id, start_time DESC)`
- `idx_workouts_type` on `(user_id, type, start_time DESC)`

**SQL:**
```sql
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
```

---

### 8. raw_uploads

Audit trail for manual file uploads.

| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY | Unique upload identifier |
| user_id | UUID | FOREIGN KEY → users(id) | Uploader |
| source_id | UUID | FOREIGN KEY → data_sources(id) | Associated device source |
| filename | VARCHAR(255) | NOT NULL | Original filename |
| file_path | TEXT | NOT NULL | Storage path (S3 key or local) |
| file_size | BIGINT | NOT NULL | File size in bytes |
| file_type | VARCHAR(50) | NOT NULL | File extension/type |
| status | VARCHAR(20) | NOT NULL | 'pending', 'processing', 'completed', 'failed' |
| records_processed | INTEGER | | Number of records extracted |
| error_message | TEXT | | Error details if failed |
| processing_started_at | TIMESTAMP | | Processing start time |
| processing_completed_at | TIMESTAMP | | Processing completion time |
| created_at | TIMESTAMP | DEFAULT NOW() | Upload time |

**Indexes:**
- `idx_raw_uploads_user` on `(user_id, created_at DESC)`
- `idx_raw_uploads_status` on `(status, created_at DESC)`

**SQL:**
```sql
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
```

---

## Data Retention Policy

| Data Type | Retention Period | Rationale |
|-----------|------------------|-----------|
| **User accounts** | Until deletion requested | GDPR compliance |
| **Health metrics** | Indefinite (with consent) | Research value |
| **Raw uploads** | 90 days | Audit trail, reprocessing capability |
| **OAuth tokens** | Until revoked/expired | Required for sync |
| **Failed uploads** | 30 days | Debugging |

---

## Migration Strategy

### Initial Setup
```bash
# Run all table creation scripts in order
psql -U postgres -d wearable_data -f migrations/001_create_users.sql
psql -U postgres -d wearable_data -f migrations/002_create_data_sources.sql
# ... etc
```

### Future Schema Changes
Use migration tool like `node-pg-migrate` or `TypeORM migrations`.

---

## Performance Considerations

1. **Partitioning (Future):**
   - Partition `heart_rate`, `hrv`, `workouts` by month for large datasets
   - Example: `heart_rate_2025_01`, `heart_rate_2025_02`

2. **Archival:**
   - Move data older than 2 years to cold storage
   - Keep metadata in main tables

3. **Query Optimization:**
   - Always filter by `user_id` first (highest cardinality)
   - Use date ranges to limit scans
   - Leverage partial indexes for common queries

---

## Security Notes

1. **Encryption:**
   - `oauth_access_token` and `oauth_refresh_token` must be encrypted using AES-256
   - Use PostgreSQL `pgcrypto` extension or application-level encryption

2. **Access Control:**
   - All queries must include `user_id` filter to prevent data leakage
   - Row-level security (RLS) recommended for multi-tenant scenarios

3. **PII Protection:**
   - `email` and `name` are the only PII fields
   - Hash or pseudonymize for analytics

---

## Sample Queries

### Get last 7 days of heart rate for a user
```sql
SELECT timestamp, value, resting_hr
FROM heart_rate
WHERE user_id = $1
  AND timestamp >= NOW() - INTERVAL '7 days'
ORDER BY timestamp DESC;
```

### Get daily average steps
```sql
SELECT date, SUM(count) as total_steps
FROM steps
WHERE user_id = $1
  AND date >= CURRENT_DATE - INTERVAL '30 days'
GROUP BY date
ORDER BY date DESC;
```

### Get all connected devices
```sql
SELECT type, connection_status, last_sync_at
FROM data_sources
WHERE user_id = $1
ORDER BY created_at DESC;
```

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2025-12-10 | Initial schema design |
