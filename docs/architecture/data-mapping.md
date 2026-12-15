# Data Mapping Reference

## Wearable Data Collection Platform

**Version:** 3.1
**Last Updated:** February 18, 2026

---

## Overview

All wearable health data enters the system through one of three paths and is normalized into six database tables.

### Data Ingestion Paths

| Path | Method | Trigger | Providers |
|------|--------|---------|-----------|
| **Manual Upload** | File parser | User uploads file | Apple Health, Garmin, Samsung, Health Connect, Xiaomi, Polar/Suunto |
| **Direct OAuth** | REST API polling | Manual sync or scheduler | Fitbit, Oura, WHOOP, Google Fit |
| **Terra** | Webhook push | Real-time from Terra | Garmin, Polar, Withings, Suunto, Samsung, Xiaomi, + 500 more |

### Target Database Tables

| Table | Key Fields | Description |
|-------|-----------|-------------|
| `heart_rate` | timestamp, value (bpm), resting_hr | Individual HR samples |
| `hrv` | timestamp, rmssd, sdnn | Heart rate variability metrics |
| `sleep_sessions` | start_time, end_time, deep/light/rem/awake minutes, efficiency, score | Complete sleep records |
| `steps` | date, hour (optional), count | Daily or hourly step counts |
| `workouts` | start_time, end_time, type, calories, distance, avg/max HR, details JSONB, route JSONB | Exercise sessions |
| `biometrics` | timestamp, metric_type, value, unit | SpO2, temperature, weight, body fat, BMI, blood pressure, glucose, respiratory rate, VO2 max |

---

## Per-Device Mappings

### 1. Apple Health

| | |
|---|---|
| **Connection** | Upload only |
| **File Format** | ZIP containing `export.xml` (Apple Health XML) |
| **Parser** | `backend/src/parsers/appleHealth.ts` |
| **Batch Size** | 1,000 records at a time |

#### Heart Rate

| Source Field | Target Column | Conversion |
|---|---|---|
| `Record[@type=HKQuantityTypeIdentifierHeartRate]/@startDate` | `heart_rate.timestamp` | ISO 8601 string |
| `Record/@value` | `heart_rate.value` | Float parsed to integer (bpm) |
| — | `heart_rate.resting_hr` | Always `false` |

#### HRV

| Source Field | Target Column | Conversion |
|---|---|---|
| `Record[@type=HKQuantityTypeIdentifierHeartRateVariabilitySDNN]/@startDate` | `hrv.timestamp` | ISO 8601 |
| `Record/@value` | `hrv.sdnn` | Float (ms) |
| — | `hrv.hrv_metric_type` | `'sdnn'` |

#### Sleep

Apple stores sleep as **multiple small fragments** that must be aggregated.

| Source Field | Target Column | Conversion |
|---|---|---|
| `Record[@type=HKCategoryTypeIdentifierSleepAnalysis]/@startDate` | `sleep_sessions.start_time` | Earliest fragment per date group |
| `Record/@endDate` | `sleep_sessions.end_time` | Latest fragment per date group |
| Calculated | `sleep_sessions.duration_minutes` | `(end - start) / 60000` |
| Fragments with value `AsleepDeep` | `sleep_sessions.deep_minutes` | Sum of fragment durations |
| Fragments with value `AsleepCore` | `sleep_sessions.light_minutes` | Sum of fragment durations |
| Fragments with value `AsleepREM` | `sleep_sessions.rem_minutes` | Sum of fragment durations |
| Fragments with value `Awake` | `sleep_sessions.awake_minutes` | Sum of fragment durations |
| Calculated | `sleep_sessions.efficiency_percent` | `(deep + light + rem) / duration * 100` |

#### Steps

| Source Field | Target Column | Conversion |
|---|---|---|
| `Record[@type=HKQuantityTypeIdentifierStepCount]/@startDate` | `steps.date` | Extract date portion |
| `Record/@startDate` | `steps.hour` | Extract hour if duration <= 1 hour, else `NULL` |
| `Record/@value` | `steps.count` | Integer |

#### Workouts

| Source Field | Target Column | Conversion |
|---|---|---|
| `Workout/@startDate` | `workouts.start_time` | ISO 8601 |
| `Workout/@endDate` | `workouts.end_time` | ISO 8601 |
| `Workout/@duration` | `workouts.duration_minutes` | Seconds / 60 |
| `Workout/@workoutActivityType` | `workouts.type` | See type map below |
| `Workout/@totalEnergyBurned` | `workouts.calories_burned` | Float to integer (kcal) |
| `Workout/@totalDistance` | `workouts.distance_meters` | km * 1000 or direct meters |

**Workout Type Map:**

| Apple Type | Stored As |
|---|---|
| `HKWorkoutActivityTypeRunning` | `running` |
| `HKWorkoutActivityTypeCycling` | `cycling` |
| `HKWorkoutActivityTypeWalking` | `walking` |
| `HKWorkoutActivityTypeSwimming` | `swimming` |
| `HKWorkoutActivityTypeYoga` | `yoga` |
| `HKWorkoutActivityTypeStrengthTraining` | `strength` |
| `HKWorkoutActivityTypeHIIT` | `hiit` |
| `HKWorkoutActivityTypeFunctionalStrengthTraining` | `functional_training` |
| All others | `other` |

