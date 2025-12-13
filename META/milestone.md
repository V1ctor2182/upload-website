# Milestone Breakdown
## Wearable Data Collection Platform - MVP

**Version:** 1.0
**Total Estimated Duration:** 3-5 weeks
**Last Updated:** December 10, 2025

---

## Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                         MVP MILESTONE TIMELINE                               │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  M1          M2          M3              M4              M5          M6     │
│  ┌──┐       ┌───┐       ┌─────┐         ┌───────┐       ┌───┐       ┌───┐  │
│  │  │       │   │       │     │         │       │       │   │       │   │  │
│  │  │       │   │       │     │         │       │       │   │       │   │  │
│  │  │       │   │       │     │         │       │       │   │       │   │  │
│  └──┘       └───┘       └─────┘         └───────┘       └───┘       └───┘  │
│  1-2d       2-3d        5-7d            7-14d           3-5d        3-5d   │
│                                                                             │
│  Arch       Website     OAuth           Upload          Data        Dash   │
│  & Req      UX          APIs            Support         Model       board  │
│                                                                             │
│  ◀────────────────────── WEEK 1-2 ──────────────────────▶                  │
│                         ◀────────────── WEEK 2-4 ─────────────────▶        │
│                                                         ◀─── WEEK 4-5 ───▶ │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Milestone 1: Requirements & Architecture
**Duration:** 1-2 days
**Status:** 🔵 Not Started

### Objectives
- Define complete data requirements
- Finalize device support matrix
- Design system architecture
- Set up development environment

### Deliverables

#### D1.1 Data Requirements Document
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Define health metrics | HR, HRV, Sleep, Steps, Calories, GPS, Workouts | - | ⬜ |
| Specify data granularity | Minute-level vs daily aggregates | - | ⬜ |
| Document data formats | Per-device export formats | - | ⬜ |
| Define retention policy | Raw data, processed data, tokens | - | ⬜ |

#### D1.2 Device Support Specification
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| OAuth devices | Fitbit, Oura, WHOOP API documentation | - | ⬜ |
| Upload devices | Apple, Garmin, Samsung, Polar formats | - | ⬜ |
| API credentials | Register developer accounts | - | ⬜ |
| Rate limits | Document API constraints | - | ⬜ |

#### D1.3 Architecture Design
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| System diagram | Frontend → Backend → DB flow | - | ⬜ |
| Tech stack selection | Framework, DB, hosting decisions | - | ⬜ |
| Database schema draft | Initial ERD design | - | ⬜ |
| API design | RESTful endpoint specification | - | ⬜ |

#### D1.4 Environment Setup
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Repository setup | Git, branching strategy | - | ⬜ |
| Project scaffolding | Next.js/backend initialization | - | ⬜ |
| CI/CD pipeline | Basic deployment setup | - | ⬜ |
| Environment variables | OAuth secrets, DB credentials | - | ⬜ |

### Exit Criteria
- [ ] All health metrics defined with units and priorities
- [ ] API developer accounts created for Fitbit, Oura, WHOOP
- [ ] Architecture diagram approved
- [ ] Development environment running locally
- [ ] Database schema drafted

---

## Milestone 2: Website User Flow
**Duration:** 2-3 days
**Status:** 🔵 Not Started
**Dependencies:** M1 Complete

### Objectives
- Build core UI pages
- Implement navigation flow
- Create responsive layouts
- Establish design system

### Deliverables

#### D2.1 Landing Page
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Hero section | Value proposition, CTA | - | ⬜ |
| Device showcase | Supported devices grid | - | ⬜ |
| How it works | 3-step visual guide | - | ⬜ |
| Trust section | Privacy, security badges | - | ⬜ |
| Footer | Links, legal | - | ⬜ |

#### D2.2 Authentication Pages
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Sign up page | Email/password form | - | ⬜ |
| Login page | Credentials + social OAuth | - | ⬜ |
| Password reset | Email flow | - | ⬜ |
| Email verification | Confirmation flow | - | ⬜ |

#### D2.3 Device Selection Page
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Device grid | Visual cards with icons | - | ⬜ |
| OAuth section | Fitbit, Oura, WHOOP buttons | - | ⬜ |
| Upload section | Apple, Garmin, Samsung, Polar | - | ⬜ |
| Instructions modal | Per-device export guides | - | ⬜ |

#### D2.4 Upload Interface
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Drag-and-drop zone | File upload UI | - | ⬜ |
| Progress indicator | Upload status | - | ⬜ |
| File validation | Format checking | - | ⬜ |
| Error handling | User-friendly messages | - | ⬜ |

