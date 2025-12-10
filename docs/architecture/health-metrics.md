# Health Metrics Definitions
## Wearable Data Collection Platform

**Version:** 1.0
**Last Updated:** December 10, 2025

---

## Overview

This document defines all health metrics collected by the platform, including units, priorities, granularity, and device support.

---

## Priority Levels

| Priority | Description | MVP Status |
|----------|-------------|------------|
| **P0** | Critical for MVP, must be implemented | Required |
| **P1** | Important for MVP, should be implemented | Recommended |
| **P2** | Nice-to-have for MVP, can be deferred | Optional |
| **P3** | Post-MVP feature | Future |

---

## Core Health Metrics

### 1. Heart Rate (HR)

**Priority:** P0

**Description:** Instantaneous, resting, and average heart rate measurements.

**Units:** Beats per minute (BPM)

**Granularity:**
- **Minute-level:** Continuous HR tracking during activities
- **Daily aggregate:** Resting HR, average HR, min/max HR

**Data Points:**
- `timestamp`: When measurement was taken (UTC)
- `value`: Heart rate in BPM
- `resting_hr`: Boolean flag indicating if this is a resting measurement
- `source`: Device that recorded this measurement

**Normal Ranges:**
- Resting HR: 60-100 BPM (adults)
- Maximum HR: ~220 - age
- Minimum HR: 40-60 BPM (athletes)

**Device Support:**

| Device | Support Level | Notes |
|--------|---------------|-------|
| Fitbit | ✅ Full | Intraday HR via API |
| Oura | ✅ Full | Nighttime and resting HR |
| WHOOP | ✅ Full | Continuous HR |
| Apple Health | ✅ Full | From Apple Watch |
| Garmin | ✅ Full | From .FIT files |
| Samsung Health | ✅ Full | From CSV export |
| Polar | ✅ Full | From CSV/TCX |

**Sample Data:**
```json
{
  "timestamp": "2025-12-10T10:30:00Z",
  "value": 72,
  "resting_hr": true,
  "source": {
    "type": "fitbit",
    "id": "uuid"
  }
}
```

---

### 2. Heart Rate Variability (HRV)

**Priority:** P0

**Description:** Variation in time intervals between consecutive heartbeats, indicating autonomic nervous system activity.

**Units:** Milliseconds (ms)

**Metrics:**
- **RMSSD:** Root mean square of successive differences between heartbeats
- **SDNN:** Standard deviation of NN (normal-to-normal) intervals

**Granularity:**
- **Daily:** Typically measured during sleep or first thing in morning
- **Session-based:** Some devices measure during specific activities

**Data Points:**
- `timestamp`: When measurement was taken
- `rmssd`: RMSSD value in ms
- `sdnn`: SDNN value in ms (if available)
- `hrv_metric_type`: Device-specific HRV calculation method

**Normal Ranges:**
- RMSSD: 20-100 ms (highly individual)
- Higher HRV generally indicates better recovery and fitness

**Device Support:**

| Device | Support Level | Metrics Available | Notes |
|--------|---------------|-------------------|-------|
| Fitbit | ⚠️ Limited | RMSSD | Premium subscription required |
| Oura | ✅ Full | RMSSD, custom HRV score | Best-in-class HRV tracking |
| WHOOP | ✅ Full | RMSSD | Nightly HRV |
| Apple Health | ✅ Full | SDNN from Apple Watch | HRV from HKQuantityTypeIdentifierHeartRateVariabilitySDNN |
| Garmin | ✅ Full | HRV from .FIT | Stress score derived from HRV |
| Samsung Health | ⚠️ Limited | Stress score | Not direct HRV |
| Polar | ✅ Full | RMSSD, SDNN | From H10 chest strap |

**Sample Data:**
```json
{
  "timestamp": "2025-12-10T06:00:00Z",
  "rmssd": 45.2,
  "sdnn": 62.8,
  "hrv_metric_type": "oura_hrv",
  "source": {
    "type": "oura",
    "id": "uuid"
  }
}
```

---

### 3. Sleep

**Priority:** P0

**Description:** Sleep duration, stages, and quality metrics.

**Units:**
- Duration: Minutes
- Efficiency: Percentage (0-100%)

**Granularity:**
- **Session-based:** Each sleep session tracked separately
- **Daily aggregate:** Total sleep time per 24-hour period