#### Biometrics

Apple Health extracts 10 biometric types into the `biometrics` table:

| Source Field | metric_type | Unit | Conversion |
|---|---|---|---|
| `Record[@type=HKQuantityTypeIdentifierOxygenSaturation]/@value` | `spo2` | % | value * 100 (stored as 0-1) |
| `Record[@type=HKQuantityTypeIdentifierBodyTemperature]/@value` | `temperature` | celsius | Direct |
| `Record[@type=HKQuantityTypeIdentifierBodyMass]/@value` | `weight` | kg | Direct |
| `Record[@type=HKQuantityTypeIdentifierBodyFatPercentage]/@value` | `body_fat_percent` | % | value * 100 |
| `Record[@type=HKQuantityTypeIdentifierBodyMassIndex]/@value` | `bmi` | kg/m2 | Direct |
| `Record[@type=HKQuantityTypeIdentifierBloodPressureSystolic]/@value` | `blood_pressure_systolic` | mmHg | Direct |
| `Record[@type=HKQuantityTypeIdentifierBloodPressureDiastolic]/@value` | `blood_pressure_diastolic` | mmHg | Direct |
| `Record[@type=HKQuantityTypeIdentifierBloodGlucose]/@value` | `blood_glucose` | mg/dL | Direct |
| `Record[@type=HKQuantityTypeIdentifierRespiratoryRate]/@value` | `respiratory_rate` | breaths/min | Direct |
| `Record[@type=HKQuantityTypeIdentifierVO2Max]/@value` | `vo2_max` | mL/kg/min | Direct |

---

### 2. Fitbit

| | |
|---|---|
| **Connection** | Direct OAuth + Upload |
| **OAuth Scopes** | `activity heartrate sleep profile weight oxygen_saturation` |
| **API Base** | `https://api.fitbit.com` |
| **Provider** | `backend/src/providers/fitbit.ts` |
| **Historical Fetch** | 30 days on first connect |
| **Ongoing Sync** | Polling, from `last_sync_at` (default 7 days back) |

#### Heart Rate

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/1/user/-/activities/heart/date/{date}/1d/1min.json` | `activities-heart-intraday.dataset[].time` | `heart_rate.timestamp` | Combine date + time string |
| | `activities-heart-intraday.dataset[].value` | `heart_rate.value` | Integer (bpm) |
| | `activities-heart[0].value.restingHeartRate` | `heart_rate.value` (resting) | Integer, `resting_hr = true` |

#### Sleep

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/1.2/user/-/sleep/date/{date}.json` | `sleep[].startTime` | `sleep_sessions.start_time` | ISO 8601 |
| | `sleep[].endTime` | `sleep_sessions.end_time` | ISO 8601 |
| | `sleep[].duration` | `sleep_sessions.duration_minutes` | **ms / 60,000** |
| | `sleep[].levels.summary.deep.minutes` | `sleep_sessions.deep_minutes` | Direct (already minutes) |
| | `sleep[].levels.summary.light.minutes` | `sleep_sessions.light_minutes` | Direct |
| | `sleep[].levels.summary.rem.minutes` | `sleep_sessions.rem_minutes` | Direct |
| | `sleep[].levels.summary.wake.minutes` | `sleep_sessions.awake_minutes` | Direct |
| | `sleep[].efficiency` | `sleep_sessions.efficiency_percent` | Direct (0-100) |

#### Steps

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/1/user/-/activities/date/{date}.json` | `summary.steps` | `steps.count` | Integer, daily total |
| | — | `steps.date` | From request date |
| | — | `steps.hour` | `NULL` (daily only) |

#### Workouts

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/1/user/-/activities/list.json` | `activities[].startTime` | `workouts.start_time` | ISO 8601 |
| | `activities[].duration` | `workouts.duration_minutes` | **ms / 60,000** |
| | `activities[].activityName` | `workouts.type` | Lowercase |
| | `activities[].calories` | `workouts.calories_burned` | Integer |
| | `activities[].distance` | `workouts.distance_meters` | **miles × 1609.34** |
| | `activities[].averageHeartRate` | `workouts.avg_heart_rate` | Integer |
| | `activities[].elevationGain` | `workouts.elevation_gain` | Meters |

#### Body Composition (Biometrics)

| Source Endpoint | Source Field | Target Table | metric_type | Conversion |
|---|---|---|---|---|
| `/1/user/-/body/log/weight/date/{date}.json` | `weight[].weight` | `biometrics` | `weight` | kg |
| | `weight[].bmi` | `biometrics` | `bmi` | Direct |
| | `weight[].fat` | `biometrics` | `body_fat_percent` | Direct (%) |

#### SpO2

| Source Endpoint | Source Field | Target Table | metric_type | Conversion |
|---|---|---|---|---|
| `/1/user/-/spo2/date/{date}.json` | `value` | `biometrics` | `spo2` | Direct (%) |

---

### 3. Garmin

