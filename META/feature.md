# Feature Specifications
## Wearable Data Collection Platform - MVP

**Version:** 1.0
**Last Updated:** December 10, 2025

---

## Table of Contents
1. [Authentication & User Management](#1-authentication--user-management)
2. [Device Connection - OAuth](#2-device-connection---oauth)
3. [Device Connection - Manual Upload](#3-device-connection---manual-upload)
4. [Data Parsing & Processing](#4-data-parsing--processing)
5. [Data Storage & Management](#5-data-storage--management)
6. [Dashboard & Visualization](#6-dashboard--visualization)
7. [Settings & Account Management](#7-settings--account-management)

---

## 1. Authentication & User Management

### F1.1 User Registration

**Description:** Allow new users to create accounts to store and manage their health data.

**User Stories:**
- As a new user, I want to create an account so I can securely store my health data
- As a user, I want to verify my email so I can recover my account if needed

**Acceptance Criteria:**
- [ ] User can register with email and password
- [ ] Password requires minimum 8 characters, 1 uppercase, 1 number
- [ ] Email verification sent on registration
- [ ] Duplicate email addresses rejected
- [ ] User redirected to device selection after registration

**UI Specifications:**
```
┌─────────────────────────────────────┐
│         Create Your Account         │
├─────────────────────────────────────┤
│                                     │
│  Email                              │
│  ┌─────────────────────────────┐   │
│  │ you@example.com             │   │
│  └─────────────────────────────┘   │
│                                     │
│  Password                           │
│  ┌─────────────────────────────┐   │
│  │ ••••••••••                  │ 👁│
│  └─────────────────────────────┘   │
│  Min 8 chars, 1 uppercase, 1 number │
│                                     │
│  Confirm Password                   │
│  ┌─────────────────────────────┐   │
│  │ ••••••••••                  │ 👁│
│  └─────────────────────────────┘   │
│                                     │
│  ┌─────────────────────────────┐   │
│  │       Create Account        │   │
│  └─────────────────────────────┘   │
│                                     │
│  ─────────── or ───────────        │
│                                     │
│  ┌─────────────────────────────┐   │
│  │  🔵 Continue with Google    │   │
│  └─────────────────────────────┘   │
│                                     │
│  Already have an account? Login     │
│                                     │
└─────────────────────────────────────┘
```

**Technical Notes:**
- Use bcrypt for password hashing (cost factor 12)
- JWT tokens for session management
- Email verification tokens expire after 24 hours

---

### F1.2 User Login

**Description:** Allow existing users to access their accounts.

**User Stories:**
- As a returning user, I want to log in to view my health data
- As a user, I want to stay logged in so I don't have to re-authenticate frequently

**Acceptance Criteria:**
- [ ] User can log in with email/password
- [ ] User can log in with Google OAuth
- [ ] "Remember me" option for extended sessions
- [ ] Failed login shows generic error (security)
- [ ] Account lockout after 5 failed attempts (15 min)

**Technical Notes:**
- Session tokens: 7 days (default), 30 days (remember me)
- Rate limit: 5 attempts per minute per IP

---

### F1.3 Password Reset

**Description:** Allow users to recover access to their accounts.

**User Stories:**
- As a user who forgot my password, I want to reset it via email

**Acceptance Criteria:**
- [ ] User can request password reset via email
- [ ] Reset link expires after 1 hour
- [ ] Old password not required
- [ ] All existing sessions invalidated on reset

---

## 2. Device Connection - OAuth

### F2.1 Fitbit OAuth Connection

**Description:** Connect to Fitbit accounts to automatically sync health data.

**User Stories:**
- As a Fitbit user, I want to connect my account to automatically sync my data
- As a user, I want to see what permissions are being requested

**Acceptance Criteria:**
- [ ] One-click "Connect Fitbit" button
- [ ] User redirected to Fitbit authorization
- [ ] Clear permission scope displayed
- [ ] Token securely stored on callback
- [ ] Historical data (30 days) fetched on connection
- [ ] Connection status displayed in UI

**OAuth Flow:**
```
┌──────────┐     ┌──────────┐     ┌──────────┐     ┌──────────┐
│   User   │     │   App    │     │  Fitbit  │     │ Backend  │
└────┬─────┘     └────┬─────┘     └────┬─────┘     └────┬─────┘
     │                │                │                │
     │ Click Connect  │                │                │
     │───────────────>│                │                │
     │                │                │                │
     │                │ Redirect to    │                │
     │                │ auth URL       │                │
     │<───────────────│                │                │
     │                │                │                │
     │ Authorize      │                │                │
     │───────────────────────────────>│                │
     │                │                │                │
     │                │                │ Callback with  │
     │                │                │ auth code      │
     │<───────────────────────────────│                │
     │                │                │                │
     │                │                │ Exchange code  │
     │                │                │ for tokens     │
     │                │                │───────────────>│
     │                │                │                │
     │                │                │ Store tokens   │
     │                │                │ Fetch data     │
     │                │                │<───────────────│
     │                │                │                │
     │ Show success   │                │                │
     │<───────────────│                │                │
     │                │                │                │
```

**Fitbit Scopes Required:**
- `activity` - Steps, calories, distance
- `heartrate` - Heart rate data
- `sleep` - Sleep logs
- `profile` - User profile info

**Data Fetched:**
| Endpoint | Data | Granularity |
|----------|------|-------------|
| `/activities/heart/date/{date}/1d/1min.json` | Heart rate | 1-minute |
| `/sleep/date/{date}.json` | Sleep stages | Per session |
| `/activities/date/{date}.json` | Steps, calories | Daily |

**Error Handling:**
- Authorization denied → Show friendly message, offer retry
- Token refresh failed → Prompt re-authorization
- API error → Queue for retry, notify user if persistent

---

### F2.2 Oura OAuth Connection

**Description:** Connect to Oura Ring accounts for sleep and readiness data.

**User Stories:**
- As an Oura user, I want to sync my ring data automatically
- As a user, I want to see my readiness and sleep scores

**Acceptance Criteria:**
- [ ] One-click "Connect Oura" button
- [ ] OAuth flow with Oura Cloud
- [ ] Historical data (30 days) fetched
- [ ] Sleep, readiness, and HR data synced

**Oura Scopes Required:**
- `daily` - Daily summaries
- `heartrate` - HR data
- `personal` - Profile info
- `session` - Sleep sessions

**Data Fetched:**
| Endpoint | Data | Granularity |
|----------|------|-------------|
| `/v2/usercollection/sleep` | Sleep sessions | Per night |
| `/v2/usercollection/daily_readiness` | Readiness score | Daily |
| `/v2/usercollection/heartrate` | Heart rate | 5-minute |
| `/v2/usercollection/daily_activity` | Activity | Daily |

---

### F2.3 WHOOP OAuth Connection

**Description:** Connect to WHOOP accounts for recovery and strain data.

**User Stories:**
- As a WHOOP user, I want to sync my recovery and strain data
- As a user, I want to see how my training affects recovery

**Acceptance Criteria:**
- [ ] One-click "Connect WHOOP" button
- [ ] OAuth flow with WHOOP API
- [ ] Historical data (30 days) fetched
- [ ] Recovery, strain, and sleep data synced

**WHOOP Scopes Required:**
- `read:recovery`
- `read:cycles`
- `read:sleep`
- `read:workout`
- `read:profile`

**Data Fetched:**
| Endpoint | Data | Granularity |
|----------|------|-------------|
| `/v1/recovery` | Recovery scores | Daily |
| `/v1/cycle` | Strain cycles | Daily |
| `/v1/sleep` | Sleep performance | Per session |
| `/v1/workout` | Workouts | Per activity |

---

### F2.4 OAuth Token Management

**Description:** Securely manage OAuth tokens with automatic refresh.

**Technical Requirements:**
- [ ] Tokens encrypted at rest (AES-256)
- [ ] Automatic refresh before expiration
- [ ] Refresh token rotation supported
- [ ] Failed refresh triggers user notification
- [ ] Revocation endpoint for disconnect

**Token Refresh Flow:**
```javascript
// Pseudo-code for token refresh
async function refreshTokenIfNeeded(dataSource) {
  const tokenExpiry = dataSource.tokenExpiresAt;
  const buffer = 5 * 60 * 1000; // 5 minutes

  if (Date.now() + buffer > tokenExpiry) {
    const newTokens = await provider.refreshToken(dataSource.refreshToken);
    await dataSource.updateTokens(newTokens);
  }

  return dataSource.accessToken;
}
```

---

## 3. Device Connection - Manual Upload

### F3.1 Apple Health Export Upload

**Description:** Allow users to upload their Apple Health export ZIP file.

**User Stories:**
- As an Apple Watch user, I want to upload my health export
- As a user, I need clear instructions on how to export from Apple Health

**Acceptance Criteria:**
- [ ] Drag-and-drop file upload
- [ ] Accept .zip files only
- [ ] Maximum file size: 500MB
- [ ] Progress indicator during upload
- [ ] Parse export.xml from ZIP
- [ ] Extract HR, HRV, Sleep, Steps, Workouts
- [ ] Show data summary after processing

**Export Instructions (shown in UI):**
```
How to Export Apple Health Data:

1. Open the Health app on your iPhone
2. Tap your profile picture (top right)
3. Scroll down and tap "Export All Health Data"
4. Wait for export to complete (may take several minutes)
5. Save the export.zip file
6. Upload the file here

Note: Export file can be large (100MB+) depending on data history
```

**Upload UI:**
```
┌─────────────────────────────────────────────────────┐
│                                                     │
│     ┌─────────────────────────────────────────┐    │
│     │                                         │    │
│     │         📁 Drop your file here          │    │
│     │                                         │    │
│     │      or click to browse                 │    │
│     │                                         │    │
│     │      Accepts: .zip (max 500MB)          │    │
│     │                                         │    │
│     └─────────────────────────────────────────┘    │
│                                                     │
│     ▼ How to export from Apple Health              │
│                                                     │
└─────────────────────────────────────────────────────┘

[During Upload]
┌─────────────────────────────────────────────────────┐
│                                                     │
│     Uploading: export.zip                           │
│     ████████████████░░░░░░░░░░░░░░░░  45%          │
│     128 MB / 284 MB                                 │
│                                                     │
│     [Cancel]                                        │
│                                                     │
└─────────────────────────────────────────────────────┘

[Processing]
┌─────────────────────────────────────────────────────┐
│                                                     │
│     ⟳ Processing your data...                      │
│                                                     │
│     ✓ File uploaded                                │
│     ✓ ZIP extracted                                │
│     ⟳ Parsing health records...                    │
│     ○ Storing data                                 │
│                                                     │
└─────────────────────────────────────────────────────┘
```

**Supported Apple Health Types:**
| HealthKit Identifier | Our Metric | Priority |
|---------------------|------------|----------|
| `HKQuantityTypeIdentifierHeartRate` | Heart Rate | P0 |
| `HKQuantityTypeIdentifierHeartRateVariabilitySDNN` | HRV | P0 |
| `HKQuantityTypeIdentifierStepCount` | Steps | P0 |
| `HKCategoryTypeIdentifierSleepAnalysis` | Sleep | P0 |
| `HKQuantityTypeIdentifierActiveEnergyBurned` | Calories | P1 |
| `HKQuantityTypeIdentifierDistanceWalkingRunning` | Distance | P1 |
| `HKWorkoutTypeIdentifier` | Workouts | P1 |

---

### F3.2 Garmin FIT File Upload

**Description:** Allow users to upload Garmin .fit activity files.

**User Stories:**
- As a Garmin user, I want to upload my activity files
- As a user, I want to upload multiple activities at once

**Acceptance Criteria:**
- [ ] Accept .fit files
- [ ] Support multiple file upload
- [ ] Maximum 50MB per file
- [ ] Parse activity data, HR, GPS
- [ ] Show activity summary after processing

**Export Instructions:**
```
How to Export Garmin Activities:

Option 1 - Garmin Connect Web:
1. Go to connect.garmin.com
2. Navigate to Activities
3. Click on an activity
4. Click the gear icon → "Export Original"
5. Upload the .fit file here

Option 2 - Bulk Export:
1. Go to connect.garmin.com/modern/settings
2. Click "Export Your Data"
3. Download and extract the ZIP
4. Upload .fit files from the Activities folder
```

**FIT Data Extracted:**
| FIT Field | Our Metric |
|-----------|------------|
| `record.heart_rate` | Heart Rate |
| `record.position_lat/long` | GPS |
| `session.sport` | Activity Type |
| `session.total_elapsed_time` | Duration |
| `session.total_distance` | Distance |
| `session.total_calories` | Calories |
| `lap.*` | Lap splits |

---

### F3.3 Samsung Health Export Upload

**Description:** Allow users to upload Samsung Health data export.

**User Stories:**
- As a Samsung/Galaxy Watch user, I want to upload my health data
- As a user, I want all my Samsung Health data imported

**Acceptance Criteria:**
- [ ] Accept .zip files from Samsung Health export
- [ ] Parse multiple CSV files within ZIP
- [ ] Extract HR, Sleep, Steps, Stress data
- [ ] Show data summary after processing

**Export Instructions:**
```
How to Export Samsung Health Data:

1. Open Samsung Health app
2. Go to Settings (hamburger menu)
3. Tap "Download personal data"
4. Select data types to export
5. Wait for export to complete
6. Upload the downloaded ZIP file here
```

**Samsung Health CSV Files:**
| File Name | Our Metric |
|-----------|------------|
| `com.samsung.health.heart_rate.csv` | Heart Rate |
| `com.samsung.health.sleep.csv` | Sleep |
| `com.samsung.health.sleep_stage.csv` | Sleep Stages |
| `com.samsung.health.step_count.csv` | Steps |
| `com.samsung.health.stress.csv` | Stress |
| `com.samsung.health.exercise.csv` | Workouts |

---

### F3.4 Polar/Suunto CSV Upload

**Description:** Allow users to upload Polar and Suunto export files.

**User Stories:**
- As a Polar/Suunto user, I want to upload my training data

**Acceptance Criteria:**
- [ ] Accept .csv and .tcx files
- [ ] Parse training session data
- [ ] Extract HR time series
- [ ] Show activity summary after processing

**Export Instructions:**
```
Polar Flow:
1. Go to flow.polar.com
2. Navigate to Training → Training sessions
3. Click on a session
4. Click Export → CSV/TCX

Suunto App:
1. Go to suunto.com/app
2. Navigate to an exercise
3. Click Export → CSV/GPX
```

---

### F3.5 Upload Error Handling

**Description:** Handle upload failures gracefully with clear user feedback.

**Error States:**
| Error | User Message | Action |
|-------|--------------|--------|
| File too large | "File exceeds 500MB limit. Please export a shorter date range." | Suggest date filtering |
| Invalid format | "This doesn't appear to be a valid {device} export. Please check the file and try again." | Show expected format |
| Corrupted ZIP | "The ZIP file appears to be corrupted. Please re-export and try again." | Offer retry |
| Parsing failed | "We couldn't read some of your data. {X} records imported successfully." | Partial success |
| Server error | "Something went wrong. Please try again in a few minutes." | Retry button |

**Error UI:**
```
┌─────────────────────────────────────────────────────┐
│                                                     │
│     ⚠️ Upload Issue                                 │
│                                                     │
│     File exceeds 500MB limit                        │
│                                                     │
│     Your file is 650MB. Apple Health exports can   │
│     be large if you have years of data.            │
│                                                     │
│     Suggestion: Export a specific date range        │
│     instead of "All Data"                          │
│                                                     │
│     [Try Again]  [Need Help?]                      │
│                                                     │
└────────────────────────────────────────────────��────┘
```

---

## 4. Data Parsing & Processing

### F4.1 Apple Health XML Parser (CRITICAL - Streaming Required)

**Description:** Parse Apple Health export.xml files efficiently for files ranging from 100MB to 3GB.

**Technical Requirements:**
- [ ] **Stream-based XML parsing** (SAX, not DOM) for large files
- [ ] Handle files up to 3GB (typical user files: 100MB-500MB)
- [ ] Extract relevant record types only (filter during parse)
- [ ] **Normalize timestamps to UTC** (Apple includes timezone offsets)
- [ ] **Memory limit: 512MB maximum**
- [ ] **Batch database inserts** (10,000 records per transaction)
- [ ] **Real-time progress updates** (every 5% for UI)
- [ ] **Estimated processing time:** 30s for 100MB, 5min for 3GB

**Parser Architecture:**
```
┌─────────────┐     ┌─────────────────┐     ┌─────────────┐
│   Upload    │     │  Parser Worker  │     │  Database   │
│   Queue     │ ──> │  (Background)   │ ──> │   Batch     │
│             │     │                 │     │   Insert    │
└─────────────┘     └─────────────────┘     └─────────────┘
                            │
                            ▼
                    ┌──────────────────┐
                    │   SAX Stream     │
                    │   XML Parser     │
                    │  (saxStream or   │
                    │  expat-stream)   │
                    └──────────────────┘
                            │
                            ▼
                    ┌──────────────────┐
                    │  Record Buffer   │
                    │  (10K records)   │
                    └──────────────────┘
```

**Libraries:**
- **Recommended:** `saxStream` (Node.js) - proper streaming support
- **Alternative:** `expat-stream` - C-based, faster
- **DO NOT USE:** `xml2js`, `fast-xml-parser` (load entire file into memory)

**Implementation Example:**
```javascript
import saxStream from 'sax-stream';
import fs from 'fs';
import { pipeline } from 'stream/promises';

async function parseAppleHealthExport(filePath, userId) {
  const batchSize = 10000;
  let recordBatch = [];
  let totalRecords = 0;
  let lastProgressUpdate = 0;

  const saxParser = saxStream({
    strict: true,
    tag: ['Record', 'Workout']
  });

  const fileStream = fs.createReadStream(filePath, {
    highWaterMark: 64 * 1024 // 64KB chunks
  });

  const fileSize = fs.statSync(filePath).size;
  let bytesProcessed = 0;

  saxParser.on('data', async (node) => {
    bytesProcessed += Buffer.byteLength(JSON.stringify(node));

    if (node.tag === 'Record') {
      const record = parseHealthRecord(node.record, userId);
      if (record) {
        recordBatch.push(record);
        totalRecords++;

        // Batch insert every 10K records
        if (recordBatch.length >= batchSize) {
          await batchInsertRecords(recordBatch);
          recordBatch = [];
        }

        // Progress update every 5%
        const progress = (bytesProcessed / fileSize) * 100;
        if (progress - lastProgressUpdate >= 5) {
          await updateProgress(userId, progress);
          lastProgressUpdate = progress;
        }
      }
    } else if (node.tag === 'Workout') {
      const workout = parseWorkoutRecord(node.workout, userId);
      if (workout) {
        await insertWorkout(workout);
      }
    }
  });

  await pipeline(fileStream, saxParser);

  // Insert remaining records
  if (recordBatch.length > 0) {
    await batchInsertRecords(recordBatch);
  }

  return { totalRecords };
}

function parseHealthRecord(record, userId) {
  const SUPPORTED_TYPES = {
    'HKQuantityTypeIdentifierHeartRate': 'heart_rate',
    'HKQuantityTypeIdentifierHeartRateVariabilitySDNN': 'hrv_sdnn',
    'HKQuantityTypeIdentifierStepCount': 'steps',
    'HKCategoryTypeIdentifierSleepAnalysis': 'sleep'
  };

  const metricType = SUPPORTED_TYPES[record.type];
  if (!metricType) return null;

  return {
    userId,
    sourceId: 'apple_health',
    metricType,
    timestamp: parseAppleTimestamp(record.startDate), // Converts to UTC
    value: parseFloat(record.value),
    unit: normalizeUnit(record.unit),
    originalTimezone: extractTimezone(record.startDate),
    metadata: {
      device: record.device,
      sourceName: record.sourceName,
      sourceVersion: record.sourceVersion
    }
  };
}

function parseAppleTimestamp(appleDate) {
  // Apple format: "2025-01-15 10:30:00 -0500"
  // Parse and convert to UTC
  const [datePart, timePart, offset] = appleDate.split(' ');
  const [year, month, day] = datePart.split('-');
  const [hour, minute, second] = timePart.split(':');

  const offsetHours = parseInt(offset.slice(0, 3));
  const offsetMinutes = parseInt(offset.slice(0, 1) + offset.slice(3, 5));

  const localDate = new Date(year, month - 1, day, hour, minute, second);
  const utcDate = new Date(localDate.getTime() - (offsetHours * 60 + offsetMinutes) * 60 * 1000);

  return utcDate.toISOString();
}

function extractTimezone(appleDate) {
  // Extract the timezone offset (e.g., "-0500")
  return appleDate.split(' ')[2];
}

async function batchInsertRecords(records) {
  // Use PostgreSQL COPY or multi-row INSERT
  const query = `
    INSERT INTO health_records
    (user_id, source_id, metric_type, timestamp, value, unit, original_timezone, metadata)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    ON CONFLICT (user_id, source_id, timestamp, metric_type) DO NOTHING
  `;

  // Execute as transaction for performance
  await db.transaction(async (tx) => {
    for (const record of records) {
      await tx.query(query, [
        record.userId,
        record.sourceId,
        record.metricType,
        record.timestamp,
        record.value,
        record.unit,
        record.originalTimezone,
        JSON.stringify(record.metadata)
      ]);
    }
  });
}
```

**Performance Optimizations:**
1. **Memory Management:**
   - Stream processing (don't load entire file)
   - Clear batch buffer after each insert
   - Use `highWaterMark` to control memory usage

2. **Database Performance:**
   - Batch inserts (10K records/transaction)
   - Use `ON CONFLICT DO NOTHING` for deduplication
   - Consider PostgreSQL `COPY` for even faster bulk inserts

3. **Progress Tracking:**
   - Track bytes processed vs file size
   - Update UI every 5% (not every record)
   - Store progress in Redis/DB for resumability

4. **Error Handling:**
   - Catch parsing errors per record (don't fail entire file)
   - Log malformed records for debugging
   - Continue processing on individual record failures

---

### F4.2 Garmin FIT Decoder

**Description:** Decode Garmin FIT binary files.

**Technical Requirements:**
- [ ] Use fitdecode or garmin-fit-sdk library
- [ ] Extract all record messages
- [ ] Handle various FIT file types (activity, monitor, sleep)
- [ ] Parse GPS coordinates correctly

**FIT Message Types:**
```javascript
const FIT_MESSAGES = {
  'file_id': 'Metadata',
  'record': 'Time-series data (HR, GPS, etc.)',
  'lap': 'Lap/split information',
  'session': 'Activity summary',
  'activity': 'Overall activity container',
  'event': 'Start/stop events'
};
```

---

### F4.3 Samsung Health CSV Parser

**Description:** Parse Samsung Health CSV exports.

**Technical Requirements:**
- [ ] Extract and identify CSV files from ZIP
- [ ] Handle Korean/English column headers
- [ ] Parse date formats correctly
- [ ] Merge related files (sleep + sleep_stage)

**CSV Mapping Example:**
```javascript
const SAMSUNG_HR_MAPPING = {
  'start_time': 'timestamp',
  'end_time': 'end_timestamp',
  'heart_rate': 'value',
  'heart_beat_count': 'beat_count'
};

const SAMSUNG_SLEEP_MAPPING = {
  'start_time': 'sleep_start',
  'end_time': 'sleep_end',
  'mental_recovery': 'score',
  'physical_recovery': 'physical_score'
};
```

---

### F4.4 Data Normalization Layer

**Description:** Transform device-specific data into unified schema.

**Normalization Rules:**

| Field | Normalization |
|-------|---------------|
| Timestamps | Convert to UTC, ISO 8601 format |
| Heart Rate | Integer BPM |
| HRV | RMSSD in milliseconds |
| Sleep Duration | Minutes |
| Steps | Integer count |
| Distance | Meters |
| Calories | kcal |
| GPS | Decimal degrees (lat, lng) |

**Unified Record Format:**
```typescript
interface HealthRecord {
  id: string;
  userId: string;
  sourceId: string;
  sourceType: 'fitbit' | 'oura' | 'whoop' | 'apple' | 'garmin' | 'samsung' | 'polar';
  metricType: 'heart_rate' | 'hrv' | 'sleep' | 'steps' | 'workout' | 'calories';
  timestamp: Date; // UTC
  value: number;
  unit: string;
  metadata?: Record<string, any>;
  createdAt: Date;
}
```

---

## 5. Data Storage & Management

### F5.1 User Data Sources

**Description:** Track connected devices and upload history per user.

**Data Model:**
```typescript
interface DataSource {
  id: string;
  userId: string;
  type: 'fitbit' | 'oura' | 'whoop' | 'apple' | 'garmin' | 'samsung' | 'polar';
  connectionMethod: 'oauth' | 'upload';
  status: 'connected' | 'disconnected' | 'error';
  lastSyncAt: Date | null;

  // OAuth specific
  accessToken?: string; // encrypted
  refreshToken?: string; // encrypted
  tokenExpiresAt?: Date;

  // Upload specific
  uploadCount?: number;
  lastUploadAt?: Date;

  createdAt: Date;
  updatedAt: Date;
}
```

---

### F5.2 Heart Rate Storage

**Description:** Store heart rate measurements with efficient querying.

**Data Model:**
```typescript
interface HeartRateRecord {
  id: string;
  userId: string;
  sourceId: string;
  timestamp: Date;
  value: number; // BPM
  isResting: boolean;
  createdAt: Date;
}

// Indexes
// - (userId, timestamp) for time-range queries
// - (userId, sourceId, timestamp) for source-specific queries
```

**Query Patterns:**
```sql
-- Daily average HR
SELECT DATE(timestamp) as date, AVG(value) as avg_hr
FROM heart_rate
WHERE user_id = $1 AND timestamp BETWEEN $2 AND $3
GROUP BY DATE(timestamp);

-- Resting HR trend
SELECT DATE(timestamp) as date, MIN(value) as resting_hr
FROM heart_rate
WHERE user_id = $1 AND is_resting = true
GROUP BY DATE(timestamp);
```

---

### F5.3 Sleep Session Storage

**Description:** Store sleep sessions with stage breakdown.

**Data Model:**
```typescript
interface SleepSession {
  id: string;
  userId: string;
  sourceId: string;
  startTime: Date;
  endTime: Date;
  durationMinutes: number;

  // Stage breakdown (minutes)
  deepMinutes: number | null;
  lightMinutes: number | null;
  remMinutes: number | null;
  awakeMinutes: number | null;

  // Scores (if available)
  efficiencyPercent: number | null;
  score: number | null;

  createdAt: Date;
}
```

---

### F5.4 Steps Storage

**Description:** Store step counts with hourly granularity.

**Data Model:**
```typescript
interface StepsRecord {
  id: string;
  userId: string;
  sourceId: string;
  date: Date; // Date only (no time)
  hour: number | null; // 0-23 for hourly, null for daily
  count: number;
  createdAt: Date;
}
```

---

### F5.5 Workout Storage

**Description:** Store workout/activity sessions.

**Data Model:**
```typescript
interface Workout {
  id: string;
  userId: string;
  sourceId: string;
  startTime: Date;
  endTime: Date;

  type: string; // 'running', 'cycling', 'strength', etc.
  durationMinutes: number;

  // Optional metrics
  caloriesBurned: number | null;
  distanceMeters: number | null;
  avgHeartRate: number | null;
  maxHeartRate: number | null;

  // GPS data (if available)
  hasGpsData: boolean;
  gpsDataUrl: string | null; // S3 URL if stored

  createdAt: Date;
}
```

---

### F5.6 Raw Upload Audit

**Description:** Store original uploaded files for audit and reprocessing.

**Data Model:**
```typescript
interface RawUpload {
  id: string;
  userId: string;
  sourceType: string;

  filename: string;
  fileSize: number; // bytes
  storagePath: string; // S3 key
  checksum: string; // SHA-256

  status: 'pending' | 'processing' | 'completed' | 'failed';
  errorMessage: string | null;

  recordsProcessed: number;
  processingDurationMs: number;

  createdAt: Date;
  processedAt: Date | null;
}
```

---

## 6. Dashboard & Visualization

### F6.1 Dashboard Overview

**Description:** Main dashboard showing health data summary.

**User Stories:**
- As a user, I want to see my health data at a glance
- As a user, I want to see which devices are connected

**Dashboard Layout:**
```
┌─────────────────────────────────────────────────────────────────────┐
│  🏠 Dashboard                              [Add Device] [Settings]  │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  Connected Devices                                                  │
│  ┌──────────────┐ ┌──────────────┐ ┌──────────────┐                │
│  │ ✓ Fitbit     │ │ ✓ Apple      │ │ + Add Device │                │
│  │ Synced: 2h   │ │ Upload: 1d   │ │              │                │
│  └──────────────┘ └──────────────┘ └──────────────┘                │
│                                                                     │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │  ❤️ Heart Rate                           [Day] [Week] [Month]  ││
│  │                                                                ││
│  │  100 ─┐                                                        ││
│  │       │    ╭──╮                                                ││
│  │   80 ─┤   ╭╯  ╰╮    ╭───╮                                      ││
│  │       │  ╭╯    ╰╮  ╭╯   ╰╮                                     ││
│  │   60 ─┤ ╭╯      ╰──╯     ╰─╮                                   ││
│  │       │─╯                  ╰───────────                        ││
│  │   40 ─┴────────────────────────────────────────────            ││
│  │        6am    9am    12pm   3pm    6pm    9pm                  ││
│  │                                                                ││
│  │  Resting: 58 bpm  │  Avg: 72 bpm  │  Max: 142 bpm             ││
│  └────────────────────────────────────────────────────────────────┘│
│                                                                     │
│  ┌─────────────────────────────┐ ┌─────────────────────────────┐  │
│  │  😴 Sleep Last Night        │ │  🚶 Steps Today             │  │
│  │                             │ │                             │  │
│  │  Duration: 7h 23m           │ │  ████████████░░░░  8,432    │  │
│  │  ┌─────────────────────┐   │ │                    / 10,000  │  │
│  │  │ Deep  ████  1h 45m  │   │ │                             │  │
│  │  │ Light ██████ 3h 20m │   │ │  Weekly Avg: 7,821          │  │
│  │  │ REM   ████  2h 10m  │   │ │                             │  │
│  │  │ Awake █  8m         │   │ │                             │  │
│  │  └─────────────────────┘   │ │                             │  │
│  │  Efficiency: 94%            │ │                             │  │
│  └─────────────────────────────┘ └─────────────────────────────┘  │
│                                                                     │
│  ┌────────────────────────────────────────────────────────────────┐│
│  │  🏃 Recent Workouts                                            ││
│  │                                                                ││
│  │  Today      Running      5.2 km    32 min    156 cal          ││
│  │  Yesterday  Cycling      12.8 km   45 min    320 cal          ││
│  │  Dec 8      Strength     -         28 min    180 cal          ││
│  │                                                                ││
│  │  [View All Workouts]                                          ││
│  └────────────────────────────────────────────────────────────────┘│
│                                                                     │
│  [Export Data ↓]                                                   │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

### F6.2 Heart Rate Chart

**Description:** Interactive heart rate visualization.

**Acceptance Criteria:**
- [ ] Line chart with time on X-axis, BPM on Y-axis
- [ ] Toggle between Day/Week/Month views
- [ ] Show min, max, average stats
- [ ] Highlight resting heart rate
- [ ] Hover for specific values
- [ ] Data from multiple sources merged

**Chart Specifications:**
- Library: Chart.js or Recharts
- Update frequency: Real-time as data loads
- Date navigation: Arrow buttons or date picker
- Responsive: Adapt to screen width

---

### F6.3 Sleep Summary

**Description:** Sleep visualization with stage breakdown.

**Acceptance Criteria:**
- [ ] Sleep duration display
- [ ] Stage breakdown (Deep/Light/REM/Awake)
- [ ] Efficiency percentage
- [ ] Week-over-week trend
- [ ] Sleep score (if available)

**Sleep Chart Options:**
1. **Horizontal stacked bar** - Stages as colors
2. **Timeline view** - Hour-by-hour stage visualization
3. **Week view** - 7 nights comparison

---

### F6.4 Steps Summary

**Description:** Daily steps tracking display.

**Acceptance Criteria:**
- [ ] Progress bar toward daily goal
- [ ] Configurable goal (default 10,000)
- [ ] Weekly chart with daily bars
- [ ] Comparison to average

---

### F6.5 Data Export

**Description:** Export user data in standard formats.

**Acceptance Criteria:**
- [ ] Export as CSV
- [ ] Select date range
- [ ] Select data types (HR, Sleep, Steps, etc.)
- [ ] Include metadata (source, timestamp)
- [ ] Download immediately or email link

**Export Format:**
```csv
timestamp,metric_type,value,unit,source
2025-12-10T08:30:00Z,heart_rate,72,bpm,fitbit
2025-12-10T08:31:00Z,heart_rate,75,bpm,fitbit
2025-12-10T00:00:00Z,sleep_duration,443,minutes,oura
2025-12-10T00:00:00Z,steps,8432,count,apple
```

---

## 7. Settings & Account Management

### F7.1 Profile Settings

**Description:** User profile management.

**Settings:**
- Email (read-only, verified)
- Display name
- Timezone
- Daily step goal
- Notification preferences

---

### F7.2 Connected Devices Management

**Description:** View and manage connected data sources.

**UI:**
```
┌─────────────────────────────────────────────────────────────────────┐
│  Connected Devices                                                  │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  ✓ Fitbit                                                    │   │
│  │  Connected: Dec 1, 2025                                      │   │
│  │  Last sync: 2 hours ago                                      │   │
│  │  Records: 45,230                                             │   │
│  │                                          [Sync Now] [Remove] │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │  ✓ Apple Health (Upload)                                     │   │
│  │  Uploads: 3                                                  │   │
│  │  Last upload: Dec 9, 2025                                    │   │
│  │  Records: 128,450                                            │   │
│  │                                      [Upload More] [Remove]  │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│  [+ Add New Device]                                                │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

**Actions:**
- **Sync Now** - Force OAuth refresh and data pull
- **Upload More** - Add another export file
- **Remove** - Disconnect and optionally delete data

---

### F7.3 Data Privacy Controls

**Description:** User control over their data.

**Options:**
- [ ] Download all my data
- [ ] Delete specific date ranges
- [ ] Delete specific sources
- [ ] Delete account and all data

**Delete Confirmation:**
```
┌─────────────────────────────────────────────────────────────────────┐
│  ⚠️ Delete Data                                                     │
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  You are about to delete:                                          │
│                                                                     │
│  • All data from Fitbit                                            │
│  • 45,230 health records                                           │
│  • Connection will be removed                                      │
│                                                                     │
│  This action cannot be undone.                                     │
│                                                                     │
│  Type "DELETE" to confirm:                                         │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │                                                             │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                                                     │
│                              [Cancel]  [Delete Permanently]        │
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

### F7.4 Account Deletion

**Description:** GDPR-compliant account deletion.

**Process:**
1. User requests deletion
2. Confirmation email sent
3. 7-day grace period
4. All data permanently deleted
5. Confirmation email sent

**Data Deleted:**
- User profile
- All health records
- All upload history
- OAuth tokens
- Raw uploaded files

---

## API Endpoints Summary

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create new account |
| POST | `/api/auth/login` | User login |
| POST | `/api/auth/logout` | User logout |
| POST | `/api/auth/forgot-password` | Request reset |
| POST | `/api/auth/reset-password` | Set new password |

### OAuth
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/oauth/fitbit/authorize` | Start Fitbit OAuth |
| GET | `/api/oauth/fitbit/callback` | Fitbit callback |
| GET | `/api/oauth/oura/authorize` | Start Oura OAuth |
| GET | `/api/oauth/oura/callback` | Oura callback |
| GET | `/api/oauth/whoop/authorize` | Start WHOOP OAuth |
| GET | `/api/oauth/whoop/callback` | WHOOP callback |

### Upload
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/upload/apple-health` | Upload Apple export |
| POST | `/api/upload/garmin-fit` | Upload Garmin FIT |
| POST | `/api/upload/samsung` | Upload Samsung export |
| POST | `/api/upload/polar` | Upload Polar CSV |
| GET | `/api/upload/:id/status` | Check processing status |

### Data
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/data/sources` | List connected sources |
| DELETE | `/api/data/sources/:id` | Remove source |
| GET | `/api/data/heart-rate` | Get HR data |
| GET | `/api/data/sleep` | Get sleep data |
| GET | `/api/data/steps` | Get steps data |
| GET | `/api/data/workouts` | Get workout data |
| GET | `/api/data/export` | Export data as CSV |

### User
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/user/profile` | Get profile |
| PATCH | `/api/user/profile` | Update profile |
| DELETE | `/api/user/account` | Delete account |

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-12-10 | - | Initial feature specifications |