**Data Points:**
- `start_time`: Sleep start timestamp (UTC)
- `end_time`: Sleep end timestamp (UTC)
- `duration_minutes`: Total time in bed
- `deep_minutes`: Deep sleep duration
- `light_minutes`: Light sleep duration
- `rem_minutes`: REM sleep duration
- `awake_minutes`: Awake time during sleep session
- `efficiency_percent`: (Total sleep / Time in bed) × 100
- `sleep_score`: Device-specific sleep quality score (0-100)

**Sleep Stages:**
- **Light Sleep:** Transition sleep, easier to wake
- **Deep Sleep:** Restorative, slow-wave sleep
- **REM Sleep:** Rapid eye movement, dreaming
- **Awake:** Brief awakenings

**Normal Ranges:**
- Total sleep: 7-9 hours (adults)
- Deep sleep: 15-25% of total
- REM sleep: 20-25% of total
- Sleep efficiency: >85% is good

**Device Support:**

| Device | Support Level | Stages Available | Notes |
|--------|---------------|------------------|-------|
| Fitbit | ✅ Full | Light, Deep, REM, Awake | Via API |
| Oura | ✅ Full | Light, Deep, REM, Awake | Gold standard for sleep |
| WHOOP | ✅ Full | Light, Deep, REM, Awake | Sleep performance score |
| Apple Health | ✅ Full | Asleep, InBed, Awake | From Apple Watch |
| Garmin | ⚠️ Partial | Light, Deep, REM | From .FIT files |
| Samsung Health | ✅ Full | Light, Deep, REM | From CSV export |
| Polar | ⚠️ Limited | Duration only | Basic sleep tracking |

**Sample Data:**
```json
{
  "start_time": "2025-12-09T23:00:00Z",
  "end_time": "2025-12-10T07:30:00Z",
  "duration_minutes": 510,
  "deep_minutes": 120,
  "light_minutes": 260,
  "rem_minutes": 90,
  "awake_minutes": 40,
  "efficiency_percent": 92.2,
  "sleep_score": 85,
  "source": {
    "type": "oura",
    "id": "uuid"
  }
}
```

---

### 4. Steps

**Priority:** P0

**Description:** Daily step count and hourly breakdowns.

**Units:** Count (number of steps)

**Granularity:**
- **Hourly:** Steps per hour
- **Daily:** Total steps per day

**Data Points:**
- `date`: Date of measurement
- `hour`: Hour of day (0-23) for hourly data, null for daily
- `count`: Step count
- `source`: Device

**Normal Ranges:**
- Recommended: 10,000 steps/day
- Sedentary: <5,000 steps/day
- Active: >10,000 steps/day

**Device Support:**

| Device | Support Level | Granularity | Notes |
|--------|---------------|-------------|-------|
| Fitbit | ✅ Full | Hourly + Daily | Via API |
| Oura | ⚠️ Limited | Daily only | No intraday steps |
| WHOOP | ❌ None | N/A | No step tracking |
| Apple Health | ✅ Full | Hourly + Daily | From iPhone/Watch |
| Garmin | ✅ Full | Hourly + Daily | From .FIT files |
| Samsung Health | ✅ Full | Hourly + Daily | From CSV export |
| Polar | ✅ Full | Daily | Basic step tracking |

**Sample Data:**
```json
{
  "date": "2025-12-10",
  "hour": 10,
  "count": 542,
  "source": {
    "type": "fitbit",
    "id": "uuid"
  }
}
```

---

### 5. Workouts / Activities

**Priority:** P1

**Description:** Exercise sessions with duration, type, intensity, and performance metrics.

**Units:**
- Duration: Minutes
- Distance: Meters
- Calories: kcal
- Heart rate: BPM
- Elevation: Meters

**Granularity:**
- **Session-based:** Each workout tracked individually

**Data Points:**
- `start_time`: Workout start (UTC)
- `end_time`: Workout end (UTC)
- `duration_minutes`: Total workout time
- `type`: Activity type (running, cycling, swimming, etc.)
- `calories_burned`: Estimated energy expenditure
- `distance_meters`: Distance covered (if applicable)
- `avg_heart_rate`: Average HR during workout
- `max_heart_rate`: Peak HR during workout
- `elevation_gain`: Cumulative elevation (if applicable)

**Common Activity Types:**
- Running
- Cycling
- Swimming
- Strength training
- Yoga
- Walking
- Hiking
- Rowing
- Elliptical

**Device Support:**