| | |
|---|---|
| **Connection** | Upload (direct) or Terra (OAuth via widget) |
| **File Format** | Binary `.FIT` files |
| **Parser** | `backend/src/parsers/garmin.ts` |
| **FIT Library** | `fit-file-parser` (speed: km/h, length: km, temp: celsius) |

#### Heart Rate (from upload)

| Source Field | Target Column | Conversion |
|---|---|---|
| `records[].timestamp` | `heart_rate.timestamp` | FIT binary → Date |
| `records[].heart_rate` | `heart_rate.value` | Integer (bpm) |

#### Workouts (from upload)

| Source Field | Target Column | Conversion |
|---|---|---|
| `sessions[].start_time` | `workouts.start_time` | FIT binary → Date |
| `sessions[].start_time + total_timer_time` | `workouts.end_time` | **start + seconds** |
| `sessions[].total_timer_time` | `workouts.duration_minutes` | **seconds / 60** |
| `sessions[].sport` | `workouts.type` | See type map below |
| `sessions[].total_calories` | `workouts.calories_burned` | Integer (kcal) |
| `sessions[].total_distance` | `workouts.distance_meters` | **km * 1000** |
| `sessions[].avg_heart_rate` | `workouts.avg_heart_rate` | Integer (bpm) |
| `sessions[].max_heart_rate` | `workouts.max_heart_rate` | Integer (bpm) |
| `sessions[].total_ascent` | `workouts.elevation_gain` | Meters |

#### Workout Details (JSONB)

| Source Field | Target Column | Notes |
|---|---|---|
| `sessions[].avg_cadence` | `workouts.details → avg_cadence` | Running/cycling RPM |
| `sessions[].max_cadence` | `workouts.details → max_cadence` | Peak RPM |
| `sessions[].avg_power` | `workouts.details → avg_power_watts` | Cycling power (watts) |
| `sessions[].max_power` | `workouts.details → max_power_watts` | Peak power |
| `sessions[].normalized_power` | `workouts.details → normalized_power` | NP (watts) |
| `sessions[].total_strokes` | `workouts.details → total_strokes` | Swimming |
| `sessions[].avg_stroke_count` | `workouts.details → avg_swolf` | SWOLF score |
| `sessions[].pool_length` | `workouts.details → pool_length_meters` | Pool swimming |
| `sessions[].training_effect` | `workouts.details → training_effect` | Garmin TE |
| `laps[]` | `workouts.details → laps` | Array: [{distance, duration, avg_hr, max_hr, calories}] |
| `records[].position_lat/position_long` | `workouts.route` | JSONB array: [{lat, lng, altitude, timestamp}] |

**Workout Type Map:**

| Garmin Sport | Stored As |
|---|---|
| `running` | `running` |
| `cycling` | `cycling` |
| `walking` | `walking` |
| `swimming` | `swimming` |
| `fitness_equipment` | `gym` |
| `training` | `training` |
| `generic` / others | `other` |

---

### 4. Google Fit

| | |
|---|---|
| **Connection** | Direct OAuth only |
| **OAuth Scopes** | `fitness.activity.read`, `fitness.heart_rate.read`, `fitness.sleep.read` |
| **API Base** | `https://www.googleapis.com/fitness/v1` |
| **Provider** | `backend/src/providers/googlefit.ts` |
| **Historical Fetch** | 30 days on first connect |
| **Ongoing Sync** | Polling, last 24 hours |

#### Heart Rate

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| GET `dataSources/.../datasets/{start}-{end}` | `point[].startTimeNanos` | `heart_rate.timestamp` | **nanoseconds / 1,000,000** → ms → Date |
| | `point[].value[0].fpVal` | `heart_rate.value` | Float → integer (bpm) |

#### Sleep

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| GET `sessions?activityType=72` | `session[].startTimeMillis` | `sleep_sessions.start_time` | ms → Date |
| | `session[].endTimeMillis` | `sleep_sessions.end_time` | ms → Date |
| | `session[].activeTimeMillis` | `sleep_sessions.duration_minutes` | **ms / 60,000** |
| POST `dataset:aggregate` (`com.google.sleep.segment`) | `point[].value[0].intVal = 5` | `sleep_sessions.deep_minutes` | **nanos → ms → minutes** |
| | `point[].value[0].intVal = 4` | `sleep_sessions.light_minutes` | **nanos → ms → minutes** |
| | `point[].value[0].intVal = 6` | `sleep_sessions.rem_minutes` | **nanos → ms → minutes** |
| | `point[].value[0].intVal = 1` | `sleep_sessions.awake_minutes` | **nanos → ms → minutes** |
| | Calculated | `sleep_sessions.efficiency_percent` | `(deep + light + rem) / duration * 100` |

> Sleep stages extracted via `com.google.sleep.segment` aggregate API. Segment type codes: 1=awake, 4=light, 5=deep, 6=REM.

#### Steps

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| POST `dataset:aggregate` (86,400,000ms buckets) | `bucket[].dataset[].point[].value[0].intVal` | `steps.count` | Integer, daily total |
| | `bucket[].startTimeMillis` | `steps.date` | ms → Date → extract date |

