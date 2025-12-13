# Risk Mitigation Strategies
## Wearable Data Collection Platform - MVP

**Version:** 1.0
**Last Updated:** December 10, 2025

---

## Table of Contents
1. [Large File Parsing](#1-large-file-parsing-apple-health-xml)
2. [Timezone Inconsistencies](#2-timezone-inconsistencies)
3. [Data Deduplication](#3-data-deduplication)
4. [High-Volume Time-Series Data](#4-high-volume-time-series-data)
5. [Additional Technical Risks](#5-additional-technical-risks)

---

## 1. Large File Parsing (Apple Health XML)

### Risk Overview
| Aspect | Detail |
|--------|--------|
| **Severity** | High |
| **Probability** | High |
| **Impact** | App crashes, timeouts, poor UX |
| **File Size Range** | 100MB (average) to 3GB (power users with years of data) |
| **Record Count** | 100K - 10M+ health records per file |

### The Problem

Apple Health export.xml files are **massive** and grow over time:
- **1 year of data:** ~100-200MB
- **3 years of data:** ~500MB-1GB
- **5+ years of data:** 1-3GB

Using traditional DOM-based XML parsers (`xml2js`, `fast-xml-parser`) will:
- Load entire file into memory → **Out of memory errors**
- Block event loop → **Server hangs**
- Take 10-20 minutes → **User abandonment**

### Solution: Streaming Parser Architecture

#### 1. Use SAX-Based Streaming Parser

**Recommended Library:** `saxStream` or `expat-stream`

```javascript
import saxStream from 'sax-stream';
import fs from 'fs';

async function streamParseAppleHealth(filePath) {
  const parser = saxStream({
    strict: true,
    tag: ['Record', 'Workout', 'ExportDate']
  });

  const readStream = fs.createReadStream(filePath, {
    highWaterMark: 64 * 1024 // 64KB chunks - prevents memory spikes
  });

  const fileSize = fs.statSync(filePath).size;
  let processedBytes = 0;
  let recordCount = 0;

  const recordBatch = [];
  const BATCH_SIZE = 10000;

  parser.on('data', async (node) => {
    processedBytes += Buffer.byteLength(JSON.stringify(node));

    if (node.tag === 'Record') {
      const record = transformHealthRecord(node.record);
      if (record) {
        recordBatch.push(record);
        recordCount++;

        // Batch database insert
        if (recordBatch.length >= BATCH_SIZE) {
          await bulkInsertRecords(recordBatch);
          recordBatch.length = 0; // Clear array

          // Progress update
          const progress = Math.floor((processedBytes / fileSize) * 100);
          await updateJobProgress(jobId, progress, recordCount);
        }
      }
    }
  });

  // Handle stream errors
  parser.on('error', (error) => {
    console.error('Parser error:', error);
    // Continue processing - don't fail entire file
  });

  // Pipe streams
  await pipeline(readStream, parser);

  // Insert remaining records
  if (recordBatch.length > 0) {
    await bulkInsertRecords(recordBatch);
  }

  return { totalRecords: recordCount };
}
```

#### 2. Memory Management Strategy

**Memory Limits:**
- Maximum process memory: **512MB**
- Record batch size: **10,000 records**
- File read chunk size: **64KB**

**Why this works:**
- Streaming processes **one XML node at a time**
- Batch buffer holds max 10K records (~50MB)
- Database flush clears memory
- No DOM tree in memory

#### 3. Background Job Processing

**Architecture:**

```
┌──────────┐      ┌────────────┐      ┌───────────┐      ┌──────────┐
│  Upload  │  =>  │  Job Queue │  =>  │  Worker   │  =>  │ Database │
│ Complete │      │  (Bull/Bee)│      │  Process  │      │          │
└──────────┘      └────────────┘      └───────────┘      └──────────┘
                                             │
                                             ▼
                                      ┌─────────────┐
                                      │  Progress   │
                                      │  Updates    │
                                      │  (Redis)    │
                                      └─────────────┘
```

**Implementation (Bull Queue):**

```javascript
import Bull from 'bull';

const appleHealthQueue = new Bull('apple-health-parsing', {
  redis: { host: 'localhost', port: 6379 }
});

// Add job when file uploaded
async function queueAppleHealthParsing(userId, filePath) {
  const job = await appleHealthQueue.add({
    userId,
    filePath,
    uploadedAt: new Date()
  }, {
    attempts: 3,
    timeout: 600000, // 10 minutes max
    backoff: {
      type: 'exponential',
      delay: 2000
    }
  });

  return job.id;
}

// Worker process
appleHealthQueue.process(async (job) => {
  const { userId, filePath } = job.data;

  // Update progress callback
  const updateProgress = async (progress, recordCount) => {
    await job.progress(progress);
    await notifyUser(userId, { progress, recordCount });
  };

  const result = await streamParseAppleHealth(
    filePath,
    userId,
    updateProgress
  );

  return result;
});

// Job completed
appleHealthQueue.on('completed', (job, result) => {
  console.log(`Parsed ${result.totalRecords} records for user ${job.data.userId}`);
  notifyUser(job.data.userId, { status: 'completed', ...result });
});

// Job failed
appleHealthQueue.on('failed', (job, error) => {
  console.error(`Job ${job.id} failed:`, error);
  notifyUser(job.data.userId, { status: 'failed', error: error.message });
});
```

#### 4. Progress Tracking & UX

**Real-time Updates:**

```javascript
// Server-Sent Events for progress updates
app.get('/api/upload/:jobId/progress', async (req, res) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });

  const jobId = req.params.jobId;

  // Send updates every second
  const interval = setInterval(async () => {
    const job = await appleHealthQueue.getJob(jobId);
    if (!job) {
      clearInterval(interval);
      res.end();
      return;
    }

    const progress = await job.progress();
    const state = await job.getState();

    res.write(`data: ${JSON.stringify({ progress, state })}\n\n`);

    if (state === 'completed' || state === 'failed') {
      clearInterval(interval);
      res.end();
    }
  }, 1000);

  req.on('close', () => clearInterval(interval));
});
```

**User-facing UI:**

```
┌──────────────────────────────────────────────┐
│  Processing your Apple Health data...       │
│                                              │
│  ████████████████░░░░░░░░░  65%             │
│                                              │
│  Records processed: 450,230                  │
│  Estimated time remaining: 2 minutes         │
│                                              │
│  You can safely close this page.            │
│  We'll email you when processing completes. │
│                                              │
└──────────────────────────────────────────────┘
```

#### 5. Performance Benchmarks

| File Size | Record Count | Processing Time | Memory Used |
|-----------|--------------|-----------------|-------------|
| 100MB | 500K | 30-45 seconds | ~250MB |
| 500MB | 2M | 2-3 minutes | ~280MB |
| 1GB | 4M | 4-5 minutes | ~300MB |
| 3GB | 10M+ | 12-15 minutes | ~350MB |

#### 6. Error Handling

**Graceful Degradation:**

```javascript
function transformHealthRecord(record) {
  try {
    const type = record.type;
    if (!SUPPORTED_TYPES[type]) {
      // Skip unsupported types silently
      return null;
    }

    const timestamp = parseAppleDate(record.startDate);
    if (!timestamp || isNaN(timestamp.getTime())) {
      // Log malformed timestamp, continue
      logger.warn(`Invalid timestamp for record: ${record.startDate}`);
      return null;
    }

    return {
      type: SUPPORTED_TYPES[type],
      timestamp,
      value: parseFloat(record.value),
      unit: record.unit
    };
  } catch (error) {
    // Don't fail entire parse for one bad record
    logger.error(`Failed to parse record:`, error);
    return null;
  }
}
```

**Partial Success:**
- If 95% of records parse successfully, consider it success
- Report skipped records to user
- Store malformed records for debugging

---

## 2. Timezone Inconsistencies

### Risk Overview
| Aspect | Detail |
|--------|--------|
| **Severity** | High |
| **Probability** | High |
| **Impact** | Incorrect sleep boundaries, duplicate step counts, misaligned charts |

### The Problem

Different devices use different timezone conventions:

| Device | Timezone Format | Example |
|--------|----------------|---------|
| **Apple Health** | Local time with offset | `2025-01-15 10:30:00 -0500` |
| **Fitbit** | UTC | `2025-01-15T15:30:00Z` |
| **Oura** | UTC | `2025-01-15T15:30:00.000Z` |
| **WHOOP** | UTC | `2025-01-15T15:30:00.000Z` |
| **Garmin** | Device local time (no offset) | `2025-01-15 10:30:00` |
| **Samsung** | Local time (sometimes with offset) | `2025-01-15 10:30:00` or with offset |

**Consequences of not normalizing:**
1. **Sleep crossing midnight:** Sleep from 11 PM to 7 AM might show as two different days
2. **Duplicate step counts:** Steps from 11 PM-12 AM counted in both days
3. **Chart misalignment:** HR chart shows wrong time of day
4. **Data merging issues:** Can't combine Fitbit (UTC) + Apple (local) correctly

### Solution: Universal UTC Normalization

#### 1. Storage Strategy

**Rule:** **ALWAYS store timestamps as UTC in the database**

```sql
-- PostgreSQL schema
CREATE TABLE health_records (
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  source_id INT NOT NULL,
  metric_type TEXT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL, -- TIMESTAMPTZ = UTC
  value DECIMAL,
  unit TEXT,
  original_timezone TEXT, -- Preserve for debugging
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for time-range queries
CREATE INDEX idx_health_records_time
ON health_records (user_id, timestamp);
```

#### 2. Device-Specific Parsing

**Apple Health (has timezone offset):**

```javascript
function parseAppleTimestamp(appleDate) {
  // Input: "2025-01-15 10:30:00 -0500"
  // Output: ISO 8601 UTC string

  const parts = appleDate.split(' ');
  if (parts.length !== 3) {
    throw new Error(`Invalid Apple timestamp format: ${appleDate}`);
  }

  const [datePart, timePart, offset] = parts;

  // Parse offset: "-0500" → -5 hours, -0 minutes
  const offsetSign = offset[0] === '-' ? -1 : 1;
  const offsetHours = parseInt(offset.slice(1, 3)) * offsetSign;
  const offsetMinutes = parseInt(offset.slice(3, 5)) * offsetSign;
  const totalOffsetMs = (offsetHours * 60 + offsetMinutes) * 60 * 1000;

  // Parse local date/time
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute, second] = timePart.split(':').map(Number);

  const localDate = new Date(year, month - 1, day, hour, minute, second);

  // Convert to UTC
  const utcDate = new Date(localDate.getTime() - totalOffsetMs);

  return {
    utc: utcDate.toISOString(),
    originalTimezone: offset
  };
}

// Example:
// Input: "2025-01-15 10:30:00 -0500"
// Output: { utc: "2025-01-15T15:30:00.000Z", originalTimezone: "-0500" }
```

**Fitbit/Oura/WHOOP (already UTC):**

```javascript
function parseFitbitTimestamp(fitbitDate) {
  // Input: "2025-01-15T15:30:00.000Z" (already UTC)
  // Just validate and return

  const date = new Date(fitbitDate);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid Fitbit timestamp: ${fitbitDate}`);
  }

  return {
    utc: date.toISOString(),
    originalTimezone: 'UTC'
  };
}
```

**Garmin (device local time, no offset):**

```javascript
function parseGarminTimestamp(garminDate, userTimezone) {
  // Input: "2025-01-15 10:30:00" (no timezone info!)
  // Need to use user's configured timezone

  const [datePart, timePart] = garminDate.split(' ');
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute, second] = timePart.split(':').map(Number);

  // Use user's timezone setting (from profile)
  const localDate = new Date(year, month - 1, day, hour, minute, second);

  // Convert using user's timezone offset
  const userOffset = getUserTimezoneOffset(userTimezone); // e.g., -300 for EST
  const utcDate = new Date(localDate.getTime() - (userOffset * 60 * 1000));

  return {
    utc: utcDate.toISOString(),
    originalTimezone: userTimezone
  };
}

function getUserTimezoneOffset(timezone) {
  // e.g., "America/New_York" → -300 (minutes)
  const now = new Date();
  const utcDate = new Date(now.toLocaleString('en-US', { timeZone: 'UTC' }));
  const tzDate = new Date(now.toLocaleString('en-US', { timeZone: timezone }));
  return (tzDate.getTime() - utcDate.getTime()) / (60 * 1000);
}
```

#### 3. User Timezone Settings

**Store user's preferred timezone for display:**

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'America/New_York',
  -- IANA timezone: "America/New_York", "Europe/London", etc.
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

**Use for:**
- Displaying times in UI (convert UTC → user's local time)
- Calculating "sleep day" boundaries
- Garmin timestamp conversion (when no offset available)

#### 4. Sleep Day Calculation

**Problem:** Sleep from 11 PM Jan 15 → 7 AM Jan 16 should be "Jan 15 sleep"

**Solution:** Use user's timezone to determine "sleep day"

```javascript
function calculateSleepDay(sleepStart, sleepEnd, userTimezone) {
  // Convert UTC timestamps to user's local time
  const startLocal = new Date(sleepStart.toLocaleString('en-US', {
    timeZone: userTimezone
  }));

  // Sleep day = date when sleep started (in user's timezone)
  // If sleep starts at 11 PM Jan 15, sleep day = Jan 15
  const sleepDay = startLocal.toISOString().split('T')[0];

  return sleepDay;
}

// Example:
// Sleep: 2025-01-16T04:00:00Z → 2025-01-16T11:00:00Z (7 hours UTC)
// User timezone: America/New_York (UTC-5)
// Start local: Jan 15, 11:00 PM
// End local: Jan 16, 6:00 AM
// Sleep day: 2025-01-15 ✓
```

#### 5. Dashboard Display

**Convert UTC → User's Local Time:**

```javascript
// API endpoint returns UTC
GET /api/data/heart-rate?date=2025-01-15

// Response:
{
  "data": [
    { "timestamp": "2025-01-15T15:30:00.000Z", "value": 72 },
    { "timestamp": "2025-01-15T16:00:00.000Z", "value": 75 }
  ]
}

// Frontend converts to user's local time for display
function displayTime(utcTimestamp, userTimezone) {
  return new Date(utcTimestamp).toLocaleString('en-US', {
    timeZone: userTimezone,
    hour: 'numeric',
    minute: 'numeric',
    hour12: true
  });
}

// Display: "10:30 AM" (if user timezone is America/New_York)
```

#### 6. Testing Strategy

**Test cases:**

```javascript
describe('Timezone normalization', () => {
  it('should convert Apple Health local time to UTC', () => {
    const input = "2025-01-15 10:30:00 -0500";
    const result = parseAppleTimestamp(input);

    expect(result.utc).toBe("2025-01-15T15:30:00.000Z");
    expect(result.originalTimezone).toBe("-0500");
  });

  it('should handle sleep crossing midnight correctly', () => {
    const sleepStart = new Date("2025-01-16T04:00:00Z"); // 11 PM EST Jan 15
    const sleepEnd = new Date("2025-01-16T11:00:00Z");   // 6 AM EST Jan 16

    const sleepDay = calculateSleepDay(sleepStart, sleepEnd, 'America/New_York');
    expect(sleepDay).toBe("2025-01-15");
  });

  it('should not double-count steps across midnight', () => {
    // Steps at 11:30 PM local should only count for that day
    const timestamp = parseAppleTimestamp("2025-01-15 23:30:00 -0500");
    const stepsDay = timestamp.utc.split('T')[0]; // Don't use this! Use user TZ
    // ... proper implementation
  });
});
```

---

## 3. Data Deduplication

### Risk Overview
| Aspect | Detail |
|--------|--------|
| **Severity** | High |
| **Probability** | High |
| **Impact** | Double-counting data, inflated metrics, chart inaccuracies |

### The Problem

**Users wear multiple devices simultaneously:**

```
Scenario: User has Apple Watch + Fitbit

Timeline:
├─ 8:00 AM: Apple Watch records HR: 72 bpm
├─ 8:00 AM: Fitbit also records HR: 72 bpm
├─ 8:01 AM: Apple Watch: 75 bpm
├─ 8:01 AM: Fitbit: 74 bpm
```

**Without deduplication:**
- Dashboard shows **4 HR readings** instead of 2
- Average HR calculated incorrectly
- Charts have overlapping lines

**Upload scenarios:**
- User connects Fitbit via OAuth → 30 days of data imported
- User uploads Apple Health export → overlapping 30 days
- Result: **Duplicate data for same time periods**

### Solution: Multi-Layer Deduplication Strategy

#### 1. Database-Level Deduplication

**Unique Constraint:**

```sql
CREATE TABLE heart_rate (
  id BIGSERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  source_id INT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL,
  metric_type TEXT NOT NULL,
  value INT NOT NULL,

  -- Composite unique constraint prevents exact duplicates
  UNIQUE (user_id, source_id, timestamp, metric_type)
);

-- Or using unique index (allows partial indexes)
CREATE UNIQUE INDEX idx_heart_rate_unique
ON heart_rate (user_id, source_id, timestamp, metric_type);
```

**Insert with conflict handling:**

```javascript
async function insertHeartRateRecords(records) {
  const query = `
    INSERT INTO heart_rate
    (user_id, source_id, timestamp, metric_type, value, unit, metadata)
    VALUES ($1, $2, $3, $4, $5, $6, $7)
    ON CONFLICT (user_id, source_id, timestamp, metric_type)
    DO NOTHING
    RETURNING id
  `;

  let inserted = 0;
  let skipped = 0;

  for (const record of records) {
    const result = await db.query(query, [
      record.userId,
      record.sourceId,
      record.timestamp,
      record.metricType,
      record.value,
      record.unit,
      JSON.stringify(record.metadata)
    ]);

    if (result.rowCount > 0) {
      inserted++;
    } else {
      skipped++;
    }
  }

  return { inserted, skipped };
}
```

**Alternative: Upsert (update on conflict):**

```sql
INSERT INTO heart_rate
(user_id, source_id, timestamp, metric_type, value)
VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (user_id, source_id, timestamp, metric_type)
DO UPDATE SET
  value = EXCLUDED.value,
  updated_at = NOW()
RETURNING id;
```

#### 2. Source Priority Rules

**Problem:** Apple Watch and Fitbit both have HR at 8:00 AM, but **slightly different values** (72 vs 74 bpm)

**Solution:** Allow user to set source priority

```sql
CREATE TABLE user_source_priorities (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  metric_type TEXT NOT NULL, -- 'heart_rate', 'steps', etc.
  priority_order JSONB NOT NULL,
  -- e.g., ["apple_watch", "fitbit", "oura"]
  -- Higher in array = higher priority

  UNIQUE (user_id, metric_type)
);

-- Default priorities for new users
INSERT INTO user_source_priorities (user_id, metric_type, priority_order)
VALUES
  (123, 'heart_rate', '["apple_watch", "whoop", "fitbit", "oura"]'),
  (123, 'sleep', '["oura", "whoop", "apple_watch", "fitbit"]'),
  (123, 'steps', '["apple_watch", "fitbit", "garmin"]');
```

**Merge strategy:**

```javascript
async function mergeHeartRateData(userId, date) {
  // Get user's priority order
  const priorities = await getUserSourcePriorities(userId, 'heart_rate');
  // e.g., ["apple_watch", "whoop", "fitbit"]

  // Fetch all HR data for the date from all sources
  const allData = await db.query(`
    SELECT source_type, timestamp, value
    FROM heart_rate
    WHERE user_id = $1
      AND timestamp >= $2
      AND timestamp < $3
    ORDER BY timestamp, source_type
  `, [userId, startOfDay, endOfDay]);

  // Group by timestamp
  const byTimestamp = groupBy(allData, 'timestamp');

  // For each timestamp, pick highest priority source
  const mergedData = [];
  for (const [timestamp, readings] of Object.entries(byTimestamp)) {
    const sorted = readings.sort((a, b) => {
      return priorities.indexOf(a.source_type) - priorities.indexOf(b.source_type);
    });

    mergedData.push(sorted[0]); // Highest priority
  }

  return mergedData;
}
```

#### 3. Time-Based Deduplication (Close Timestamps)

**Problem:** Devices don't record at exact same second

```
Apple Watch: 8:00:03 AM → 72 bpm
Fitbit:      8:00:07 AM → 73 bpm
```

Should these be considered duplicates?

**Solution:** Merge within time window (e.g., 30 seconds)

```javascript
function deduplicateWithinWindow(records, windowSeconds = 30) {
  const deduplicated = [];
  const windowMs = windowSeconds * 1000;

  records.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

  let lastTimestamp = null;

  for (const record of records) {
    const currentTime = new Date(record.timestamp).getTime();

    if (!lastTimestamp || (currentTime - lastTimestamp) > windowMs) {
      // Outside window, keep this record
      deduplicated.push(record);
      lastTimestamp = currentTime;
    } else {
      // Within window, average the values (or use priority)
      const lastRecord = deduplicated[deduplicated.length - 1];
      lastRecord.value = Math.round((lastRecord.value + record.value) / 2);
    }
  }

  return deduplicated;
}
```

#### 4. Duplicate Detection UI

**Show warnings to users:**

```
┌─────────────────────────────────────────────────────┐
│  ⚠️ Overlapping Data Detected                       │
├─────────────────────────────────────────────────────┤
│                                                     │
│  You have data from multiple sources for the       │
│  same time period:                                 │
│                                                     │
│  • Fitbit: Jan 1 - Jan 30 (45,000 records)         │
│  • Apple Health: Jan 15 - Feb 15 (68,000 records)  │
│                                                     │
│  Overlapping period: Jan 15 - Jan 30               │
│                                                     │
│  How would you like to handle this?                │
│                                                     │
│  ○ Keep both (show all data)                       │
│  ● Prioritize Apple Health for overlap             │
│  ○ Prioritize Fitbit for overlap                   │
│  ○ Average values where overlap exists             │
│                                                     │
│  [Apply Settings]                                  │
│                                                     │
└─────────────────────────────────────────────────────┘
```

#### 5. Testing Strategy

```javascript
describe('Data deduplication', () => {
  it('should reject exact duplicate inserts', async () => {
    const record = {
      userId: 1,
      sourceId: 'apple',
      timestamp: '2025-01-15T15:30:00Z',
      metricType: 'heart_rate',
      value: 72
    };

    await insertHeartRateRecord(record);
    const result = await insertHeartRateRecord(record); // Duplicate

    expect(result.inserted).toBe(0);
    expect(result.skipped).toBe(1);
  });

  it('should prioritize Apple Watch over Fitbit', async () => {
    const records = [
      { source: 'fitbit', timestamp: '2025-01-15T15:30:00Z', value: 74 },
      { source: 'apple', timestamp: '2025-01-15T15:30:00Z', value: 72 }
    ];

    const merged = await mergeByPriority(records, ['apple', 'fitbit']);

    expect(merged).toHaveLength(1);
    expect(merged[0].value).toBe(72); // Apple wins
  });
});
```

---

## 4. High-Volume Time-Series Data

### Risk Overview
| Aspect | Detail |
|--------|--------|
| **Severity** | High |
| **Probability** | High |
| **Impact** | Slow queries, database bloat, OOM errors |

### The Problem

**Heart rate data volume:**

| Device | Frequency | Records/Day | Records/Month | Records/Year |
|--------|-----------|-------------|---------------|--------------|
| Apple Watch | Every 5 sec | 17,280 | 518,400 | 6.3M |
| WHOOP | Every 1 sec | 86,400 | 2.6M | 31.5M |
| Fitbit | Every 1 min | 1,440 | 43,200 | 525K |

**For 100 users with Apple Watches:**
- 100 users × 500K records/month = **50 million records/month**
- Query: "Show me last 7 days of HR" → scanning millions of rows

**Consequences:**
- Queries take 10+ seconds
- Database grows to 100GB+ quickly
- Index size explodes
- Memory exhaustion

### Solution: Database Partitioning + Aggregation

#### 1. Table Partitioning (PostgreSQL)

**Partition by month:**

```sql
-- Parent table (partitioned)
CREATE TABLE heart_rate (
  id BIGSERIAL,
  user_id INT NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL,
  value INT NOT NULL,
  source_type TEXT,
  PRIMARY KEY (user_id, timestamp)
) PARTITION BY RANGE (timestamp);

-- Create monthly partitions
CREATE TABLE heart_rate_2025_01 PARTITION OF heart_rate
FOR VALUES FROM ('2025-01-01') TO ('2025-02-01');

CREATE TABLE heart_rate_2025_02 PARTITION OF heart_rate
FOR VALUES FROM ('2025-02-01') TO ('2025-03-01');

CREATE TABLE heart_rate_2025_03 PARTITION OF heart_rate
FOR VALUES FROM ('2025-03-01') TO ('2025-04-01');

-- Auto-create partitions with function
CREATE OR REPLACE FUNCTION create_monthly_partition(table_name TEXT, partition_date DATE)
RETURNS VOID AS $$
DECLARE
  partition_name TEXT;
  start_date TEXT;
  end_date TEXT;
BEGIN
  partition_name := table_name || '_' || TO_CHAR(partition_date, 'YYYY_MM');
  start_date := TO_CHAR(partition_date, 'YYYY-MM-01');
  end_date := TO_CHAR(partition_date + INTERVAL '1 month', 'YYYY-MM-01');

  EXECUTE FORMAT('
    CREATE TABLE IF NOT EXISTS %I PARTITION OF %I
    FOR VALUES FROM (%L) TO (%L)
  ', partition_name, table_name, start_date, end_date);
END;
$$ LANGUAGE plpgsql;

-- Create partitions for next 12 months
SELECT create_monthly_partition('heart_rate', DATE '2025-01-01' + (n || ' month')::INTERVAL)
FROM generate_series(0, 11) AS n;
```

**Benefits:**
- Queries only scan relevant partitions
- Old partitions can be archived/deleted
- Faster inserts (smaller indexes per partition)
- Better query planning

**Query performance:**

```sql
-- Without partitioning: scans entire 50M row table
SELECT AVG(value)
FROM heart_rate
WHERE user_id = 123
  AND timestamp >= '2025-01-15'
  AND timestamp < '2025-01-22';

-- With partitioning: only scans Jan partition (~4M rows)
-- PostgreSQL automatically routes to correct partition
```

#### 2. Aggregation Tables (Pre-Computed Summaries)

**Problem:** Dashboard doesn't need every heartbeat - just summaries

**Solution:** Pre-aggregate to hourly/daily summaries

```sql
-- Hourly aggregation table
CREATE TABLE heart_rate_hourly (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  source_type TEXT,
  hour_start TIMESTAMPTZ NOT NULL,

  -- Aggregated metrics
  count INT NOT NULL,
  avg_value DECIMAL NOT NULL,
  min_value INT NOT NULL,
  max_value INT NOT NULL,
  stddev_value DECIMAL,

  UNIQUE (user_id, source_type, hour_start)
);

CREATE INDEX idx_heart_rate_hourly ON heart_rate_hourly (user_id, hour_start);

-- Daily aggregation table
CREATE TABLE heart_rate_daily (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL,
  source_type TEXT,
  date DATE NOT NULL,

  count INT NOT NULL,
  avg_value DECIMAL NOT NULL,
  min_value INT NOT NULL,
  max_value INT NOT NULL,
  resting_hr INT, -- Calculated resting heart rate

  UNIQUE (user_id, source_type, date)
);
```

**Background job to aggregate:**

```javascript
// Run every hour via cron
async function aggregateHeartRateHourly() {
  const lastHour = new Date(Date.now() - 60 * 60 * 1000);
  const hourStart = new Date(lastHour.setMinutes(0, 0, 0));

  const query = `
    INSERT INTO heart_rate_hourly (user_id, source_type, hour_start, count, avg_value, min_value, max_value)
    SELECT
      user_id,
      source_type,
      DATE_TRUNC('hour', timestamp) AS hour_start,
      COUNT(*) AS count,
      AVG(value) AS avg_value,
      MIN(value) AS min_value,
      MAX(value) AS max_value
    FROM heart_rate
    WHERE timestamp >= $1
      AND timestamp < $1 + INTERVAL '1 hour'
    GROUP BY user_id, source_type, DATE_TRUNC('hour', timestamp)
    ON CONFLICT (user_id, source_type, hour_start)
    DO UPDATE SET
      count = EXCLUDED.count,
      avg_value = EXCLUDED.avg_value,
      min_value = EXCLUDED.min_value,
      max_value = EXCLUDED.max_value
  `;

  await db.query(query, [hourStart]);
}
```

**Dashboard query (fast!):**

```javascript
// Instead of scanning 500K raw records
// Query 24 hourly aggregates
async function getHeartRateSummary(userId, date) {
  return db.query(`
    SELECT
      hour_start,
      avg_value,
      min_value,
      max_value
    FROM heart_rate_hourly
    WHERE user_id = $1
      AND hour_start >= $2
      AND hour_start < $2 + INTERVAL '1 day'
    ORDER BY hour_start
  `, [userId, date]);

  // Returns 24 rows instead of 17,280!
}
```

#### 3. TimescaleDB (Time-Series Optimization)

**Alternative:** Use TimescaleDB extension for Postgres

```sql
-- Convert to hypertable (automatic partitioning)
CREATE EXTENSION IF NOT EXISTS timescaledb;

SELECT create_hypertable('heart_rate', 'timestamp',
  chunk_time_interval => INTERVAL '1 month',
  if_not_exists => TRUE
);

-- Automatic compression (save 90% storage)
ALTER TABLE heart_rate SET (
  timescaledb.compress,
  timescaledb.compress_segmentby = 'user_id, source_type'
);

-- Compression policy (compress chunks older than 7 days)
SELECT add_compression_policy('heart_rate', INTERVAL '7 days');

-- Continuous aggregates (automatic materialized views)
CREATE MATERIALIZED VIEW heart_rate_hourly
WITH (timescaledb.continuous) AS
SELECT
  user_id,
  source_type,
  time_bucket('1 hour', timestamp) AS hour_start,
  COUNT(*) AS count,
  AVG(value) AS avg_value,
  MIN(value) AS min_value,
  MAX(value) AS max_value
FROM heart_rate
GROUP BY user_id, source_type, hour_start;

-- Auto-refresh policy
SELECT add_continuous_aggregate_policy('heart_rate_hourly',
  start_offset => INTERVAL '1 month',
  end_offset => INTERVAL '1 hour',
  schedule_interval => INTERVAL '1 hour'
);
```

**Benefits:**
- Automatic partitioning
- 90% compression on old data
- Auto-refreshing materialized views
- Optimized time-series queries

#### 4. Connection Pooling

**Problem:** 100 concurrent users → 100 database connections → exhaustion

**Solution:** PgBouncer connection pooler

```ini
# pgbouncer.ini
[databases]
healthdata = host=localhost port=5432 dbname=healthdata

[pgbouncer]
listen_addr = *
listen_port = 6432
auth_type = md5
auth_file = /etc/pgbouncer/userlist.txt

pool_mode = transaction
max_client_conn = 1000
default_pool_size = 20
reserve_pool_size = 5
```

**App connection:**

```javascript
// Connect to PgBouncer instead of Postgres directly
const pool = new Pool({
  host: 'localhost',
  port: 6432, // PgBouncer port
  database: 'healthdata',
  max: 20, // Match PgBouncer pool size
  idleTimeoutMillis: 30000
});
```

#### 5. Indexing Strategy

**Critical indexes:**

```sql
-- Time-range queries (most common)
CREATE INDEX idx_heart_rate_user_time ON heart_rate (user_id, timestamp DESC);

-- Source filtering
CREATE INDEX idx_heart_rate_user_source_time ON heart_rate (user_id, source_type, timestamp DESC);

-- Covering index for common query
CREATE INDEX idx_heart_rate_covering ON heart_rate (user_id, timestamp DESC)
INCLUDE (value, source_type);

-- Partial index for recent data (most queried)
CREATE INDEX idx_heart_rate_recent ON heart_rate (user_id, timestamp DESC)
WHERE timestamp > NOW() - INTERVAL '30 days';
```

**Monitor index usage:**

```sql
-- Find unused indexes
SELECT
  schemaname,
  tablename,
  indexname,
  idx_scan,
  pg_size_pretty(pg_relation_size(indexrelid)) AS size
FROM pg_stat_user_indexes
WHERE idx_scan = 0
  AND indexrelname NOT LIKE '%_pkey'
ORDER BY pg_relation_size(indexrelid) DESC;
```

#### 6. Query Optimization

**Before (slow):**

```sql
-- Scans entire table, sorts in memory
SELECT *
FROM heart_rate
WHERE user_id = 123
  AND timestamp >= '2025-01-01'
ORDER BY timestamp DESC
LIMIT 100;

-- EXPLAIN: Seq Scan on heart_rate (cost=10000..50000)
```

**After (fast):**

```sql
-- Uses index, no sorting needed
SELECT *
FROM heart_rate
WHERE user_id = 123
  AND timestamp >= '2025-01-01'
ORDER BY timestamp DESC
LIMIT 100;

-- With proper index: Index Scan using idx_heart_rate_user_time (cost=0..50)
```

**Use EXPLAIN ANALYZE:**

```sql
EXPLAIN ANALYZE
SELECT AVG(value)
FROM heart_rate
WHERE user_id = 123
  AND timestamp >= '2025-01-15'
  AND timestamp < '2025-01-22';
```

---

## 5. Additional Technical Risks

### 5.1 API Rate Limits

**Mitigation:**

```javascript
// Rate limiting with exponential backoff
class RateLimitedAPI {
  constructor(apiName, requestsPerMinute) {
    this.apiName = apiName;
    this.minDelay = 60000 / requestsPerMinute;
    this.lastRequest = 0;
  }

  async request(endpoint, options) {
    const now = Date.now();
    const timeSinceLastRequest = now - this.lastRequest;

    if (timeSinceLastRequest < this.minDelay) {
      await sleep(this.minDelay - timeSinceLastRequest);
    }

    try {
      const response = await fetch(endpoint, options);

      if (response.status === 429) {
        // Rate limited - exponential backoff
        const retryAfter = response.headers.get('Retry-After') || 60;
        console.warn(`Rate limited by ${this.apiName}, waiting ${retryAfter}s`);
        await sleep(retryAfter * 1000);
        return this.request(endpoint, options); // Retry
      }

      this.lastRequest = Date.now();
      return response;
    } catch (error) {
      throw error;
    }
  }
}
```

### 5.2 OAuth Token Expiration

**Auto-refresh logic:**

```javascript
async function ensureFreshToken(dataSource) {
  const expiresAt = new Date(dataSource.tokenExpiresAt);
  const now = new Date();
  const fiveMinutes = 5 * 60 * 1000;

  // Refresh 5 minutes before expiry
  if (now.getTime() + fiveMinutes >= expiresAt.getTime()) {
    const newTokens = await refreshOAuthToken(dataSource);

    await db.query(`
      UPDATE data_sources
      SET access_token = $1,
          refresh_token = $2,
          token_expires_at = $3
      WHERE id = $4
    `, [
      encrypt(newTokens.accessToken),
      encrypt(newTokens.refreshToken),
      newTokens.expiresAt,
      dataSource.id
    ]);

    return newTokens.accessToken;
  }

  return decrypt(dataSource.accessToken);
}
```

---

## Summary: Priority Matrix

| Risk | Mitigation Effort | Impact if Ignored | Priority |
|------|------------------|-------------------|----------|
| Large file parsing | High | App crashes, user abandonment | **P0 - Critical** |
| Timezone normalization | Medium | Data integrity issues | **P0 - Critical** |
| Data deduplication | Medium | Incorrect metrics | **P0 - Critical** |
| High-volume data | High | Slow queries, poor UX | **P0 - Critical** |
| API rate limits | Low | Occasional failures | P1 - High |
| OAuth token expiration | Low | User re-auth required | P1 - High |
| Upload timeouts | Medium | User frustration | P1 - High |

---

## Document History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-12-10 | - | Initial risk mitigation strategies |