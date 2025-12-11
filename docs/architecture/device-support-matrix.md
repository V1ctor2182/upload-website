# Device Support Matrix
## Wearable Data Collection Platform

**Version:** 1.1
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
| **Google Fit** | OAuth 2.0 | High | ✅ Active | Milestone 3 |
| **Apple Watch/Health** | Manual Upload | High | N/A | Milestone 4 |
| **Health Connect (Android)** | Manual Upload | High | N/A | Milestone 4 |
| **Garmin** | Manual Upload | High | N/A | Milestone 4 |
| **Samsung Health** | Manual Upload | Medium | N/A | Milestone 4 |
| **Xiaomi Mi Fitness** | Manual Upload | Medium | N/A | Milestone 4 |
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

### 4. Google Fit

#### Overview
- **Connection Method:** OAuth 2.0
- **API Version:** REST API v1
- **Rate Limits:** 1,000 requests/day (can request increase)
- **Historical Data:** Unlimited
- **Devices Supported:** Android phones, Wear OS watches (Pixel Watch, Galaxy Watch, TicWatch, etc.), third-party apps

#### Developer Setup

**1. Register Application:**
- URL: https://console.cloud.google.com/
- Create new project or use existing
- Enable **Google Fit API**
- Create OAuth 2.0 credentials (Web application)
- Add authorized redirect URI: `http://localhost:3001/api/v1/oauth/googlefit/callback`

**2. Required Credentials:**
```env
GOOGLE_FIT_CLIENT_ID=your_client_id_here.apps.googleusercontent.com
GOOGLE_FIT_CLIENT_SECRET=your_client_secret_here
GOOGLE_FIT_REDIRECT_URI=http://localhost:3001/api/v1/oauth/googlefit/callback
```

**3. OAuth Scopes:**
- `https://www.googleapis.com/auth/fitness.activity.read`: Steps, calories, distance
- `https://www.googleapis.com/auth/fitness.heart_rate.read`: Heart rate data
- `https://www.googleapis.com/auth/fitness.sleep.read`: Sleep sessions
- `https://www.googleapis.com/auth/fitness.body.read`: Weight, body metrics
- `https://www.googleapis.com/auth/fitness.location.read`: GPS/location data

#### API Endpoints

**Authorization URL:**
```
https://accounts.google.com/o/oauth2/v2/auth?
  client_id={CLIENT_ID}&
  redirect_uri={REDIRECT_URI}&
  response_type=code&
  scope=https://www.googleapis.com/auth/fitness.activity.read https://www.googleapis.com/auth/fitness.heart_rate.read https://www.googleapis.com/auth/fitness.sleep.read&
  access_type=offline&
  prompt=consent&
  state={STATE}
```

**Token Exchange:**
```http
POST https://oauth2.googleapis.com/token
Content-Type: application/x-www-form-urlencoded

code={CODE}
&client_id={CLIENT_ID}
&client_secret={CLIENT_SECRET}
&redirect_uri={REDIRECT_URI}
&grant_type=authorization_code
```

**Token Refresh:**
```http
POST https://oauth2.googleapis.com/token
Content-Type: application/x-www-form-urlencoded

refresh_token={REFRESH_TOKEN}
&client_id={CLIENT_ID}
&client_secret={CLIENT_SECRET}
&grant_type=refresh_token
```

#### Data Retrieval Endpoints

**Get Data Sources:**
```http
GET https://www.googleapis.com/fitness/v1/users/me/dataSources
Authorization: Bearer {ACCESS_TOKEN}
```

**Aggregated Data (Steps, Calories, Heart Rate):**
```http
POST https://www.googleapis.com/fitness/v1/users/me/dataset:aggregate
Authorization: Bearer {ACCESS_TOKEN}
Content-Type: application/json

{
  "aggregateBy": [
    {
      "dataTypeName": "com.google.step_count.delta"
    }
  ],
  "bucketByTime": { "durationMillis": 86400000 },
  "startTimeMillis": 1701388800000,
  "endTimeMillis": 1733011200000
}
```

**Heart Rate:**
```http
GET https://www.googleapis.com/fitness/v1/users/me/dataSources/derived:com.google.heart_rate.bpm:com.google.android.gms:merge_heart_rate_bpm/datasets/{startTimeNanos}-{endTimeNanos}
Authorization: Bearer {ACCESS_TOKEN}
```

**Sleep Sessions:**
```http
GET https://www.googleapis.com/fitness/v1/users/me/sessions?startTime={ISO8601}&endTime={ISO8601}&activityType=72
Authorization: Bearer {ACCESS_TOKEN}
```

#### Data Format Examples

