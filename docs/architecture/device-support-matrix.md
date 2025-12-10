# Device Support Matrix
## Wearable Data Collection Platform

**Version:** 1.0
**Last Updated:** December 10, 2025

---

## Overview

This document provides comprehensive details on all supported wearable devices, including connection methods, API documentation, data formats, and implementation notes.

---

## Device Support Summary

| Device | Connection Method | Priority | API Status | Implementation Status |
|--------|-------------------|----------|------------|-----------------------|
| **Fitbit** | OAuth 2.0 | High | ✅ Active | Milestone 3 |
| **Oura** | OAuth 2.0 | High | ✅ Active | Milestone 3 |
| **WHOOP** | OAuth 2.0 | High | ✅ Active | Milestone 3 |
| **Apple Watch/Health** | Manual Upload | High | N/A | Milestone 4 |
| **Garmin** | Manual Upload | High | N/A | Milestone 4 |
| **Samsung Health** | Manual Upload | Medium | N/A | Milestone 4 |
| **Polar** | Manual Upload | Medium | N/A | Milestone 4 |
| **Suunto** | Manual Upload | Low | N/A | Milestone 4 |

---

## OAuth-Connected Devices

### 1. Fitbit

#### Overview
- **Connection Method:** OAuth 2.0
- **API Version:** Web API v1 / v1.2
- **Rate Limits:** 150 requests/hour per user
- **Historical Data:** Up to 1 year

#### Developer Setup

**1. Register Application:**
- URL: https://dev.fitbit.com/apps/new
- Application Type: Personal
- OAuth 2.0 Application Type: Server
- Callback URL: `http://localhost:3001/api/v1/oauth/fitbit/callback` (dev)

**2. Required Credentials:**
```env
FITBIT_CLIENT_ID=your_client_id_here
FITBIT_CLIENT_SECRET=your_client_secret_here
FITBIT_REDIRECT_URI=http://localhost:3001/api/v1/oauth/fitbit/callback
```

**3. OAuth Scopes:**
- `activity`: Steps, calories, distance
- `heartrate`: Heart rate data
- `sleep`: Sleep sessions and stages
- `profile`: User info, timezone

#### API Endpoints

**Authorization URL:**
```
https://www.fitbit.com/oauth2/authorize?
  client_id={CLIENT_ID}&
  response_type=code&
  scope=activity heartrate sleep profile&
  redirect_uri={REDIRECT_URI}&
  state={STATE}
```

**Token Exchange:**
```http
POST https://api.fitbit.com/oauth2/token
Content-Type: application/x-www-form-urlencoded
Authorization: Basic {base64(client_id:client_secret)}

grant_type=authorization_code
&code={CODE}
&redirect_uri={REDIRECT_URI}
```

**Token Refresh:**
```http
POST https://api.fitbit.com/oauth2/token
Authorization: Basic {base64(client_id:client_secret)}

grant_type=refresh_token
&refresh_token={REFRESH_TOKEN}
```

#### Data Retrieval Endpoints

**Heart Rate (Intraday):**
```http
GET https://api.fitbit.com/1/user/-/activities/heart/date/{date}/1d/1min.json
Authorization: Bearer {ACCESS_TOKEN}
```

**Sleep:**
```http
GET https://api.fitbit.com/1.2/user/-/sleep/date/{date}.json
Authorization: Bearer {ACCESS_TOKEN}
```

**Activity Summary:**
```http
GET https://api.fitbit.com/1/user/-/activities/date/{date}.json
Authorization: Bearer {ACCESS_TOKEN}
```

**Steps (Intraday):**
```http
GET https://api.fitbit.com/1/user/-/activities/steps/date/{date}/1d/15min.json
Authorization: Bearer {ACCESS_TOKEN}
```

#### Data Format Examples

**Heart Rate Response:**
```json
{
  "activities-heart": [{
    "dateTime": "2025-12-10",
    "value": {
      "restingHeartRate": 58
    }
  }],
  "activities-heart-intraday": {
    "dataset": [
      {
        "time": "00:00:00",
        "value": 62
      },
      {
        "time": "00:01:00",
        "value": 61
      }
    ]
  }
}
```