| Device | Support Level | Metrics Available | Notes |
|--------|---------------|-------------------|-------|
| Fitbit | ✅ Full | Duration, type, HR, calories, distance | Via API |
| Oura | ⚠️ Limited | Activity score, no detailed workouts | Not workout-focused |
| WHOOP | ✅ Full | Strain score, HR, calories | Via API |
| Apple Health | ✅ Full | All metrics, route data | From Apple Watch workouts |
| Garmin | ✅ Full | Comprehensive workout data | Best for athletes, .FIT files |
| Samsung Health | ✅ Full | Duration, type, HR, distance | From CSV export |
| Polar | ✅ Full | Detailed workout metrics | From TCX files |

**Sample Data:**
```json
{
  "start_time": "2025-12-10T06:00:00Z",
  "end_time": "2025-12-10T07:00:00Z",
  "duration_minutes": 60,
  "type": "running",
  "calories_burned": 450,
  "distance_meters": 8000,
  "avg_heart_rate": 145,
  "max_heart_rate": 172,
  "elevation_gain": 120,
  "source": {
    "type": "garmin",
    "id": "uuid"
  }
}
```

---

### 6. Calories

**Priority:** P1

**Description:** Energy expenditure including basal metabolic rate (BMR) and active calories.

**Units:** Kilocalories (kcal)

**Granularity:**
- **Daily:** Total calories burned per day
- **Activity-specific:** Calories per workout

**Data Points:**
- `date`: Date of measurement
- `total_calories`: Total daily energy expenditure
- `active_calories`: Calories from activities above resting
- `basal_calories`: BMR (calories burned at rest)

**Device Support:**

| Device | Support Level | Notes |
|--------|---------------|-------|
| Fitbit | ✅ Full | Via API |
| Oura | ⚠️ Partial | Activity burn only |
| WHOOP | ✅ Full | Via API |
| Apple Health | ✅ Full | Active + basal energy |
| Garmin | ✅ Full | From .FIT files |
| Samsung Health | ✅ Full | From CSV export |
| Polar | ✅ Full | From activity files |

**Note:** Stored in `workouts` table for activity-specific, and can be aggregated from steps/activities for daily totals.

---

### 7. GPS / Route Data

**Priority:** P2

**Description:** Location data during outdoor activities.

**Units:**
- Latitude: Decimal degrees
- Longitude: Decimal degrees
- Altitude: Meters

**Granularity:**
- **Second-level:** GPS points every 1-5 seconds during activity

**Data Points:**
- `timestamp`: Point timestamp
- `latitude`: Lat coordinate
- `longitude`: Lng coordinate
- `altitude`: Elevation above sea level
- `accuracy`: GPS accuracy in meters

**Device Support:**

| Device | Support Level | Notes |
|--------|---------------|-------|
| Fitbit | ⚠️ Limited | Via API for some activities |
| Oura | ❌ None | No GPS |
| WHOOP | ❌ None | No GPS |
| Apple Health | ✅ Full | From Apple Watch outdoor workouts |
| Garmin | ✅ Full | Comprehensive GPS tracking |
| Samsung Health | ⚠️ Limited | Some activities |
| Polar | ✅ Full | From GPX exports |

**Note:** GPS data will be stored in a separate `gps_routes` table (future) due to high volume.

---

### 8. Stress / Recovery Scores

**Priority:** P2

**Description:** Device-specific scores indicating stress levels and recovery status.

**Units:** Score (0-100, device-dependent)

**Granularity:**
- **Daily:** Daily stress or recovery score

**Device Support:**

| Device | Score Type | Notes |
|--------|------------|-------|
| Fitbit | Stress Management Score | Premium feature |
| Oura | Readiness Score | Core feature |
| WHOOP | Recovery Score | Core feature |
| Apple Health | N/A | No native stress score |
| Garmin | Body Battery, Stress Score | From .FIT files |
| Samsung Health | Stress Level | From sensor data |
| Polar | Recovery Status | From device |

**Note:** These are proprietary algorithms and not directly comparable across devices. Store in device `metadata` JSONB field.

---

## Data Granularity Summary

| Metric | Minute-level | Hourly | Daily | Session |
|--------|--------------|--------|-------|---------|
| Heart Rate | ✅ | ✅ | ✅ | - |
| HRV | - | - | ✅ | ✅ |
| Sleep | - | - | - | ✅ |
| Steps | - | ✅ | ✅ | - |
| Workouts | - | - | - | ✅ |
| Calories | - | - | ✅ | ✅ |
| GPS | ✅ | - | - | ✅ |

---

## Data Retention Policy

| Metric | Retention Period | Rationale |
|--------|------------------|-----------|
| All metrics | Indefinite (with consent) | Research and long-term trends |
| Raw files | 90 days | Audit trail, reprocessing |
| GPS routes | Indefinite | Historical workout analysis |

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2025-12-10 | Initial metrics definition |