**Steps Data Response:**
```json
{
  "bucket": [
    {
      "startTimeMillis": "1701388800000",
      "endTimeMillis": "1701475200000",
      "dataset": [
        {
          "dataSourceId": "derived:com.google.step_count.delta:...",
          "point": [
            {
              "startTimeNanos": "1701388800000000000",
              "endTimeNanos": "1701475200000000000",
              "dataTypeName": "com.google.step_count.delta",
              "value": [
                {
                  "intVal": 8542
                }
              ]
            }
          ]
        }
      ]
    }
  ]
}
```

**Heart Rate Response:**
```json
{
  "dataSourceId": "derived:com.google.heart_rate.bpm:...",
  "point": [
    {
      "startTimeNanos": "1701388800000000000",
      "endTimeNanos": "1701388860000000000",
      "dataTypeName": "com.google.heart_rate.bpm",
      "value": [
        {
          "fpVal": 72.0
        }
      ]
    }
  ]
}
```

**Sleep Session Response:**
```json
{
  "session": [
    {
      "id": "session_id",
      "name": "Sleep",
      "startTimeMillis": "1701388800000",
      "endTimeMillis": "1701418800000",
      "activeTimeMillis": "27000000",
      "activityType": 72,
      "application": {
        "packageName": "com.google.android.apps.fitness"
      }
    }
  ]
}
```

#### Data Type Names

| Google Fit Data Type | Maps To | Notes |
|---------------------|---------|-------|
| `com.google.step_count.delta` | steps | Step count |
| `com.google.heart_rate.bpm` | heart_rate | BPM (floating point) |
| `com.google.calories.expended` | calories | kcal |
| `com.google.distance.delta` | distance | Meters |
| `com.google.activity.segment` | workouts | Activity type + duration |
| `com.google.sleep.segment` | sleep_sessions | Sleep stages |
| `com.google.heart_rate.variability` | hrv | HRV (if available from device) |

#### Rate Limits & Best Practices

- **Rate Limit:** 1,000 requests/day (default quota)
- **Request Quota Increase:** Available through Google Cloud Console
- **Token Expiration:** Access tokens expire after 1 hour, use refresh tokens
- **Pagination:** Not required for most queries, data returned by time range
- **Nanosecond Timestamps:** Google Fit uses nanoseconds since epoch
- **Merged Data Sources:** Use "derived" data sources to get aggregated data from all sources

#### Implementation Notes

- **Timestamp Conversion:** Convert nanoseconds to milliseconds: `nanos / 1000000`
- **Wear OS Support:** Google Fit aggregates data from Wear OS watches automatically
- **Health Connect Migration:** Google is migrating to Health Connect on Android 14+
- **Sleep Stages:** Available from some devices, activity type 72 = sleep
- **Activity Types:** Use activity type codes (running=8, cycling=1, etc.)
- **Multiple Data Sources:** Merge data from phone sensors and connected devices
- **Consent Screen:** Users must approve all requested scopes

#### Wear OS Devices Covered

Google Fit aggregates data from:
- **Pixel Watch** (Google)
- **Galaxy Watch** (Samsung - can also sync via Samsung Health)
- **TicWatch** (Mobvoi)
- **Fossil Gen 6**
- **Suunto 7**
- Any Wear OS smartwatch that syncs to Google Fit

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

### 7. Health Connect (Android)

#### Overview
- **Connection Method:** Manual file upload (currently), Future OAuth API
- **Export Format:** JSON or ZIP containing multiple JSON files
- **File Size:** 10MB - 200MB depending on data history
- **Data Coverage:** Unified Android health data (aggregates from all Android health apps)
- **Devices Supported:** Android 14+ devices, aggregates data from Xiaomi, Samsung Health, Google Fit, and third-party apps

#### What is Health Connect?

**Health Connect** is Android's unified health and fitness data platform (like HealthKit for iOS). It:
- Aggregates data from all health apps on Android
- Provides a central storage for health data
- Available on Android 14+ (backward compatible to Android 9 via Play Store)
- Replaces/consolidates Google Fit as the primary Android health API
- Allows apps to read/write health data with user permission

**Key Advantage:** One Health Connect export can include data from Xiaomi Mi Fitness, Samsung Health, Google Fit, and other apps simultaneously.

#### Export Instructions for Users

**Step-by-step (Android 14+):**
1. Open **Settings** app on Android
2. Navigate to **Security & privacy** → **Health Connect**
3. Tap **Data and access**
4. Select **Export data**
5. Choose data types to export
6. Tap **Export** and wait for completion
7. Download the export file (ZIP or JSON)
8. Upload to platform

**Alternative (via Health Connect app from Play Store):**
1. Install **Health Connect** from Google Play Store (if not pre-installed)
2. Open **Health Connect** app
3. Tap **Settings** → **Export data**
4. Select data categories
5. Export and upload