**Sleep Response:**
```json
{
  "sleep": [{
    "dateOfSleep": "2025-12-10",
    "duration": 28800000,
    "startTime": "2025-12-09T23:00:00.000",
    "endTime": "2025-12-10T07:00:00.000",
    "efficiency": 92,
    "levels": {
      "summary": {
        "deep": { "minutes": 120 },
        "light": { "minutes": 260 },
        "rem": { "minutes": 90 },
        "wake": { "minutes": 40 }
      }
    }
  }]
}
```

#### Rate Limits & Best Practices

- **Rate Limit:** 150 requests/hour per user
- **Retry Logic:** Exponential backoff on 429 responses
- **Token Expiration:** Tokens expire after 8 hours, use refresh tokens
- **Intraday Data:** Requires "Personal" app type
- **Historical Pull:** Fetch last 30 days on initial connection

#### Implementation Notes

- Store `refresh_token` encrypted in database
- Implement automatic token refresh
- Handle rate limiting with queue system
- Map Fitbit sleep levels to unified schema:
  - `deep` → `deep_minutes`
  - `light` → `light_minutes`
  - `rem` → `rem_minutes`
  - `wake` → `awake_minutes`

---

### 2. Oura Ring

#### Overview
- **Connection Method:** OAuth 2.0
- **API Version:** v2
- **Rate Limits:** 5,000 requests/day
- **Historical Data:** Unlimited

#### Developer Setup

**1. Register Application:**
- URL: https://cloud.ouraring.com/oauth/applications
- Application Name: Wearable Data Platform
- Redirect URI: `http://localhost:3001/api/v1/oauth/oura/callback`

**2. Required Credentials:**
```env
OURA_CLIENT_ID=your_client_id_here
OURA_CLIENT_SECRET=your_client_secret_here
OURA_REDIRECT_URI=http://localhost:3001/api/v1/oauth/oura/callback
```

**3. OAuth Scopes:**
- `daily`: Daily activity, sleep, readiness
- `heartrate`: Heart rate data
- `personal`: User info

#### API Endpoints

**Authorization URL:**
```
https://cloud.ouraring.com/oauth/authorize?
  client_id={CLIENT_ID}&
  response_type=code&
  scope=daily heartrate personal&
  redirect_uri={REDIRECT_URI}&
  state={STATE}
```

**Token Exchange:**
```http
POST https://api.ouraring.com/oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code
&code={CODE}
&redirect_uri={REDIRECT_URI}
&client_id={CLIENT_ID}
&client_secret={CLIENT_SECRET}
```

#### Data Retrieval Endpoints

**Sleep:**
```http
GET https://api.ouraring.com/v2/usercollection/sleep?start_date=2025-11-10&end_date=2025-12-10
Authorization: Bearer {ACCESS_TOKEN}
```

**Readiness:**
```http
GET https://api.ouraring.com/v2/usercollection/daily_readiness?start_date=2025-11-10
Authorization: Bearer {ACCESS_TOKEN}
```

**Activity:**
```http
GET https://api.ouraring.com/v2/usercollection/daily_activity?start_date=2025-11-10
Authorization: Bearer {ACCESS_TOKEN}
```

**Heart Rate:**
```http
GET https://api.ouraring.com/v2/usercollection/heartrate?start_datetime=2025-12-10T00:00:00&end_datetime=2025-12-10T23:59:59
Authorization: Bearer {ACCESS_TOKEN}
```

#### Data Format Examples

**Sleep Response:**
```json
{
  "data": [{
    "id": "uuid",
    "day": "2025-12-10",
    "bedtime_start": "2025-12-09T23:00:00+00:00",
    "bedtime_end": "2025-12-10T07:30:00+00:00",
    "total_sleep_duration": 27000,
    "deep_sleep_duration": 7200,
    "light_sleep_duration": 15600,
    "rem_sleep_duration": 5400,
    "awake_time": 2400,
    "efficiency": 92,
    "hrv": {
      "average": 45
    }
  }]
}
```

**Heart Rate Response:**
```json
{
  "data": [{
    "bpm": 72,
    "source": "sleep",
    "timestamp": "2025-12-10T00:00:00+00:00"
  }]
}
```

#### Rate Limits & Best Practices

- **Rate Limit:** 5,000 requests/day (very generous)
- **Token Expiration:** Tokens valid for 24 hours
- **Pagination:** Use `next_token` for large datasets
- **Sleep Data:** Retrieved by day, not by sleep session