#### D2.5 Confirmation Page
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Success state | Connection/upload confirmation | - | ⬜ |
| Data summary | Categories and counts | - | ⬜ |
| Next steps | Dashboard link, add more | - | ⬜ |

### Exit Criteria
- [ ] All pages responsive (mobile, tablet, desktop)
- [ ] Navigation flow complete end-to-end
- [ ] Form validation working
- [ ] File upload UI functional (no backend yet)
- [ ] Design consistent across all pages

---

## Milestone 3: Cloud OAuth APIs
**Duration:** 5-7 days
**Status:** 🔵 Not Started
**Dependencies:** M1, M2 Complete

### Objectives
- Implement OAuth 2.0 flows for Fitbit, Oura, WHOOP
- Build token management system
- Create data fetch services
- Pull historical data on connection

### Deliverables

#### D3.1 OAuth Infrastructure
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| OAuth routes | /auth/[provider]/callback | - | ⬜ |
| Token storage | Encrypted token persistence | - | ⬜ |
| Refresh logic | Auto-refresh expired tokens | - | ⬜ |
| Error handling | OAuth failure recovery | - | ⬜ |

#### D3.2 Fitbit Integration
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| OAuth flow | Authorization + token exchange | - | ⬜ |
| Heart rate API | Intraday HR time series | - | ⬜ |
| Sleep API | Sleep logs and stages | - | ⬜ |
| Activity API | Steps, calories, distance | - | ⬜ |
| Profile API | User info, timezone | - | ⬜ |
| Historical pull | Last 30 days on connect | - | ⬜ |

**Fitbit API Endpoints:**
```
GET /1/user/-/activities/heart/date/[date]/1d/1min.json
GET /1.2/user/-/sleep/date/[date].json
GET /1/user/-/activities/date/[date].json
GET /1/user/-/profile.json
```

#### D3.3 Oura Integration
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| OAuth flow | Authorization + token exchange | - | ⬜ |
| Sleep API | Sleep sessions and HRV | - | ⬜ |
| Readiness API | Readiness scores | - | ⬜ |
| Activity API | Daily activity metrics | - | ⬜ |
| Heart rate API | HR time series | - | ⬜ |
| Historical pull | Last 30 days on connect | - | ⬜ |

**Oura API Endpoints:**
```
GET /v2/usercollection/sleep
GET /v2/usercollection/daily_readiness
GET /v2/usercollection/daily_activity
GET /v2/usercollection/heartrate
```

#### D3.4 WHOOP Integration
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| OAuth flow | Authorization + token exchange | - | ⬜ |
| Recovery API | Recovery scores | - | ⬜ |
| Strain API | Daily strain | - | ⬜ |
| Sleep API | Sleep performance | - | ⬜ |
| Cycle API | Physiological cycles | - | ⬜ |
| Historical pull | Last 30 days on connect | - | ⬜ |

**WHOOP API Endpoints:**
```
GET /v1/recovery
GET /v1/cycle
GET /v1/sleep
GET /v1/workout
```

#### D3.5 Data Normalization
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Fitbit mapper | Transform to unified schema | - | ⬜ |
| Oura mapper | Transform to unified schema | - | ⬜ |
| WHOOP mapper | Transform to unified schema | - | ⬜ |
| Timezone handling | UTC normalization | - | ⬜ |

### Exit Criteria
- [ ] All three OAuth flows working end-to-end
- [ ] Tokens stored securely with refresh logic
- [ ] Historical data (30 days) pulled on connection
- [ ] Data normalized and stored in database
- [ ] Connection status visible in UI

---

## Milestone 4: Manual Upload Support
**Duration:** 7-14 days
**Status:** 🔵 Not Started
**Dependencies:** M1, M2 Complete

### Objectives
- Build file parsers for each device format
- Handle ZIP extraction and validation
- Transform data to unified schema
- Store raw files for audit

### Deliverables

#### D4.1 Upload Infrastructure
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| File upload API | Multipart form handling | - | ⬜ |
| ZIP extraction | Unzip uploaded archives | - | ⬜ |
| File validation | Format and size checks | - | ⬜ |
| Raw file storage | S3/cloud storage | - | ⬜ |
| Processing queue | Async job handling | - | ⬜ |