**Export Path:**
```
Settings → Security & privacy → Health Connect → Data and access → Export data
```

#### File Structure

```
health_connect_export.zip
├── Steps.json
├── HeartRate.json
├── SleepSession.json
├── Distance.json
├── ActiveCaloriesBurned.json
├── ExerciseSession.json
└── ... (other data types)
```

#### Data Format (JSON)

**Steps Data Example:**
```json
{
  "dataType": "Steps",
  "records": [
    {
      "metadata": {
        "id": "uuid",
        "dataOrigin": "com.xiaomi.hm.health",
        "lastModifiedTime": "2025-12-10T10:00:00Z"
      },
      "startTime": "2025-12-10T10:00:00Z",
      "endTime": "2025-12-10T11:00:00Z",
      "count": 542
    }
  ]
}
```

**Heart Rate Data Example:**
```json
{
  "dataType": "HeartRate",
  "records": [
    {
      "metadata": {
        "id": "uuid",
        "dataOrigin": "com.samsung.health",
        "lastModifiedTime": "2025-12-10T10:30:00Z"
      },
      "time": "2025-12-10T10:30:00Z",
      "beatsPerMinute": 72,
      "measurementLocation": "WRIST"
    }
  ]
}
```

**Sleep Session Example:**
```json
{
  "dataType": "SleepSession",
  "records": [
    {
      "metadata": {
        "id": "uuid",
        "dataOrigin": "com.google.android.apps.fitness"
      },
      "startTime": "2025-12-09T23:00:00Z",
      "endTime": "2025-12-10T07:30:00Z",
      "title": "Sleep",
      "stages": [
        {
          "startTime": "2025-12-09T23:00:00Z",
          "endTime": "2025-12-10T01:00:00Z",
          "stage": "LIGHT"
        },
        {
          "startTime": "2025-12-10T01:00:00Z",
          "endTime": "2025-12-10T03:00:00Z",
          "stage": "DEEP"
        }
      ]
    }
  ]
}
```

#### Health Connect Data Types

| Health Connect Type | Maps To | Notes |
|--------------------|---------|-------|
| `Steps` | steps | Step count |
| `HeartRate` | heart_rate | BPM with measurement location |
| `HeartRateVariabilityRmssd` | hrv | RMSSD in milliseconds |
| `SleepSession` | sleep_sessions | Sleep with stages |
| `ActiveCaloriesBurned` | calories | Active calories |
| `TotalCaloriesBurned` | calories | Total daily calories |
| `Distance` | distance | Meters |
| `ExerciseSession` | workouts | Activity sessions |
| `Speed` | workout metrics | m/s |
| `OxygenSaturation` | metadata | SpO2 % |
| `RespiratoryRate` | metadata | Breaths per minute |

#### Data Origins (dataOrigin field)

Health Connect tracks which app contributed each data point:
- `com.xiaomi.hm.health` - Xiaomi Mi Fitness
- `com.samsung.health` - Samsung Health
- `com.google.android.apps.fitness` - Google Fit
- `com.fitbit.FitbitMobile` - Fitbit app
- `com.garmin.android.apps.connectmobile` - Garmin Connect

#### Implementation Notes

- **Multiple Sources:** One export can contain data from multiple apps - use `dataOrigin` to track source
- **Sleep Stages:** Map Health Connect stages (LIGHT, DEEP, REM, AWAKE, OUT_OF_BED, UNKNOWN) to unified schema
- **Timezone Handling:** All timestamps are ISO 8601 with timezone
- **JSON Parsing:** Use standard JSON parser, handle array of records per data type
- **Deduplication:** Multiple apps may report same data - deduplicate by timestamp and source priority
- **Future API:** Google is developing Health Connect API for direct OAuth access (similar to HealthKit)

#### Parsing Libraries

- **Node.js:** Native `JSON.parse()`, `adm-zip` for ZIP extraction
- **Python:** `json` module, `zipfile` module

#### Priority for MVP

**High Priority:** Health Connect is the **future of Android health data**. Supporting it means:
- Single export covers multiple Android devices (Xiaomi, Samsung, etc.)
- Simpler for Android users than exporting from each app separately
- Forward-compatible with Android's health platform direction

---

### 8. Xiaomi Mi Fitness

#### Overview
- **Connection Method:** Manual file upload
- **Export Format:** JSON or CSV
- **File Size:** 5MB - 50MB
- **Data Coverage:** Steps, heart rate, sleep, workouts (from Mi Band, Mi Watch)
- **Devices:** Mi Band 5/6/7/8, Mi Watch, Redmi Watch, Amazfit devices (older models)

#### Export Instructions for Users