#### Workouts

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| GET `sessions` (non-sleep activity types) | `session[].startTimeMillis` | `workouts.start_time` | ms → Date |
| | `session[].endTimeMillis` | `workouts.end_time` | ms → Date |
| | `session[].activeTimeMillis` | `workouts.duration_minutes` | **ms / 60,000** |
| | `session[].activityType` | `workouts.type` | Map activity code to name |

---

### 5. Health Connect (Android)

| | |
|---|---|
| **Connection** | Upload only |
| **File Format** | ZIP containing JSON files per data type |
| **Parser** | `backend/src/parsers/healthConnect.ts` |

#### Heart Rate

| Source Field | Target Column | Conversion |
|---|---|---|
| `HeartRate[].time` | `heart_rate.timestamp` | ISO 8601 |
| `HeartRate[].beatsPerMinute` | `heart_rate.value` | Integer (bpm) |

#### HRV

| Source Field | Target Column | Conversion |
|---|---|---|
| `HeartRateVariabilityRmssd[].time` | `hrv.timestamp` | ISO 8601 |
| `HeartRateVariabilityRmssd[].heartRateVariabilityMillis` | `hrv.rmssd` | Float (ms) |

#### Sleep

| Source Field | Target Column | Conversion |
|---|---|---|
| `SleepSession[].startTime` | `sleep_sessions.start_time` | ISO 8601 |
| `SleepSession[].endTime` | `sleep_sessions.end_time` | ISO 8601 |
| Calculated | `sleep_sessions.duration_minutes` | `(end - start) / 60000` |
| `stages[type=DEEP]` duration | `sleep_sessions.deep_minutes` | Sum durations / 60000 |
| `stages[type=LIGHT]` duration | `sleep_sessions.light_minutes` | Sum durations / 60000 |
| `stages[type=REM]` duration | `sleep_sessions.rem_minutes` | Sum durations / 60000 |
| `stages[type=AWAKE]` duration | `sleep_sessions.awake_minutes` | Sum durations / 60000 |
| Calculated | `sleep_sessions.efficiency_percent` | `(deep + light + rem) / duration * 100` |

#### Steps

| Source Field | Target Column | Conversion |
|---|---|---|
| `Steps[].startTime` | `steps.date` | Extract date |
| `Steps[].count` | `steps.count` | Integer |

#### Workouts

| Source Field | Target Column | Conversion |
|---|---|---|
| `ExerciseSession[].startTime` | `workouts.start_time` | ISO 8601 |
| `ExerciseSession[].endTime` | `workouts.end_time` | ISO 8601 |
| Calculated | `workouts.duration_minutes` | `(end - start) / 60000` |
| `ExerciseSession[].exerciseType` | `workouts.type` | Lowercase |

#### Biometrics

| Source Field | Target Table | metric_type | Conversion |
|---|---|---|---|
| `OxygenSaturation[].percentage` | `biometrics` | `spo2` | Direct (%) |
| `Weight[].weight.inKilograms` | `biometrics` | `weight` | Direct (kg) |
| `BodyTemperature[].temperature.inCelsius` | `biometrics` | `temperature` | Direct (celsius) |
| `BodyFat[].percentage` | `biometrics` | `body_fat_percent` | Direct (%) |

---

### 6. Oura Ring

| | |
|---|---|
| **Connection** | Direct OAuth + Upload |
| **OAuth Scopes** | `daily heartrate personal` |
| **API Base** | `https://api.ouraring.com/v2` |
| **Provider** | `backend/src/providers/oura.ts` |
| **Historical Fetch** | 30 days on first connect |
| **Ongoing Sync** | Polling, from `last_sync_at` (default 7 days back) |

#### Heart Rate

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/usercollection/heartrate` | `data[].timestamp` | `heart_rate.timestamp` | ISO 8601 |
| | `data[].bpm` | `heart_rate.value` | Integer |

#### HRV

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/usercollection/sleep` | `data[].hrv.average` | `hrv.rmssd` | Float (ms), from sleep session |

#### Sleep

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/usercollection/sleep` | `data[].bedtime_start` | `sleep_sessions.start_time` | ISO 8601 |
| | `data[].bedtime_end` | `sleep_sessions.end_time` | ISO 8601 |
| | `data[].total_sleep_duration` | `sleep_sessions.duration_minutes` | **seconds / 60** |
| | `data[].deep_sleep_duration` | `sleep_sessions.deep_minutes` | **seconds / 60** |
| | `data[].light_sleep_duration` | `sleep_sessions.light_minutes` | **seconds / 60** |
| | `data[].rem_sleep_duration` | `sleep_sessions.rem_minutes` | **seconds / 60** |
| | `data[].awake_time` | `sleep_sessions.awake_minutes` | **seconds / 60** |
| | `data[].efficiency` | `sleep_sessions.efficiency_percent` | Direct (0-100) |

#### Steps

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/usercollection/daily_activity` | `data[].day` | `steps.date` | Date string |
| | `data[].steps` | `steps.count` | Integer |