#### Implementation Notes

- Convert ISO 8601 timestamps to UTC
- Oura's HRV is RMSSD by default
- Readiness score is Oura-specific, store in metadata
- Sleep efficiency is provided directly

---

### 3. WHOOP

#### Overview
- **Connection Method:** OAuth 2.0
- **API Version:** v1
- **Rate Limits:** 100 requests/minute
- **Historical Data:** Unlimited

#### Developer Setup

**1. Register Application:**
- URL: https://developer.whoop.com/
- Request API access (approval required)
- Redirect URI: `http://localhost:3001/api/v1/oauth/whoop/callback`

**2. Required Credentials:**
```env
WHOOP_CLIENT_ID=your_client_id_here
WHOOP_CLIENT_SECRET=your_client_secret_here
WHOOP_REDIRECT_URI=http://localhost:3001/api/v1/oauth/whoop/callback
```

**3. OAuth Scopes:**
- `read:recovery`: Recovery scores
- `read:cycles`: Physiological cycles
- `read:sleep`: Sleep data
- `read:workout`: Workout data
- `read:profile`: User profile

#### API Endpoints

**Authorization URL:**
```
https://api.prod.whoop.com/oauth/oauth2/auth?
  client_id={CLIENT_ID}&
  response_type=code&
  scope=read:recovery read:cycles read:sleep read:workout read:profile&
  redirect_uri={REDIRECT_URI}&
  state={STATE}
```

**Token Exchange:**
```http
POST https://api.prod.whoop.com/oauth/oauth2/token
Content-Type: application/x-www-form-urlencoded

grant_type=authorization_code
&code={CODE}
&redirect_uri={REDIRECT_URI}
&client_id={CLIENT_ID}
&client_secret={CLIENT_SECRET}
```

#### Data Retrieval Endpoints

**Recovery:**
```http
GET https://api.prod.whoop.com/developer/v1/recovery?start=2025-11-10T00:00:00Z&end=2025-12-10T23:59:59Z
Authorization: Bearer {ACCESS_TOKEN}
```

**Sleep:**
```http
GET https://api.prod.whoop.com/developer/v1/activity/sleep?start=2025-11-10T00:00:00Z
Authorization: Bearer {ACCESS_TOKEN}
```

**Cycle (includes HR, HRV, strain):**
```http
GET https://api.prod.whoop.com/developer/v1/cycle?start=2025-11-10T00:00:00Z
Authorization: Bearer {ACCESS_TOKEN}
```

**Workout:**
```http
GET https://api.prod.whoop.com/developer/v1/activity/workout?start=2025-11-10T00:00:00Z
Authorization: Bearer {ACCESS_TOKEN}
```

#### Data Format Examples

**Recovery Response:**
```json
{
  "records": [{
    "cycle_id": 12345,
    "sleep_id": 67890,
    "user_id": 123,
    "created_at": "2025-12-10T08:00:00.000Z",
    "updated_at": "2025-12-10T08:00:00.000Z",
    "score_state": "SCORED",
    "score": {
      "user_calibrating": false,
      "recovery_score": 75,
      "resting_heart_rate": 58,
      "hrv_rmssd_milli": 45.2
    }
  }]
}
```

**Sleep Response:**
```json
{
  "records": [{
    "id": 67890,
    "user_id": 123,
    "created_at": "2025-12-10T07:30:00.000Z",
    "start": "2025-12-09T23:00:00.000Z",
    "end": "2025-12-10T07:30:00.000Z",
    "score_state": "SCORED",
    "score": {
      "stage_summary": {
        "total_in_bed_time_milli": 30600000,
        "total_awake_time_milli": 2400000,
        "total_light_sleep_time_milli": 15600000,
        "total_slow_wave_sleep_time_milli": 7200000,
        "total_rem_sleep_time_milli": 5400000,
        "sleep_efficiency": 0.922
      }
    }
  }]
}
```

#### Rate Limits & Best Practices

- **Rate Limit:** 100 requests/minute
- **Token Expiration:** Tokens expire after 30 days
- **Pagination:** Use `limit` and `offset` parameters
- **Cycles:** WHOOP's unique concept - 24-hour physiological periods

#### Implementation Notes