#### D4.2 Apple Health Parser (CRITICAL - Streaming Required)
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| ZIP handling | Extract export.zip | - | ⬜ |
| **Streaming XML parser** | **SAX/stream parser for 100MB-3GB files** | - | ⬜ |
| **Memory limits** | **Max 512MB, chunked processing** | - | ⬜ |
| **Progress tracking** | **Real-time parsing progress updates** | - | ⬜ |
| Heart rate | HKQuantityTypeIdentifierHeartRate | - | ⬜ |
| HRV | HKQuantityTypeIdentifierHeartRateVariabilitySDNN | - | ⬜ |
| Steps | HKQuantityTypeIdentifierStepCount | - | ⬜ |
| Sleep | HKCategoryTypeIdentifierSleepAnalysis | - | ⬜ |
| Workouts | HKWorkout records | - | ⬜ |
| **Timezone extraction** | **Parse timezone from metadata/timestamps** | - | ⬜ |
| Data mapping | Apple types → unified schema | - | ⬜ |

**Parser Requirements:**
- **Use streaming XML parser** (e.g., `saxStream`, `expat-stream`, NOT `xml2js` full parse)
- **Batch insert** every 10,000 records to database
- **Progress updates** every 5% for UI
- **Estimated time:** 30s for 100MB, 5min for 3GB

**Apple Health Record Types:**
```xml
<Record type="HKQuantityTypeIdentifierHeartRate"
        value="72"
        unit="count/min"
        startDate="2025-01-15 10:30:00 -0500"/>
```

#### D4.3 Garmin FIT Parser
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| FIT decoder | Use fitdecode/garmin-fit-sdk | - | ⬜ |
| Activity records | Workout type, duration | - | ⬜ |
| Heart rate | HR time series | - | ⬜ |
| GPS data | Lat/lng coordinates | - | ⬜ |
| Lap data | Splits and intervals | - | ⬜ |
| Data mapping | FIT fields → unified schema | - | ⬜ |

**FIT File Structure:**
```
file_id → activity → record[] → hr, position, cadence, power
                   → lap[] → total_time, distance
                   → session → sport, total_distance
```

#### D4.4 Samsung Health Parser
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| ZIP extraction | Handle Samsung export.zip | - | ⬜ |
| CSV parsing | Parse multiple CSV files | - | ⬜ |
| Heart rate | com.samsung.health.heart_rate.csv | - | ⬜ |
| Sleep | com.samsung.health.sleep.csv | - | ⬜ |
| Steps | com.samsung.health.step_count.csv | - | ⬜ |
| Stress | com.samsung.health.stress.csv | - | ⬜ |
| Data mapping | Samsung fields → unified schema | - | ⬜ |

**Samsung CSV Structure:**
```csv
com.samsung.health.heart_rate.csv:
start_time,end_time,heart_rate,heart_beat_count,comment
2025-01-15 10:30:00,2025-01-15 10:30:00,72,1,
```

#### D4.5 Polar/Suunto Parser
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| CSV parser | Generic CSV handling | - | ⬜ |
| TCX parser | Training Center XML | - | ⬜ |
| Heart rate extraction | HR time series | - | ⬜ |
| Activity extraction | Workout details | - | ⬜ |
| Data mapping | Polar/Suunto → unified schema | - | ⬜ |

### Exit Criteria
- [ ] All parsers handling real export files
- [ ] Error handling for malformed files
- [ ] Large file support (100MB+ Apple exports)
- [ ] Raw files stored for audit
- [ ] Parsed data in unified schema
- [ ] Upload confirmation with data summary

---

## Milestone 5: Unified Data Model
**Duration:** 3-5 days
**Status:** 🔵 Not Started
**Dependencies:** M3, M4 Complete

### Objectives
- Design and implement normalized database schema
- Create data access layer
- Build aggregation queries
- Ensure query performance

### Deliverables

#### D5.1 Database Schema
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Users table | Authentication, profile | - | ⬜ |
| Data sources table | Connected devices/uploads | - | ⬜ |
| Heart rate table | Timestamped HR readings | - | ⬜ |
| HRV table | HRV measurements | - | ⬜ |
| Sleep sessions table | Sleep periods with stages | - | ⬜ |
| Steps table | Step counts (hourly/daily) | - | ⬜ |
| Workouts table | Activity sessions | - | ⬜ |
| Raw uploads table | Audit trail | - | ⬜ |