#### Workouts

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/usercollection/workout` | `data[].start_datetime` | `workouts.start_time` | ISO 8601 |
| | `data[].end_datetime` | `workouts.end_time` | ISO 8601 |
| | Calculated | `workouts.duration_minutes` | `(end - start) / 60000` |
| | `data[].activity` | `workouts.type` | Lowercase |
| | `data[].calories` | `workouts.calories_burned` | Integer (kcal) |
| | `data[].distance` | `workouts.distance_meters` | Direct (meters) |

---

### 7. Polar / Suunto

| | |
|---|---|
| **Connection** | Upload (direct) or Terra (OAuth via widget) |
| **File Formats** | TCX (Training Center XML), CSV |
| **Parser** | `backend/src/parsers/polarSuunto.ts` |

#### Heart Rate (from TCX upload)

| Source Field | Target Column | Conversion |
|---|---|---|
| `Activity/Lap/Track/Trackpoint/Time` | `heart_rate.timestamp` | ISO 8601 |
| `Activity/Lap/Track/Trackpoint/HeartRateBpm/Value` | `heart_rate.value` | Integer (bpm) |

#### Workouts (from TCX upload)

| Source Field | Target Column | Conversion |
|---|---|---|
| `Activity/Lap/StartTime` | `workouts.start_time` | ISO 8601 |
| Calculated | `workouts.end_time` | `start + TotalTimeSeconds` |
| `Activity/Lap/TotalTimeSeconds` | `workouts.duration_minutes` | **seconds / 60** |
| `Activity/@Sport` | `workouts.type` | Lowercase |
| `Activity/Lap/Calories` | `workouts.calories_burned` | Integer (kcal) |
| `Activity/Lap/DistanceMeters` | `workouts.distance_meters` | Direct (meters) |
| `Activity/Lap/AverageHeartRateBpm/Value` | `workouts.avg_heart_rate` | Integer |
| `Activity/Lap/MaximumHeartRateBpm/Value` | `workouts.max_heart_rate` | Integer |

#### Workouts (from CSV upload)

| Source Column | Target Column | Conversion |
|---|---|---|
| `Date` | `workouts.start_time` | Date string |
| `Duration` (HH:MM) | `workouts.duration_minutes` | `hours * 60 + minutes` |
| `Sport` | `workouts.type` | Lowercase |
| `Distance (km)` | `workouts.distance_meters` | **km * 1000** |
| `Calories (kcal)` | `workouts.calories_burned` | Integer |
| `Avg HR (bpm)` | `workouts.avg_heart_rate` | Integer |
| `Max HR (bpm)` | `workouts.max_heart_rate` | Integer |

---

### 8. Samsung Health

| | |
|---|---|
| **Connection** | Upload (direct) or Terra (OAuth via widget) |
| **File Format** | ZIP containing CSV files per data type |
| **Parser** | `backend/src/parsers/samsung.ts` |

#### Heart Rate

| CSV File | Source Column | Target Column | Conversion |
|---|---|---|---|
| `heart_rate_*.csv` | `start_time` | `heart_rate.timestamp` | ISO 8601 |
| | `heart_rate` | `heart_rate.value` | Integer (bpm) |

#### Sleep

| CSV File | Source Column | Target Column | Conversion |
|---|---|---|---|
| `sleep_*.csv` | `start_time` | `sleep_sessions.start_time` | ISO 8601 |
| | `end_time` | `sleep_sessions.end_time` | ISO 8601 |
| | `sleep_duration` | `sleep_sessions.duration_minutes` | **ms / 60,000** |
| | `sleep_efficiency` | `sleep_sessions.efficiency_percent` | Direct (%) |
| `sleep_*.csv` | `deep_sleep_duration` | `sleep_sessions.deep_minutes` | **ms / 60,000** |
| | `light_sleep_duration` | `sleep_sessions.light_minutes` | **ms / 60,000** |
| | `rem_sleep_duration` | `sleep_sessions.rem_minutes` | **ms / 60,000** |
| | `awake_duration` | `sleep_sessions.awake_minutes` | **ms / 60,000** |

#### Steps

| CSV File | Source Column | Target Column | Conversion |
|---|---|---|---|
| `step_count_*.csv` | `start_time` | `steps.date` | Extract date |
| | `start_time` → `end_time` | `steps.hour` | If duration <= 1h, extract hour; else `NULL` |
| | `count` | `steps.count` | Integer |

#### Workouts

| CSV File | Source Column | Target Column | Conversion |
|---|---|---|---|
| `exercise_*.csv` | `start_time` | `workouts.start_time` | ISO 8601 |
| | `end_time` | `workouts.end_time` | ISO 8601 |
| | Calculated | `workouts.duration_minutes` | `(end - start) / 60000` |
| | `exercise_type` | `workouts.type` | Lowercase |
| | `calorie` | `workouts.calories_burned` | Integer |
| | `distance` | `workouts.distance_meters` | Direct (meters) |

---

### 9. WHOOP

| | |
|---|---|
| **Connection** | Direct OAuth + Upload |
| **OAuth Scopes** | `read:recovery read:cycles read:sleep read:workout read:profile` |
| **API Base** | `https://api.prod.whoop.com/developer/v1` |
| **Provider** | `backend/src/providers/whoop.ts` |
| **Historical Fetch** | 30 days on first connect |
| **Ongoing Sync** | Polling, from `last_sync_at` (default 7 days back) |