- Convert milliseconds to minutes for sleep stages
- WHOOP uses "slow wave sleep" instead of "deep sleep" - map accordingly
- Recovery score and strain score are WHOOP-specific
- HRV is provided as RMSSD in milliseconds

---

## Manual Upload Devices

### 4. Apple Health (Apple Watch / iPhone)

#### Overview
- **Connection Method:** Manual file upload
- **Export Format:** ZIP containing `export.xml`
- **File Size:** Can be 50MB - 500MB+ for longtime users
- **Data Coverage:** All HealthKit data types

#### Export Instructions for Users

**Step-by-step:**
1. Open **Health** app on iPhone
2. Tap **Profile** icon (top right)
3. Scroll down to **Export All Health Data**
4. Tap **Export**
5. Wait for export to complete (may take 1-5 minutes)
6. Save ZIP file and upload to platform

**Export Path:**
```
Health App → Profile → Export All Health Data → export.zip
```

#### File Structure

```
export.zip
├── export.xml          # Main data file (can be 100MB+)
├── export_cda.xml      # Clinical records (optional)
└── workout-routes/     # GPX files for outdoor workouts
    ├── route_2025-12-10.gpx
    └── ...
```

#### Data Format (export.xml)

**Structure:** XML with nested `<Record>` and `<Workout>` elements

**Sample Records:**
```xml
<?xml version="1.0" encoding="UTF-8"?>
<HealthData locale="en_US">
  <Record type="HKQuantityTypeIdentifierHeartRate"
          sourceName="Apple Watch"
          sourceVersion="10.2"
          device="&lt;&lt;Apple Watch Series 8&gt;&gt;"
          unit="count/min"
          creationDate="2025-12-10 10:30:00 -0500"
          startDate="2025-12-10 10:30:00 -0500"
          endDate="2025-12-10 10:30:00 -0500"
          value="72"/>

  <Record type="HKQuantityTypeIdentifierHeartRateVariabilitySDNN"
          sourceName="Apple Watch"
          unit="ms"
          creationDate="2025-12-10 06:00:00 -0500"
          startDate="2025-12-10 06:00:00 -0500"
          endDate="2025-12-10 06:00:00 -0500"
          value="45.2"/>

  <Record type="HKQuantityTypeIdentifierStepCount"
          sourceName="iPhone"
          unit="count"
          creationDate="2025-12-10 11:00:00 -0500"
          startDate="2025-12-10 10:00:00 -0500"
          endDate="2025-12-10 11:00:00 -0500"
          value="542"/>

  <Record type="HKCategoryTypeIdentifierSleepAnalysis"
          sourceName="Apple Watch"
          value="HKCategoryValueSleepAnalysisAsleepCore"
          creationDate="2025-12-10 07:30:00 -0500"
          startDate="2025-12-10 00:00:00 -0500"
          endDate="2025-12-10 07:30:00 -0500"/>

  <Workout workoutActivityType="HKWorkoutActivityTypeRunning"
           duration="60"
           durationUnit="min"
           totalDistance="8000"
           totalDistanceUnit="m"
           totalEnergyBurned="450"
           totalEnergyBurnedUnit="kcal"
           sourceName="Apple Watch"
           creationDate="2025-12-10 07:00:00 -0500"
           startDate="2025-12-10 06:00:00 -0500"
           endDate="2025-12-10 07:00:00 -0500"/>
</HealthData>
```

#### Key HealthKit Types to Parse

| HealthKit Type | Maps To | Notes |
|----------------|---------|-------|
| `HKQuantityTypeIdentifierHeartRate` | heart_rate | BPM |
| `HKQuantityTypeIdentifierHeartRateVariabilitySDNN` | hrv (sdnn) | ms |
| `HKQuantityTypeIdentifierStepCount` | steps | count |
| `HKCategoryTypeIdentifierSleepAnalysis` | sleep_sessions | Multiple records per session |
| `HKWorkout` | workouts | Activity sessions |
| `HKQuantityTypeIdentifierActiveEnergyBurned` | calories | kcal |

#### Implementation Notes

- **Streaming Parser:** Use SAX/streaming XML parser (not DOM) due to large file sizes
- **Timezone Handling:** Timestamps include timezone offset
- **Sleep Aggregation:** Sleep records are fragmented, must be aggregated by session
- **Duplicate Detection:** Check for existing data by timestamp + source
- **Memory Limits:** Process in chunks, don't load entire file into memory