**Schema Design:**
```sql
-- Core tables
users (id, email, name, created_at, updated_at)

data_sources (
  id, user_id, type, -- fitbit, oura, whoop, apple, garmin, samsung, polar
  connection_status, -- connected, disconnected, pending
  last_sync_at,
  oauth_token_encrypted,
  created_at
)

heart_rate (
  id, user_id, source_id,
  timestamp, -- UTC
  value, -- BPM
  source_type -- device that recorded it
)

hrv (
  id, user_id, source_id,
  timestamp,
  rmssd, sdnn, -- Different HRV metrics
  source_type
)

sleep_sessions (
  id, user_id, source_id,
  start_time, end_time,
  duration_minutes,
  efficiency_percent,
  deep_minutes, light_minutes, rem_minutes, awake_minutes,
  source_type
)

steps (
  id, user_id, source_id,
  date, hour, -- For hourly granularity
  count,
  source_type
)

workouts (
  id, user_id, source_id,
  start_time, end_time,
  type, -- running, cycling, strength, etc.
  duration_minutes,
  calories_burned,
  distance_meters,
  avg_heart_rate,
  source_type
)

raw_uploads (
  id, user_id,
  filename, file_path, file_size,
  source_type,
  status, -- pending, processing, completed, failed
  error_message,
  created_at
)
```

#### D5.2 Timezone Normalization (CRITICAL)
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| **UTC conversion** | **All timestamps stored in UTC** | - | ⬜ |
| **Timezone metadata** | **Store original TZ in metadata column** | - | ⬜ |
| **Device-specific parsers** | **Apple: parse TZ offset, Fitbit/Oura: assume UTC** | - | ⬜ |
| **User timezone setting** | **Default timezone for display** | - | ⬜ |
| **Sleep day calculation** | **Handle sleep crossing midnight in user TZ** | - | ⬜ |

**Normalization Rules:**
```typescript
// Apple Health: "2025-01-15 10:30:00 -0500" → parse offset, convert to UTC
// Fitbit: timestamps usually UTC already
// Oura: UTC
// Garmin: device local time, use user timezone setting
// Samsung: local time, parse from metadata

// Storage: ALWAYS timestamp with time zone (timestamptz in Postgres)
// Display: Convert to user's preferred timezone
```

#### D5.3 Data Deduplication (CRITICAL)
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| **Composite unique constraint** | **`(user_id, source_id, timestamp, metric_type)`** | - | ⬜ |
| **Conflict resolution** | **ON CONFLICT DO NOTHING or UPDATE based on source priority** | - | ⬜ |
| **Source priority settings** | **User can set priority: Apple > Fitbit > Oura** | - | ⬜ |
| **Duplicate detection UI** | **Show warnings for overlapping data periods** | - | ⬜ |
| **Merge strategy** | **Average vs Priority vs Latest** | - | ⬜ |

**Deduplication Strategy:**
```sql
-- Create unique index to prevent duplicates
CREATE UNIQUE INDEX idx_heart_rate_unique
ON heart_rate (user_id, source_id, timestamp, metric_type);

-- Handle conflicts during insert
INSERT INTO heart_rate (user_id, source_id, timestamp, value, metric_type)
VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (user_id, source_id, timestamp, metric_type)
DO NOTHING; -- or DO UPDATE SET value = EXCLUDED.value
```

#### D5.4 High-Volume Data Optimization (CRITICAL)
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| **Table partitioning** | **Partition heart_rate by month** | - | ⬜ |
| **TimescaleDB evaluation** | **Consider TimescaleDB for time-series** | - | ⬜ |
| **Batch inserts** | **Insert 10K records per transaction** | - | ⬜ |
| **Connection pooling** | **PgBouncer for connection management** | - | ⬜ |
| **Aggregation tables** | **Pre-compute daily/hourly summaries** | - | ⬜ |

**Performance Requirements:**
- Handle 300K-1M heart rate records per user per month
- Query response time <100ms for dashboard
- Partition by month: `heart_rate_2025_01`, `heart_rate_2025_02`, etc.
- Pre-aggregate for common queries (daily avg, min, max)

```sql
-- Partitioning example
CREATE TABLE heart_rate (
  id bigint,
  user_id int,
  timestamp timestamptz,
  value int,
  PRIMARY KEY (user_id, timestamp)
) PARTITION BY RANGE (timestamp);

-- Create monthly partitions
CREATE TABLE heart_rate_2025_01 PARTITION OF heart_rate
FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');
```

#### D5.5 Indexes & Performance
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Time-based indexes | user_id + timestamp queries | - | ⬜ |
| Composite indexes | Common query patterns | - | ⬜ |
| Query optimization | EXPLAIN analysis | - | ⬜ |
| Index monitoring | Track index usage and size | - | ⬜ |

#### D5.6 Data Access Layer
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Repository pattern | Data access abstraction | - | ⬜ |
| Aggregation queries | Daily/weekly summaries | - | ⬜ |
| Date range queries | Flexible time filtering | - | ⬜ |
| Source filtering | Per-device queries | - | ⬜ |