**Note:** Xiaomi data is best accessed via **Health Connect** on Android 14+. Direct export from Mi Fitness is limited.

**Step-by-step (Mi Fitness app):**
1. Open **Mi Fitness** app (formerly Zepp Life/Mi Fit)
2. Tap **Profile** → **Settings**
3. Scroll to **Data privacy**
4. Tap **Export health data**
5. Select date range
6. Choose **Export as JSON** or **Export as CSV**
7. Wait for export to complete
8. Upload to platform

**Alternative (via Health Connect):**
If user has Android 14+, recommend using Health Connect export instead (includes Mi Fitness data automatically).

**Export Path:**
```
Mi Fitness → Profile → Settings → Data privacy → Export health data
```

#### Data Format (JSON)

**Activity Data Example:**
```json
{
  "exportVersion": "1.0",
  "exportDate": "2025-12-10",
  "data": {
    "steps": [
      {
        "date": "2025-12-10",
        "count": 8542,
        "distance": 6200,
        "calories": 320,
        "source": "Mi Band 7"
      }
    ],
    "heartRate": [
      {
        "timestamp": "2025-12-10T10:30:00+08:00",
        "value": 72,
        "type": "automatic"
      }
    ],
    "sleep": [
      {
        "startTime": "2025-12-09T23:00:00+08:00",
        "endTime": "2025-12-10T07:30:00+08:00",
        "deepSleep": 120,
        "lightSleep": 260,
        "remSleep": 90,
        "awake": 40,
        "score": 85
      }
    ]
  }
}
```

**CSV Format Example:**
```csv
date,steps,distance_m,calories,heart_rate_avg,sleep_hours
2025-12-10,8542,6200,320,68,7.5
2025-12-09,7234,5400,290,70,8.2
```

#### Xiaomi Device Support

| Device | Heart Rate | Sleep Tracking | GPS | Notes |
|--------|-----------|----------------|-----|-------|
| **Mi Band 8** | ✅ | ✅ | ❌ | Latest model, best sleep tracking |
| **Mi Band 7** | ✅ | ✅ | ❌ | Very popular, good battery |
| **Mi Band 6** | ✅ | ✅ | ❌ | Widely used |
| **Mi Watch** | ✅ | ✅ | ✅ | Full smartwatch, GPS tracking |
| **Redmi Watch 3** | ✅ | ✅ | ✅ | Budget GPS watch |
| **Amazfit (older)** | ✅ | ✅ | ✅ | Some models sync via Mi Fit |

#### Implementation Notes

- **Timezone:** Xiaomi typically uses Asia/Shanghai timezone (+08:00), convert to UTC
- **Sleep Score:** Xiaomi-specific score (0-100), store in metadata
- **Limited Export:** Direct export from Mi Fitness is less comprehensive than Health Connect
- **Recommend Health Connect:** For Android users, suggest Health Connect export instead
- **CSV vs JSON:** JSON export has more detailed data, prefer JSON if available
- **Amazfit Migration:** Newer Amazfit devices use Zepp app (separate ecosystem)

#### Data Mapping

| Mi Fitness Field | Maps To | Conversion |
|------------------|---------|------------|
| `steps.count` | steps | Direct |
| `heartRate.value` | heart_rate | Direct (BPM) |
| `sleep.deepSleep` | deep_minutes | Minutes |
| `sleep.lightSleep` | light_minutes | Minutes |
| `sleep.remSleep` | rem_minutes | Minutes (if available) |
| `sleep.awake` | awake_minutes | Minutes |
| `sleep.score` | metadata | Xiaomi sleep score |
| `workout.type` | workouts.type | Map activity type codes |

#### Parsing Libraries

- **Node.js:** Native `JSON.parse()`, `csv-parser` for CSV
- **Python:** `json`, `pandas` for CSV

#### Priority for MVP

**Medium Priority:**
- Large user base globally (especially Asia)
- However, **Health Connect provides better Xiaomi data access**
- Consider deprioritizing direct Mi Fitness export in favor of Health Connect support

---

### 9. Polar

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

### 10. Suunto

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
| Google Fit | https://console.cloud.google.com/ | Instant | Enable Google Fit API, create OAuth credentials |

---

## Rate Limit Summary

| Device | Rate Limit | Window | Mitigation |
|--------|------------|--------|------------|
| Fitbit | 150 requests | per hour per user | Queue system, backoff |
| Oura | 5,000 requests | per day | Very generous, no special handling |
| WHOOP | 100 requests | per minute | Queue system |
| Google Fit | 1,000 requests | per day | Can request quota increase via Google Cloud Console |

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2025-12-10 | Initial device matrix |
| 1.1 | 2025-12-10 | Added Google Fit, Health Connect, Xiaomi Mi Fitness |