#### Parsing Libraries

- **Node.js:** `fast-xml-parser` with streaming, or `sax-stream`
- **Python:** `lxml.etree.iterparse()` for streaming

---

### 5. Garmin

#### Overview
- **Connection Method:** Manual file upload
- **Export Format:** .FIT (Flexible and Interoperable Data Transfer)
- **File Size:** 100KB - 10MB per activity
- **Data Coverage:** Workouts, heart rate, GPS, power, cadence

#### Export Instructions for Users

**Step-by-step:**
1. Log into **Garmin Connect** (web or app)
2. Navigate to **Activities**
3. Select activity to export
4. Click **gear icon** → **Export Original**
5. Download `.FIT` file
6. Upload to platform

**Export Path:**
```
Garmin Connect → Activities → [Activity] → ⚙️ → Export Original → .FIT
```

#### File Format (.FIT)

**.FIT Structure:**
- Binary format developed by Garmin/ANT+
- Contains multiple messages: file_id, session, lap, record, etc.
- Highly efficient and compact

**Message Types:**
- `file_id`: File metadata
- `session`: Activity summary
- `lap`: Lap/split data
- `record`: Second-by-second data points (HR, GPS, cadence, power)
- `event`: Start/stop events
- `hrv`: HRV measurements

#### Data Fields

**Session Message:**
- `sport`: Activity type (running, cycling, etc.)
- `total_timer_time`: Duration in seconds
- `total_distance`: Distance in meters
- `total_calories`: Energy burned
- `avg_heart_rate`: Average HR
- `max_heart_rate`: Max HR

**Record Messages:**
- `timestamp`: Time of data point
- `position_lat`: Latitude (semicircles → degrees)
- `position_long`: Longitude (semicircles → degrees)
- `heart_rate`: BPM
- `altitude`: Meters
- `cadence`: Steps/min or RPM
- `power`: Watts (cycling)

#### Implementation Notes

- **Decoding:** Use FIT SDK or libraries like `fit-parser` (Node.js) or `fitdecode` (Python)
- **Coordinate Conversion:** Semicircles to decimal degrees: `degrees = semicircles * (180 / 2^31)`
- **Activity Mapping:** Map Garmin sport types to standardized activity names
- **GPS Handling:** Store in separate table due to volume

#### Parsing Libraries

- **Node.js:** `fit-parser`, `garmin-fit-parser`
- **Python:** `fitdecode`, `fitparse`

---

### 6. Samsung Health

#### Overview
- **Connection Method:** Manual file upload
- **Export Format:** ZIP containing multiple CSV files
- **File Size:** 10MB - 100MB
- **Data Coverage:** Steps, heart rate, sleep, stress, workouts

#### Export Instructions for Users

**Step-by-step:**
1. Open **Samsung Health** app
2. Tap **Profile** → **Settings** (gear icon)
3. Scroll to **Download personal data**
4. Tap **Download** → **Request download**
5. Wait for email with download link
6. Download ZIP file
7. Upload to platform

**Export Path:**
```
Samsung Health → Profile → Settings → Download personal data
```

#### File Structure

```
samsung_health_export.zip
├── com.samsung.health.heart_rate.csv
├── com.samsung.health.sleep.csv
├── com.samsung.health.step_count.csv
├── com.samsung.health.exercise.csv
├── com.samsung.health.stress.csv
└── ... (40+ CSV files)
```

#### CSV Format Examples

**Heart Rate CSV:**
```csv
com.samsung.health.heart_rate
start_time,end_time,time_offset,heart_rate,heart_beat_count,comment,binning_data,create_time,update_time,datauuid,deviceuuid,pkg_name
2025-12-10 10:30:00,2025-12-10 10:30:00,+00:00,72,1,,null,2025-12-10 10:30:00,2025-12-10 10:30:00,uuid1,uuid2,com.samsung.health
```

**Sleep CSV:**
```csv
com.samsung.health.sleep
start_time,end_time,time_offset,sleep_duration,sleep_efficiency,comment,create_time,update_time,datauuid,deviceuuid,pkg_name
2025-12-09 23:00:00,2025-12-10 07:30:00,+00:00,27000000,92.2,,2025-12-10 07:30:00,2025-12-10 07:30:00,uuid1,uuid2,com.samsung.health
```