#### Heart Rate (from Recovery)

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/recovery` | `records[].created_at` | `heart_rate.timestamp` | ISO 8601 |
| | `records[].score.resting_heart_rate` | `heart_rate.value` | Integer, `resting_hr = true` |

#### HRV (from Recovery)

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/recovery` | `records[].created_at` | `hrv.timestamp` | ISO 8601 |
| | `records[].score.hrv_rmssd_milli` | `hrv.rmssd` | Float (ms) |

#### Sleep

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/activity/sleep` | `records[].start` | `sleep_sessions.start_time` | ISO 8601 |
| | `records[].end` | `sleep_sessions.end_time` | ISO 8601 |
| | `records[].score.stage_summary.total_slow_wave_sleep_time_milli` | `sleep_sessions.deep_minutes` | **ms / 60,000** |
| | `records[].score.stage_summary.total_light_sleep_time_milli` | `sleep_sessions.light_minutes` | **ms / 60,000** |
| | `records[].score.stage_summary.total_rem_sleep_time_milli` | `sleep_sessions.rem_minutes` | **ms / 60,000** |
| | `records[].score.stage_summary.total_awake_time_milli` | `sleep_sessions.awake_minutes` | **ms / 60,000** |
| | `records[].score.sleep_efficiency` | `sleep_sessions.efficiency_percent` | **value * 100** (0-1 → 0-100) |

#### Workouts

| Source Endpoint | Source Field | Target Column | Conversion |
|---|---|---|---|
| `/activity/workout` | `records[].start` | `workouts.start_time` | ISO 8601 |
| | `records[].end` | `workouts.end_time` | ISO 8601 |
| | Calculated | `workouts.duration_minutes` | `(end - start) / 60000` |
| | `records[].sport_name` | `workouts.type` | Lowercase |
| | `records[].calories` | `workouts.calories_burned` | Integer |

---

### 10. Xiaomi Mi Fitness

| | |
|---|---|
| **Connection** | Upload (direct) or Terra (OAuth via widget) |
| **File Format** | JSON file |
| **Parser** | `backend/src/parsers/xiaomi.ts` |
| **Timezone** | Auto-detected from data; falls back to Asia/Shanghai |

#### Heart Rate

| Source Field | Target Column | Conversion |
|---|---|---|
| `data.heartRate[].timestamp` | `heart_rate.timestamp` | ISO 8601 |
| `data.heartRate[].value` | `heart_rate.value` | Integer (bpm) |

#### Sleep

| Source Field | Target Column | Conversion |
|---|---|---|
| `data.sleep[].startTime` | `sleep_sessions.start_time` | ISO 8601 |
| `data.sleep[].endTime` | `sleep_sessions.end_time` | ISO 8601 |
| Calculated | `sleep_sessions.duration_minutes` | `(end - start) / 60000` |
| `data.sleep[].deepSleep` | `sleep_sessions.deep_minutes` | Minutes |
| `data.sleep[].lightSleep` | `sleep_sessions.light_minutes` | Minutes |
| `data.sleep[].remSleep` | `sleep_sessions.rem_minutes` | Minutes |
| `data.sleep[].awake` | `sleep_sessions.awake_minutes` | Minutes |
| `data.sleep[].score` | `sleep_sessions.sleep_score` | Integer |
| Calculated | `sleep_sessions.efficiency_percent` | `(deep + light + rem) / duration * 100` |

#### Steps

| Source Field | Target Column | Conversion |
|---|---|---|
| `data.steps[].date` | `steps.date` | Date string |
| `data.steps[].count` | `steps.count` | Integer |

---

### 11. Terra (Multi-Provider Aggregation)

| | |
|---|---|
| **Connection** | Terra widget OAuth |
| **Connection Method** | `terra` |
| **Webhook Handler** | `backend/src/routes/webhooks.ts` |
| **Data Mapper** | `backend/src/providers/terra.ts` |
| **Service** | `backend/src/services/terraService.ts` |
| **Historical Fetch** | 30 days on first connect |
| **Ongoing Sync** | Real-time webhooks from Terra |

#### Provider Mapping (Terra name → `data_sources.type`)

| Terra Provider | Our Type | Note |
|---|---|---|
| `GARMIN` | `garmin` | |
| `FITBIT` | `fitbit` | |
| `OURA` | `oura` | |
| `WITHINGS` | `polar` | No `withings` in schema; maps to `polar` |
| `GOOGLE` | `googlefit` | |
| `WHOOP` | `whoop` | |
| `POLAR` | `polar` | |
| `SUUNTO` | `suunto` | |
| `SAMSUNG` | `samsung` | |
| `XIAOMI` | `xiaomi` | |

#### Webhook: `activity` event

| Source Field | Target Table | Target Column | Conversion |
|---|---|---|---|
| `data[].distance_data.steps` | `steps` | `count` | Integer |
| `data[].metadata.start_time` | `steps` | `date` | Extract date |
| `data[].metadata.start_time` | `workouts` | `start_time` | ISO 8601 |
| `data[].metadata.end_time` | `workouts` | `end_time` | ISO 8601 |
| Calculated | `workouts` | `duration_minutes` | `(end - start) / 60000` |
| `data[].calories_data.total_burned_calories` | `workouts` | `calories_burned` | Integer |
| `data[].distance_data.distance_meters` | `workouts` | `distance_meters` | Direct |
| `data[].heart_rate_data.summary.avg_hr_bpm` | `workouts` | `avg_heart_rate` | Integer |
| `data[].heart_rate_data.summary.max_hr_bpm` | `workouts` | `max_heart_rate` | Integer |
| `data[].heart_rate_data.hr_samples[].timestamp` | `heart_rate` | `timestamp` | ISO 8601 |
| `data[].heart_rate_data.hr_samples[].bpm` | `heart_rate` | `value` | Integer |
| `data[].movement_data.cadence.avg_cadence_rpm` | `workouts` | `details → avg_cadence` | RPM |
| `data[].movement_data.cadence.max_cadence_rpm` | `workouts` | `details → max_cadence` | RPM |
| `data[].power_data.avg_watts` | `workouts` | `details → avg_power_watts` | Watts |
| `data[].power_data.max_watts` | `workouts` | `details → max_power_watts` | Watts |
| `data[].power_data.normalized_watts` | `workouts` | `details → normalized_power` | Watts |
| `data[].movement_data.swimming.total_strokes` | `workouts` | `details → total_strokes` | Swimming |
| `data[].movement_data.swimming.avg_swolf` | `workouts` | `details → avg_swolf` | SWOLF score |
| `data[].elevation_data.gain_actual_meters` | `workouts` | `details → elevation_gain` | Meters |

#### Webhook: `sleep` event

| Source Field | Target Table | Target Column | Conversion |
|---|---|---|---|
| `data[].sleep_durations_data.asleep_time` | `sleep_sessions` | `start_time` | ISO 8601 |
| `data[].sleep_durations_data.wake_up_time` | `sleep_sessions` | `end_time` | ISO 8601 |
| `data[].sleep_durations_data.duration_asleep_state_seconds` | `sleep_sessions` | `duration_minutes` | **seconds / 60** |
| `data[].sleep_durations_data.duration_deep_sleep_state_seconds` | `sleep_sessions` | `deep_minutes` | **seconds / 60** |
| `data[].sleep_durations_data.duration_light_sleep_state_seconds` | `sleep_sessions` | `light_minutes` | **seconds / 60** |
| `data[].sleep_durations_data.duration_rem_sleep_state_seconds` | `sleep_sessions` | `rem_minutes` | **seconds / 60** |
| `data[].sleep_durations_data.duration_awake_state_seconds` | `sleep_sessions` | `awake_minutes` | **seconds / 60** |
| `data[].sleep_durations_data.sleep_efficiency` | `sleep_sessions` | `efficiency_percent` | If 0-1: **value * 100** |
| `data[].sleep_score_data.overall` | `sleep_sessions` | `sleep_score` | Integer |
| `data[].heart_rate_data.hr_samples[]` | `heart_rate` | `timestamp`, `value` | ISO 8601, bpm |
| `data[].heart_rate_data.hrv_samples[].timestamp` | `hrv` | `timestamp` | ISO 8601 |
| `data[].heart_rate_data.hrv_samples[].rmssd` | `hrv` | `rmssd` | Float (ms) |
| `data[].heart_rate_data.hrv_samples[].sdnn` | `hrv` | `sdnn` | Float (ms) |

#### Webhook: `body` event

| Source Field | Target Table | Target Column / metric_type | Conversion |
|---|---|---|---|
| `data[].heart_rate_data.hr_samples[]` | `heart_rate` | `timestamp`, `value` | ISO 8601, bpm |
| `data[].heart_rate_data.summary.resting_hr_bpm` | `heart_rate` | `value` | `resting_hr = true` |
| `data[].heart_rate_data.hrv_samples[]` | `hrv` | `timestamp`, `rmssd`, `sdnn` | ISO 8601, float (ms) |
| `data[].oxygen_data.saturation_percentage` | `biometrics` | `spo2` | Direct (%) |
| `data[].temperature_data.body_temperature_celsius` | `biometrics` | `temperature` | Direct (°C) |
| `data[].measurements_data.weight_kg` | `biometrics` | `weight` | Direct (kg) |
| `data[].measurements_data.body_fat_percentage` | `biometrics` | `body_fat_percent` | Direct (%) |
| `data[].measurements_data.bmi` | `biometrics` | `bmi` | Direct (kg/m²) |
| `data[].blood_pressure_data.systolic_bp` | `biometrics` | `blood_pressure_systolic` | Direct (mmHg) |
| `data[].blood_pressure_data.diastolic_bp` | `biometrics` | `blood_pressure_diastolic` | Direct (mmHg) |
| `data[].glucose_data.blood_glucose_mg_per_dL` | `biometrics` | `blood_glucose` | Direct (mg/dL) |
| `data[].respiration_data.breaths_per_min` | `biometrics` | `respiratory_rate` | Direct (breaths/min) |
| `data[].oxygen_data.vo2max_ml_per_min_per_kg` | `biometrics` | `vo2_max` | Direct (mL/kg/min) |

#### Webhook: `daily` event

| Source Field | Target Table | Target Column | Conversion |
|---|---|---|---|
| `data[].distance_data.steps` | `steps` | `count` | Integer |
| `data[].heart_rate_data.summary.resting_hr_bpm` | `heart_rate` | `value` | `resting_hr = true` |

#### Webhook Security

- **Signature**: HMAC-SHA256 (`t=timestamp,v1=signature`)
- **Signed payload**: `{timestamp}.{rawBody}`
- **Freshness window**: 5 minutes
- **Comparison**: `crypto.timingSafeEqual` (prevents timing attacks)
- **Idempotency**: SHA256 payload hash stored in `terra_webhook_events`

---

## Provider Capability Matrix

| Provider | HR | HRV | Sleep Stages | Steps | Workouts | Biometrics | Connection | Sync Method |
|---|:---:|:---:|:---:|:---:|:---:|:---:|---|---|
| **Apple Health** | yes | yes (SDNN) | yes | yes | yes | yes (10 types) | Upload | Manual |
| **Fitbit** | yes | — | yes | yes | yes | yes (SpO2, weight, BMI, body fat) | OAuth | Polling |
| **Garmin** | yes | — | — | — | yes | — | Upload / Terra | Manual / Webhook |
| **Google Fit** | yes | — | yes (stages) | yes | yes | — | OAuth | Polling |
| **Health Connect** | yes | yes (RMSSD) | yes | yes | yes | yes (SpO2, weight, temp, body fat) | Upload | Manual |
| **Oura** | yes | yes (RMSSD) | yes | yes | yes | — | OAuth | Polling |
| **Polar/Suunto** | yes | — | — | — | yes | — | Upload / Terra | Manual / Webhook |
| **Samsung** | yes | — | yes (stages) | yes | yes | — | Upload / Terra | Manual / Webhook |
| **WHOOP** | yes (resting) | yes (RMSSD) | yes | — | yes | — | OAuth | Polling |
| **Xiaomi** | yes | — | yes | yes | — | — | Upload / Terra | Manual / Webhook |
| **Terra (all)** | yes | yes | yes | yes | yes | yes (via body webhook) | Widget OAuth | Webhook |

---

## Unit Conversion Reference

| Source Unit | Target Unit | Formula | Used By |
|---|---|---|---|
| Milliseconds → Minutes | `duration_minutes` | `ms / 60,000` | Fitbit, Samsung, WHOOP, Health Connect |
| Seconds → Minutes | `duration_minutes` | `sec / 60` | Oura, Terra, Garmin FIT |
| Nanoseconds → Milliseconds | timestamp | `ns / 1,000,000` | Google Fit |
| Kilometers → Meters | `distance_meters` | `km * 1,000` | Garmin FIT, Polar CSV |
| Efficiency 0-1 → 0-100 | `efficiency_percent` | `val * 100` | WHOOP, Terra (conditional) |
| HH:MM → Minutes | `duration_minutes` | `h * 60 + m` | Polar CSV |

---

## Duplicate Detection

### Within-Device
All health data tables use `ON CONFLICT` clauses with unique constraints on `(user_id, source_id, timestamp)` to prevent duplicate records from the same device.

### Cross-Device
Post-processing identifies duplicates across different devices for the same user:

| Data Type | Match Criteria | Result |
|---|---|---|
| **Workouts** | Same `start_time`, same `type`, duration within +/- 2 minutes | `duplicate_of` set, `is_primary = false` |
| **Sleep** | Same date, `start_time` within +/- 30 minutes, duration within +/- 60 minutes | `duplicate_of` set, `is_primary = false` |

---

## Timestamp Handling

| Provider | Format | Timezone |
|---|---|---|
| Apple Health | ISO 8601 (`2026-01-15T10:30:00Z`) | UTC |
| Fitbit | Date string + time for intraday | UTC |
| Garmin FIT | Binary encoded | UTC |
| Google Fit | Nanoseconds / Milliseconds | UTC |
| Health Connect | ISO 8601 | UTC |
| Oura | ISO 8601 (date) / datetime (HR) | UTC |
| Polar/Suunto TCX | ISO 8601 | UTC |
| Samsung CSV | ISO 8601 | UTC |
| WHOOP | ISO 8601 | UTC |
| Xiaomi | ISO 8601 | **Auto-detected** (fallback: Asia/Shanghai) |
| Terra | ISO 8601 | UTC |

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2026-02-11 | Initial comprehensive mapping document |
| 2.0 | 2026-02-17 | Added biometrics table mappings (10 types), workouts details/route JSONB, Fitbit workouts + body composition + SpO2, Google Fit workouts + sleep stages, Oura workouts, Samsung sleep stage durations, Terra body webhook biometrics, Health Connect biometrics, Apple Health biometrics, Xiaomi timezone auto-detection |
| 3.0 | 2026-02-18 | Expanded all device sections with original source field names, added Garmin details/route JSONB mappings, Terra activity details JSONB mappings, fixed Google Fit sleep segment types, fixed Fitbit distance conversion (miles × 1609.34), Samsung sleep CSV column names, added Fitbit elevationGain |