### Exit Criteria
- [ ] All tables created with proper constraints
- [ ] Indexes optimized for common queries
- [ ] Repository methods for CRUD operations
- [ ] Aggregation queries for dashboard
- [ ] Query response times <100ms

---

## Milestone 6: Data Summary Dashboard
**Duration:** 3-5 days
**Status:** ✅ Complete
**Actual Duration:** 1 day
**Dependencies:** M5 Complete
**Completion Date:** December 12, 2025

### Objectives
- Build user-facing dashboard
- Implement data visualizations
- Show sync status and summaries
- Enable basic data export

### Deliverables

#### D6.1 Dashboard Layout
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Header | User info, logout | - | ✅ |
| Sync status cards | Per-device connection status | - | ✅ |
| Data summary cards | Metrics at a glance | - | ✅ |
| Navigation | Settings, add device | - | ✅ |

#### D6.2 Heart Rate Visualization
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Daily HR chart | Line chart with min/max/avg | - | ✅ |
| Weekly trend | 7-day overview | - | ✅ |
| Resting HR | Trend display | - | ✅ |
| Date picker | Range selection | - | ⬜ (Future) |

#### D6.3 Sleep Summary
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Sleep duration | Bar chart by night | - | ✅ |
| Sleep stages | Stacked visualization | - | ✅ |
| Weekly average | Summary statistic | - | ✅ |
| Sleep score | If available from source | - | ✅ |

#### D6.4 Activity Summary
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| Steps chart | Daily steps bar chart | - | ✅ |
| Weekly total | Steps summary | - | ✅ |
| Workout list | Recent activities | - | ✅ |
| Calorie summary | Burn tracking | - | ⬜ (Data available, UI pending) |

#### D6.5 Data Export
| Task | Description | Owner | Status |
|------|-------------|-------|--------|
| CSV export | Download data as CSV | - | ✅ |
| Date range filter | Export specific periods | - | ⬜ (Future) |
| Data type filter | Select metrics to export | - | ⬜ (Future) |

### Exit Criteria
- [x] Dashboard loading with real user data
- [x] All charts rendering correctly
- [x] Responsive on mobile devices
- [x] CSV export functional
- [x] Last sync times accurate

---

## Summary Table

| Milestone | Description | Duration | Dependencies | Status |
|-----------|-------------|----------|--------------|--------|
| **M1** | Requirements + Architecture | 1-2 days | None | 🔵 Not Started |
| **M2** | Website User Flow | 2-3 days | M1 | 🔵 Not Started |
| **M3** | Cloud OAuth APIs | 5-7 days | M1, M2 | 🔵 Not Started |
| **M4** | Manual Upload Support | 7-14 days | M1, M2 | 🔵 Not Started |
| **M5** | Unified Data Model | 3-5 days | M3, M4 | 🔵 Not Started |
| **M6** | Data Summary Dashboard | 3-5 days | M5 | ✅ Complete |

**Total MVP Duration:** 3-5 weeks

---

## Parallel Work Streams

```
Week 1:     M1 ████
            M2      ██████

Week 2:     M3      ██████████████████
            M4      ██████████████████████████████

Week 3:     M3                  ██████████████████
            M4                  ██████████████████████████████

Week 4:     M4                              ██████████████████
            M5                              ██████████████

Week 5:     M5                                      ████████
            M6                                      ██████████████

Note: M3 (OAuth) and M4 (Upload) can run in parallel after M2
```

---

## Risk Log

| Risk | Milestone | Impact | Mitigation |
|------|-----------|--------|------------|
| OAuth approval delays | M3 | High | Start API registration in M1 |
| Apple XML parsing performance | M4 | Medium | Streaming parser, chunked processing |
| Large file upload failures | M4 | Medium | Chunked uploads, retry logic |
| API rate limits hit | M3 | Medium | Implement backoff, queue system |
| Schema changes mid-project | M5 | High | Design schema early, use migrations |

---

## Post-MVP Roadmap

### V1 - Automation (4-6 weeks after MVP)
- Automatic re-sync for OAuth devices
- Background job processing
- Email reminders for manual uploads
- Advanced error handling and recovery

### V2 - iOS App (6-8 weeks)
- Lightweight HealthKit middleware
- Continuous Apple Watch sync
- Push notifications

### V3 - Analytics (8-12 weeks)
- Personalized health reports
- Recovery scoring algorithms
- Pattern detection
- Predictive insights

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-12-10 | - | Initial milestone breakdown |