**Steps CSV:**
```csv
com.samsung.health.step_count
start_time,end_time,time_offset,count,distance,calorie,speed,create_time,update_time,datauuid,deviceuuid,pkg_name
2025-12-10 10:00:00,2025-12-10 11:00:00,+00:00,542,400,25,4.5,2025-12-10 11:00:00,2025-12-10 11:00:00,uuid1,uuid2,com.samsung.health
```

#### Implementation Notes

- **Multiple CSVs:** Parse only relevant files (heart_rate, sleep, step_count, exercise)
- **Duration Conversion:** Samsung uses milliseconds, convert to minutes
- **Timezone:** `time_offset` field contains timezone
- **Stress Score:** Samsung-specific, store in metadata

#### Parsing Libraries

- **Node.js:** `csv-parser`, `papaparse`
- **Python:** `pandas`, `csv` module

---

### 7. Polar

#### Overview
- **Connection Method:** Manual file upload
- **Export Format:** CSV, TCX (Training Center XML), or GPX
- **File Size:** 100KB - 5MB per activity
- **Data Coverage:** Workouts, heart rate, training load

#### Export Instructions for Users

**Step-by-step:**
1. Log into **Polar Flow** (web)
2. Go to **Diary** or **Activities**
3. Select activity
4. Click **Export session** → **TCX** or **CSV**
5. Upload to platform

**Export Path:**
```
Polar Flow → Diary → [Activity] → Export session → TCX/CSV
```

#### File Formats

**TCX (preferred for workouts):**
```xml
<TrainingCenterDatabase>
  <Activities>
    <Activity Sport="Running">
      <Id>2025-12-10T06:00:00Z</Id>
      <Lap StartTime="2025-12-10T06:00:00Z">
        <TotalTimeSeconds>3600</TotalTimeSeconds>
        <DistanceMeters>8000</DistanceMeters>
        <Calories>450</Calories>
        <AverageHeartRateBpm><Value>145</Value></AverageHeartRateBpm>
        <MaximumHeartRateBpm><Value>172</Value></MaximumHeartRateBpm>
        <Track>
          <Trackpoint>
            <Time>2025-12-10T06:00:00Z</Time>
            <HeartRateBpm><Value>120</Value></HeartRateBpm>
          </Trackpoint>
        </Track>
      </Lap>
    </Activity>
  </Activities>
</TrainingCenterDatabase>
```

**CSV (for daily summaries):**
```csv
Date,Sport,Duration,Distance (km),Calories (kcal),Avg HR (bpm),Max HR (bpm)
2025-12-10,Running,01:00:00,8.0,450,145,172
```

#### Implementation Notes

- **TCX Parsing:** Use XML parser (same as Apple Health approach)
- **Heart Rate:** Extract from `<Trackpoint>` elements
- **GPS:** Available in TCX `<Position>` elements

#### Parsing Libraries

- **Node.js:** `tcx-js`, `fast-xml-parser`
- **Python:** `python-tcxparser`, `lxml`

---

### 8. Suunto

#### Overview
- **Connection Method:** Manual file upload
- **Export Format:** CSV, GPX
- **File Size:** Similar to Polar
- **Data Coverage:** Workouts, GPS, heart rate

#### Export Instructions

**Step-by-step:**
1. Open **Suunto App**
2. Select activity
3. Tap **Share** → **Export as GPX/CSV**
4. Upload to platform

#### Implementation Notes

- Very similar to Polar
- GPX format for GPS-enabled activities
- CSV for summary data

---

## API Registration Checklist

| Device | Registration URL | Approval Time | Notes |
|--------|------------------|---------------|-------|
| Fitbit | https://dev.fitbit.com/apps/new | Instant | Choose "Personal" type |
| Oura | https://cloud.ouraring.com/oauth/applications | Instant | Requires Oura account |
| WHOOP | https://developer.whoop.com/ | 1-2 weeks | Manual approval process |

---

## Rate Limit Summary

| Device | Rate Limit | Window | Mitigation |
|--------|------------|--------|------------|
| Fitbit | 150 requests | per hour per user | Queue system, backoff |
| Oura | 5,000 requests | per day | Very generous, no special handling |
| WHOOP | 100 requests | per minute | Queue system |

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2025-12-10 | Initial device matrix |
