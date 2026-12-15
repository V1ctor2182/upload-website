# 各设备可获取数据字段完整清单

> **目的**: 列出每个支持设备的所有可获取字段，作为 data pipeline 实现的参考依据。
> **数据来源**: 各厂商官方 API 文档 + SDK 文档（截至 2025 年）
> **注意**: 标记 ⚠️ 表示当前 pipeline 未采集的字段

---

## 1. Apple Health（文件上传 — XML）

**连接方式**: 用户从 iPhone 导出 `export.zip`，包含 `export.xml`
**官方文档**: https://developer.apple.com/documentation/healthkit/data-types

### 1.1 Quantity Types（数值型数据）

#### 心脏 & 心血管
| 字段 | HealthKit Identifier | 单位 | 当前状态 |
|------|---------------------|------|---------|
| 心率 | `HKQuantityTypeIdentifierHeartRate` | bpm | ✅ 已采集 |
| 静息心率 | `HKQuantityTypeIdentifierRestingHeartRate` | bpm | ⚠️ 部分（检测逻辑脆弱） |
| 步行平均心率 | `HKQuantityTypeIdentifierWalkingHeartRateAverage` | bpm | ⚠️ 未采集 |
| HRV (SDNN) | `HKQuantityTypeIdentifierHeartRateVariabilitySDNN` | ms | ✅ 已采集（仅 SDNN） |
| 心率恢复（1分钟） | `HKQuantityTypeIdentifierHeartRateRecoveryOneMinute` | bpm | ⚠️ 未采集 |
| 房颤负荷 | `HKQuantityTypeIdentifierAtrialFibrillationBurden` | % | ⚠️ 未采集 |
| VO2 Max | `HKQuantityTypeIdentifierVO2Max` | mL/kg/min | ✅ 已采集 |

#### 呼吸 & 血氧
| 字段 | HealthKit Identifier | 单位 | 当前状态 |
|------|---------------------|------|---------|
| 血氧饱和度 | `HKQuantityTypeIdentifierOxygenSaturation` | % | ✅ 已采集 |
| 呼吸频率 | `HKQuantityTypeIdentifierRespiratoryRate` | 次/分 | ✅ 已采集 |

#### 体温
| 字段 | HealthKit Identifier | 单位 | 当前状态 |
|------|---------------------|------|---------|
| 体温 | `HKQuantityTypeIdentifierBodyTemperature` | °C | ✅ 已采集 |
| 基础体温 | `HKQuantityTypeIdentifierBasalBodyTemperature` | °C | ⚠️ 未采集 |
| 腕部睡眠温度 | `HKQuantityTypeIdentifierAppleSleepingWristTemperature` | °C | ⚠️ 未采集 |

#### 血压 & 血糖
| 字段 | HealthKit Identifier | 单位 | 当前状态 |
|------|---------------------|------|---------|
| 收缩压 | `HKQuantityTypeIdentifierBloodPressureSystolic` | mmHg | ✅ 已采集 |
| 舒张压 | `HKQuantityTypeIdentifierBloodPressureDiastolic` | mmHg | ✅ 已采集 |
| 血糖 | `HKQuantityTypeIdentifierBloodGlucose` | mg/dL | ✅ 已采集 |

#### 身体测量
| 字段 | HealthKit Identifier | 单位 | 当前状态 |
|------|---------------------|------|---------|
| 体重 | `HKQuantityTypeIdentifierBodyMass` | kg | ✅ 已采集 |
| BMI | `HKQuantityTypeIdentifierBodyMassIndex` | — | ✅ 已采集 |
| 体脂率 | `HKQuantityTypeIdentifierBodyFatPercentage` | % | ✅ 已采集 |
| 身高 | `HKQuantityTypeIdentifierHeight` | cm | ⚠️ 未采集 |
| 瘦体重 | `HKQuantityTypeIdentifierLeanBodyMass` | kg | ⚠️ 未采集 |
| 腰围 | `HKQuantityTypeIdentifierWaistCircumference` | cm | ⚠️ 未采集 |

#### 活动 & 健身
| 字段 | HealthKit Identifier | 单位 | 当前状态 |
|------|---------------------|------|---------|
| 步数 | `HKQuantityTypeIdentifierStepCount` | 步 | ✅ 已采集 |
| 步行+跑步距离 | `HKQuantityTypeIdentifierDistanceWalkingRunning` | m | ⚠️ 未采集 |
| 骑行距离 | `HKQuantityTypeIdentifierDistanceCycling` | m | ⚠️ 未采集 |
| 游泳距离 | `HKQuantityTypeIdentifierDistanceSwimming` | m | ⚠️ 未采集 |
| 基础代谢能量 | `HKQuantityTypeIdentifierBasalEnergyBurned` | kcal | ⚠️ 未采集 |
| 活动消耗能量 | `HKQuantityTypeIdentifierActiveEnergyBurned` | kcal | ⚠️ 未采集 |
| 爬楼层数 | `HKQuantityTypeIdentifierFlightsClimbed` | 层 | ⚠️ 未采集 |
| 锻炼时间 | `HKQuantityTypeIdentifierAppleExerciseTime` | min | ⚠️ 未采集 |
| 站立时间 | `HKQuantityTypeIdentifierAppleStandTime` | min | ⚠️ 未采集 |
| 游泳划水次数 | `HKQuantityTypeIdentifierSwimmingStrokeCount` | 次 | ⚠️ 未采集 |

#### 移动性指标
| 字段 | HealthKit Identifier | 单位 | 当前状态 |
|------|---------------------|------|---------|
| 步行速度 | `HKQuantityTypeIdentifierWalkingSpeed` | m/s | ⚠️ 未采集 |
| 步长 | `HKQuantityTypeIdentifierWalkingStepLength` | m | ⚠️ 未采集 |
| 步行不对称性 | `HKQuantityTypeIdentifierWalkingAsymmetryPercentage` | % | ⚠️ 未采集 |
| 双脚支撑时间 | `HKQuantityTypeIdentifierWalkingDoubleSupportPercentage` | % | ⚠️ 未采集 |
| 步行稳定性 | `HKQuantityTypeIdentifierAppleWalkingSteadiness` | % | ⚠️ 未采集 |
| 六分钟步行距离 | `HKQuantityTypeIdentifierSixMinuteWalkTestDistance` | m | ⚠️ 未采集 |
| 上楼速度 | `HKQuantityTypeIdentifierStairAscentSpeed` | m/s | ⚠️ 未采集 |
| 下楼速度 | `HKQuantityTypeIdentifierStairDescentSpeed` | m/s | ⚠️ 未采集 |

#### 跑步指标（Apple Watch）
| 字段 | HealthKit Identifier | 单位 | 当前状态 |
|------|---------------------|------|---------|
| 跑步功率 | `HKQuantityTypeIdentifierRunningPower` | W | ⚠️ 未采集 |
| 跑步速度 | `HKQuantityTypeIdentifierRunningSpeed` | m/s | ⚠️ 未采集 |
| 跑步步幅 | `HKQuantityTypeIdentifierRunningStrideLength` | m | ⚠️ 未采集 |
| 垂直振幅 | `HKQuantityTypeIdentifierRunningVerticalOscillation` | cm | ⚠️ 未采集 |
| 触地时间 | `HKQuantityTypeIdentifierRunningGroundContactTime` | ms | ⚠️ 未采集 |

#### 骑行指标
| 字段 | HealthKit Identifier | 单位 | 当前状态 |
|------|---------------------|------|---------|
| 骑行功率 | `HKQuantityTypeIdentifierCyclingPower` | W | ⚠️ 未采集 |
| 骑行速度 | `HKQuantityTypeIdentifierCyclingSpeed` | m/s | ⚠️ 未采集 |
| 骑行踏频 | `HKQuantityTypeIdentifierCyclingCadence` | rpm | ⚠️ 未采集 |
| 骑行FTP | `HKQuantityTypeIdentifierCyclingFunctionalThresholdPower` | W | ⚠️ 未采集 |

#### 营养（37 种微量/宏量营养素）
| 字段 | 当前状态 |
|------|---------|
| DietaryEnergyConsumed, Protein, FatTotal, Carbohydrates, Fiber, Sugar | ⚠️ 全部未采集 |
| Sodium, Calcium, Iron, Potassium, VitaminA/B6/B12/C/D/E/K | ⚠️ 全部未采集 |
| Caffeine, Water, Cholesterol, 等 20+ 种 | ⚠️ 全部未采集 |

#### 环境 & 听力
| 字段 | HealthKit Identifier | 当前状态 |
|------|---------------------|---------|
| 环境音量 | `EnvironmentalAudioExposure` | ⚠️ 未采集 |
| 耳机音量 | `HeadphoneAudioExposure` | ⚠️ 未采集 |
| UV 暴露 | `UVExposure` | ⚠️ 未采集 |
| 日光时间 | `TimeInDaylight` | ⚠️ 未采集 |

### 1.2 Category Types（分类型数据）

| 字段 | Identifier | 当前状态 |
|------|-----------|---------|
| 睡眠分析 | `SleepAnalysis` (InBed/Asleep/Awake/Core/Deep/REM) | ✅ 已采集（但聚合后丢失了原始 fragment） |
| 站立小时 | `AppleStandHour` | ⚠️ 未采集 |
| 正念 | `MindfulSession` | ⚠️ 未采集 |
| 高心率事件 | `HighHeartRateEvent` | ⚠️ 未采集 |
| 低心率事件 | `LowHeartRateEvent` | ⚠️ 未采集 |
| 不规则心律 | `IrregularHeartRhythmEvent` | ⚠️ 未采集 |
| 低心肺适能 | `LowCardioFitnessEvent` | ⚠️ 未采集 |

### 1.3 Workout（锻炼记录）

每条 Workout 记录包含：
| 字段 | 当前状态 |
|------|---------|
| workoutActivityType | ✅ 已采集（仅映射 8 种类型） |
| duration | ✅ 已采集 |
| totalDistance | ⚠️ 未采集 |
| totalEnergyBurned | ⚠️ 未采集 |
| sourceName / sourceVersion | ⚠️ 未采集 |
| WorkoutEvent (segments, pause/resume) | ⚠️ 未采集 |
| WorkoutRoute (GPS轨迹) | ⚠️ 未采集 |
| metadata (indoor, weather, elevation) | ⚠️ 未采集 |

---

## 2. Fitbit（OAuth API）

**连接方式**: OAuth 2.0
**官方文档**: https://dev.fitbit.com/build/reference/web-api/

### 2.1 API Endpoint 分类及字段

#### Heart Rate（心率）
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/activities/heart/date/{date}/1d/{detail-level}.json | heartRate (bpm), time, heartRateZones (name, min, max, minutes, caloriesOut) | ✅ 部分采集 |
| Intraday (1sec/1min/5min/15min) | timestamp, value (bpm) | ✅ 已采集 |
| Resting Heart Rate | restingHeartRate | ⚠️ 未单独采集 |

#### Heart Rate Variability (HRV)
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/hrv/date/{date}.json (Summary) | dailyRmssd, deepRmssd | ⚠️ 未采集 |
| GET /1/user/-/hrv/date/{date}/all.json (Intraday) | hrv (rmssd, coverage, hf, lf), timestamp | ⚠️ 未采集 |

#### Sleep（睡眠）
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1.2/user/-/sleep/date/{date}.json | sleep[].startTime, endTime, duration, efficiency, minutesAsleep, minutesAwake, timeInBed | ✅ 已采集 |
| Sleep Stages | levels.data[].dateTime, level (wake/light/deep/rem), seconds | ✅ 已采集 |
| Sleep Stages Summary | levels.summary.deep/light/rem/wake {count, minutes, thirtyDayAvgMinutes} | ⚠️ 未采集 |

#### Activity & Activity Time Series
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/activities/date/{date}.json (Daily Summary) | steps, caloriesOut, distances[], activeMinutes (sedentary/lightly/fairly/very), activityCalories, marginalCalories, floors, elevation | ✅ 部分采集 |
| Activity Intraday (Steps, Calories, Distance, Floors, Elevation) | timestamp, value | ⚠️ 未采集 |

#### Breathing Rate（呼吸频率）
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/br/date/{date}.json (Summary) | breathingRate (breaths/min) per sleep stage | ⚠️ 未采集 |
| Intraday | timestamp, breathingRate | ⚠️ 未采集 |

#### SpO2（血氧）
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/spo2/date/{date}.json (Summary) | avg, min, max | ⚠️ 未采集 |
| Intraday | timestamp, value (%) | ⚠️ 未采集 |

#### Temperature（体温）
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/temp/core/date/{date}.json | coreTemperature (°C/°F) | ⚠️ 未采集 |
| GET /1/user/-/temp/skin/date/{date}.json | skinTemperature.relativeValue (deviation from baseline) | ⚠️ 未采集 |

#### Body（身体数据）
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/body/log/weight/date/{date}.json | weight, bmi, fat, date, time, source | ⚠️ 未采集 |
| GET /1/user/-/body/log/fat/date/{date}.json | fat (%), date, time | ⚠️ 未采集 |

#### Active Zone Minutes (AZM)
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/activities/active-zone-minutes/date/{date}/1d.json | fatBurnActiveZoneMinutes, cardioActiveZoneMinutes, peakActiveZoneMinutes | ⚠️ 未采集 |

#### Cardio Fitness Score (VO2 Max)
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/cardioscore/date/{date}.json | vo2Max (mL/kg/min) | ⚠️ 未采集 |

#### ECG（心电图）
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/ecg/list.json | waveformSamples, resultClassification, averageHeartRate | ⚠️ 未采集 |

#### Irregular Rhythm Notifications (IRN)
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/irn/alerts.json | alertTime, tachogramClassification | ⚠️ 未采集 |

#### Nutrition（营养）
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/foods/log/date/{date}.json | foods[].calories, name, amount, unit, nutritionalValues | ⚠️ 未采集 |
| Water | GET /1/user/-/foods/log/water/date/{date}.json | ⚠️ 未采集 |

#### Devices（设备信息）
| Endpoint | 字段 | 当前状态 |
|----------|------|---------|
| GET /1/user/-/devices.json | deviceVersion, type, battery, lastSyncTime | ⚠️ 未采集 |

---

## 3. Garmin（文件上传 — FIT）

**连接方式**: 用户上传 .FIT 文件
**官方文档**: https://developer.garmin.com/fit/

### 3.1 FIT Activity File Message Types

#### Record Message（逐秒/逐点时间序列）
| 字段 | 单位 | 当前状态 |
|------|------|---------|
| timestamp | s | ✅ 已采集 |
| heart_rate | bpm | ✅ 已采集 |
| position_lat | semicircles | ⚠️ 未采集 |
| position_long | semicircles | ⚠️ 未采集 |
| altitude / enhanced_altitude | m | ⚠️ 未采集 |
| speed / enhanced_speed | m/s | ⚠️ 未采集 |
| cadence | rpm/spm | ⚠️ 未采集 |
| power | watts | ⚠️ 未采集 |
| temperature | °C | ⚠️ 未采集 |
| distance | m (cumulative) | ⚠️ 未采集 |
| grade | % | ⚠️ 未采集 |
| calories | kcal | ⚠️ 未采集 |
| left_right_balance | % | ⚠️ 未采集 |
| vertical_oscillation | mm | ⚠️ 未采集 |
| stance_time | ms | ⚠️ 未采集 |
| ground_contact_time | ms | ⚠️ 未采集 |
| vertical_ratio | % | ⚠️ 未采集 |
| step_length | mm | ⚠️ 未采集 |
| saturated_hemoglobin_percent | % | ⚠️ 未采集 |
| respiration_rate | breaths/min | ⚠️ 未采集 |
| core_temperature | °C | ⚠️ 未采集 |

#### Session Message（整次运动汇总）
| 字段 | 当前状态 |
|------|---------|
| sport / sub_sport | ✅ 已采集 |
| start_time | ✅ 已采集 |
| total_elapsed_time | ✅ 已采集 |
| total_timer_time | ⚠️ 未采集 |
| total_distance | ✅ 已采集 |
| total_calories | ✅ 已采集 |
| avg_heart_rate | ✅ 已采集 |
| max_heart_rate | ✅ 已采集 |
| avg_cadence | ⚠️ 未采集 |
| max_cadence | ⚠️ 未采集 |
| avg_power | ⚠️ 未采集 |
| max_power | ⚠️ 未采集 |
| normalized_power | ⚠️ 未采集 |
| avg_speed / enhanced_avg_speed | ⚠️ 未采集 |
| max_speed / enhanced_max_speed | ⚠️ 未采集 |
| total_ascent | ✅ 已采集（elevation） |
| total_descent | ⚠️ 未采集 |
| training_stress_score | ⚠️ 未采集 |
| intensity_factor | ⚠️ 未采集 |
| training_load_peak | ⚠️ 未采集 |
| avg_temperature | ⚠️ 未采集 |
| avg_respiration_rate | ⚠️ 未采集 |
| time_in_hr_zone[] | ⚠️ 未采集 |
| time_in_power_zone[] | ⚠️ 未采集 |

#### Lap Message（分段数据）
| 字段 | 当前状态 |
|------|---------|
| start_time, total_elapsed_time | ⚠️ 未采集 |
| total_distance, total_calories | ⚠️ 未采集 |
| avg_heart_rate, max_heart_rate | ⚠️ 未采集 |
| avg_cadence, avg_power | ⚠️ 未采集 |
| avg_speed, max_speed | ⚠️ 未采集 |
| total_ascent, total_descent | ⚠️ 未采集 |

#### 其他 Message Types
| Message | 说明 | 当前状态 |
|---------|------|---------|
| Device Info | 设备型号、固件版本、电池 | ⚠️ 未采集 |
| HR (Heart Rate) | 独立 HR 传感器数据 | ⚠️ 未采集 |
| HRV | 心率变异性 (RR intervals) | ⚠️ 未采集 |
| Stress Level | 压力值 (0-100) | ⚠️ 未采集 |
| Respiration Rate | 呼吸频率 | ⚠️ 未采集 |
| Monitoring | 全天候健康监测数据 | ⚠️ 未采集 |

---

## 4. Google Fit（OAuth API）

**连接方式**: OAuth 2.0
**官方文档**: https://developers.google.com/fit/datatypes
**⚠️ 重要**: Google Fit REST API 将于 **2025年6月30日停用**，需迁移至 Health Connect

### 4.1 Data Types

#### Activity
| Data Type | 字段 | 当前状态 |
|-----------|------|---------|
| com.google.step_count.delta | steps | ✅ 已采集（仅日聚合） |
| com.google.activity.segment | activity (type), duration | ⚠️ 未采集 |
| com.google.calories.expended | calories | ⚠️ 未采集 |
| com.google.distance.delta | distance (meters) | ⚠️ 未采集 |
| com.google.active_minutes | duration | ⚠️ 未采集 |
| com.google.cycling.pedaling.cadence | rpm | ⚠️ 未采集 |
| com.google.cycling.wheel_revolution.rpm | rpm | ⚠️ 未采集 |
| com.google.speed | meters/sec | ⚠️ 未采集 |
| com.google.power.sample | watts | ⚠️ 未采集 |

#### Heart & Vitals
| Data Type | 字段 | 当前状态 |
|-----------|------|---------|
| com.google.heart_rate.bpm | bpm | ✅ 已采集 |
| com.google.blood_pressure | systolic, diastolic, body_position, measurement_location | ⚠️ 未采集 |
| com.google.blood_glucose | blood_glucose_level, temporal_relation_to_meal, meal_type, temporal_relation_to_sleep | ⚠️ 未采集 |
| com.google.oxygen_saturation | oxygen_saturation, supplemental_oxygen_flow_rate | ⚠️ 未采集 |
| com.google.body.temperature | body_temperature, measurement_location | ⚠️ 未采集 |

#### Sleep
| Data Type | 字段 | 当前状态 |
|-----------|------|---------|
| com.google.sleep.segment | sleep_segment_type (Awake/Light/Deep/REM/etc) | ⚠️ 未采集（只取 session，不取 stages） |

#### Body
| Data Type | 字段 | 当前状态 |
|-----------|------|---------|
| com.google.weight | weight (kg) | ⚠️ 未采集 |
| com.google.height | height (m) | ⚠️ 未采集 |
| com.google.body.fat.percentage | percentage | ⚠️ 未采集 |

#### Nutrition
| Data Type | 字段 | 当前状态 |
|-----------|------|---------|
| com.google.nutrition | calories, total_fat, saturated_fat, protein, carbs, etc. | ⚠️ 全部未采集 |

#### Location
| Data Type | 字段 | 当前状态 |
|-----------|------|---------|
| com.google.location.sample | latitude, longitude, altitude, accuracy | ⚠️ 未采集 |

---

## 5. Health Connect（文件上传 — ZIP/JSON）

**连接方式**: 用户从 Android 导出 ZIP，包含 JSON 文件
**官方文档**: https://developer.android.com/health-and-fitness/health-connect/data-types

### 5.1 Record Types（50+ 种）

#### Activity Records
| Record Type | 关键字段 | 当前状态 |
|-------------|---------|---------|
| StepsRecord | count, startTime, endTime | ✅ 已采集 |
| ExerciseSessionRecord | exerciseType, title, startTime, endTime, notes | ✅ 部分（丢失 calories, distance） |
| ActiveCaloriesBurnedRecord | energy (kcal) | ⚠️ 未采集 |
| TotalCaloriesBurnedRecord | energy (kcal) | ⚠️ 未采集 |
| DistanceRecord | distance (m) | ⚠️ 未采集 |
| FloorsClimbedRecord | floors | ⚠️ 未采集 |
| ElevationGainedRecord | elevation (m) | ⚠️ 未采集 |
| WheelchairPushesRecord | count | ⚠️ 未采集 |
| PowerRecord | power (watts) | ⚠️ 未采集 |
| SpeedRecord | speed (m/s) | ⚠️ 未采集 |
| CyclingPedalingCadenceRecord | rpm | ⚠️ 未采集 |
| StepsCadenceRecord | rate (steps/min) | ⚠️ 未采集 |
| ExerciseLapRecord | startTime, endTime, length | ⚠️ 未采集 |
| ExerciseRouteRecord | routeLocations[] (lat, lng, altitude, time) | ⚠️ 未采集 |

#### Sleep Records
| Record Type | 关键字段 | 当前状态 |
|-------------|---------|---------|
| SleepSessionRecord | startTime, endTime, title, notes | ✅ 已采集 |
| SleepSessionRecord.Stage | stage (Awake/Light/Deep/REM/OutOfBed/Sleeping/Unknown), startTime, endTime | ⚠️ 未采集 |

#### Vitals Records
| Record Type | 关键字段 | 当前状态 |
|-------------|---------|---------|
| HeartRateRecord | samples[].beatsPerMinute, time | ✅ 已采集 |
| HeartRateVariabilityRmssdRecord | heartRateVariabilityMillis | ✅ 已采集 |
| RestingHeartRateRecord | beatsPerMinute | ⚠️ 未采集 |
| OxygenSaturationRecord | percentage | ⚠️ 未采集 |
| RespiratoryRateRecord | rate (breaths/min) | ⚠️ 未采集 |
| BloodPressureRecord | systolic, diastolic, bodyPosition, measurementLocation | ⚠️ 未采集 |
| BloodGlucoseRecord | level (mmol/L), specimenSource, mealType, relationToMeal | ⚠️ 未采集 |
| BodyTemperatureRecord | temperature, measurementLocation | ⚠️ 未采集 |
| BasalBodyTemperatureRecord | temperature, measurementLocation | ⚠️ 未采集 |
| Vo2MaxRecord | vo2MillilitersPerMinuteKilogram, measurementMethod | ⚠️ 未采集 |

#### Body Measurement Records
| Record Type | 关键字段 | 当前状态 |
|-------------|---------|---------|
| WeightRecord | weight (kg) | ⚠️ 未采集 |
| HeightRecord | height (m) | ⚠️ 未采集 |
| BodyFatRecord | percentage | ⚠️ 未采集 |
| BodyWaterMassRecord | mass (kg) | ⚠️ 未采集 |
| BoneMassRecord | mass (kg) | ⚠️ 未采集 |
| LeanBodyMassRecord | mass (kg) | ⚠️ 未采集 |
| BasalMetabolicRateRecord | basalMetabolicRate (kcal/day) | ⚠️ 未采集 |

#### Nutrition Records
| Record Type | 关键字段 | 当前状态 |
|-------------|---------|---------|
| NutritionRecord | name, mealType, energy, totalFat, protein, totalCarbohydrate, etc. (30+ nutrients) | ⚠️ 全部未采集 |
| HydrationRecord | volume (L) | ⚠️ 未采集 |

#### Cycle Tracking Records
| Record Type | 关键字段 | 当前状态 |
|-------------|---------|---------|
| MenstruationFlowRecord | flow (light/medium/heavy) | ⚠️ 未采集 |
| MenstruationPeriodRecord | startTime, endTime | ⚠️ 未采集 |
| CervicalMucusRecord | appearance, sensation | ⚠️ 未采集 |
| OvulationTestRecord | result | ⚠️ 未采集 |
| SexualActivityRecord | protectionUsed | ⚠️ 未采集 |
| IntermenstrualBleedingRecord | time | ⚠️ 未采集 |

---

## 6. Oura Ring（OAuth API）

**连接方式**: OAuth 2.0
**官方文档**: https://cloud.ouraring.com/v2/docs

### 6.1 API Endpoints 及字段

#### Daily Sleep (`/v2/usercollection/daily_sleep`)
| 字段 | 当前状态 |
|------|---------|
| score, contributors (deep_sleep, efficiency, latency, rem_sleep, restfulness, timing, total_sleep) | ⚠️ 未采集 |
| timestamp, day | ✅ 已采集 |

#### Sleep (`/v2/usercollection/sleep`)
| 字段 | 当前状态 |
|------|---------|
| bedtime_start, bedtime_end | ✅ 已采集 |
| duration, total_sleep_duration | ✅ 已采集 |
| awake_time, deep_sleep_duration, light_sleep_duration, rem_sleep_duration | ✅ 已采集 |
| restless_periods | ⚠️ 未采集 |
| sleep_phase_5_min (逐5分钟睡眠阶段编码) | ⚠️ 未采集 |
| average_heart_rate, lowest_heart_rate | ⚠️ 未采集 |
| average_hrv, hrv.items[] (timestamp, hrv) | ✅ 部分（只取 average） |
| average_breath | ⚠️ 未采集 |
| temperature_deviation, temperature_delta, temperature_trend_deviation | ⚠️ 未采集 |
| readiness_score_delta, sleep_score_delta | ⚠️ 未采集 |
| type (long_sleep, sleep, rest, nap) | ⚠️ 未采集 |
| latency | ⚠️ 未采集 |
| efficiency | ⚠️ 未采集 |
| movement_30_sec | ⚠️ 未采集 |
| heart_rate.items[] (timestamp, bpm) | ⚠️ 未采集 |

#### Daily Activity (`/v2/usercollection/daily_activity`)
| 字段 | 当前状态 |
|------|---------|
| score, active_calories, total_calories | ⚠️ 未采集 |
| steps | ✅ 已采集 |
| equivalent_walking_distance | ⚠️ 未采集 |
| high_activity_time, medium_activity_time, low_activity_time | ⚠️ 未采集 |
| sedentary_time, resting_time | ⚠️ 未采集 |
| non_wear_time | ⚠️ 未采集 |
| inactivity_alerts | ⚠️ 未采集 |
| met.items[] (timestamp, met_value) | ⚠️ 未采集 |
| contributors (meet_daily_targets, move_every_hour, recovery_time, stay_active, training_frequency, training_volume) | ⚠️ 未采集 |

#### Daily Readiness (`/v2/usercollection/daily_readiness`)
| 字段 | 当前状态 |
|------|---------|
| score | ⚠️ 未采集 |
| temperature_deviation, temperature_trend_deviation | ⚠️ 未采集 |
| contributors (activity_balance, body_temperature, hrv_balance, previous_day_activity, previous_night, recovery_index, resting_heart_rate, sleep_balance) | ⚠️ 未采集 |

#### Daily SpO2 (`/v2/usercollection/daily_spo2`)
| 字段 | 当前状态 |
|------|---------|
| spo2_percentage.average | ⚠️ 未采集 |
| breathing_disturbance_index | ⚠️ 未采集 |

#### Daily Stress (`/v2/usercollection/daily_stress`)
| 字段 | 当前状态 |
|------|---------|
| stress_high, recovery_high, day_summary (stressed/restored/normal) | ⚠️ 未采集 |

#### Daily Resilience (`/v2/usercollection/daily_resilience`)
| 字段 | 当前状态 |
|------|---------|
| level (limited/adequate/solid/strong/exceptional), contributors (sleep_recovery, daytime_recovery, stress) | ⚠️ 未采集 |

#### Daily Cardiovascular Age (`/v2/usercollection/daily_cardiovascular_age`)
| 字段 | 当前状态 |
|------|---------|
| vascular_age | ⚠️ 未采集 |

#### Heart Rate (`/v2/usercollection/heartrate`)
| 字段 | 当前状态 |
|------|---------|
| bpm, source (awake/rest/sleep/session/live), timestamp | ✅ 已采集 |

#### VO2 Max (`/v2/usercollection/vo2_max`)
| 字段 | 当前状态 |
|------|---------|
| vo2_max, day, timestamp | ⚠️ 未采集 |

#### Workout (`/v2/usercollection/workout`)
| 字段 | 当前状态 |
|------|---------|
| activity, calories, distance, start_datetime, end_datetime, intensity, label, source | ⚠️ 未采集 |

#### Session (`/v2/usercollection/session`)
| 字段 | 当前状态 |
|------|---------|
| type (breathing, meditation, nap, etc), start_datetime, end_datetime, mood, heart_rate, hrv, motion_count | ⚠️ 未采集 |

#### Sleep Time (`/v2/usercollection/sleep_time`)
| 字段 | 当前状态 |
|------|---------|
| optimal_bedtime (start, end), recommendation (earlier/later/ideal), status | ⚠️ 未采集 |

#### Ring Configuration (`/v2/usercollection/ring_configuration`)
| 字段 | 当前状态 |
|------|---------|
| color, design, firmware_version, hardware_type, set_up_at, size | ⚠️ 未采集 |

---

## 7. WHOOP（OAuth API）

**连接方式**: OAuth 2.0
**官方文档**: https://developer.whoop.com/api/

### 7.1 API Endpoints 及字段

#### Cycle (`/v1/cycle`)
| 字段 | 当前状态 |
|------|---------|
| id, user_id | ⚠️ 未采集 |
| start, end | ⚠️ 未采集 |
| created_at, updated_at | ⚠️ 未采集 |
| score.strain, score.kilojoule | ⚠️ 未采集 |
| score.average_heart_rate, score.max_heart_rate | ⚠️ 未采集 |

#### Recovery (`/v1/recovery`)
| 字段 | 当前状态 |
|------|---------|
| cycle_id, sleep_id | ⚠️ 未采集 |
| user_calibrating | ⚠️ 未采集 |
| score.recovery_score | ⚠️ 未采集 |
| score.resting_heart_rate | ✅ 已采集 |
| score.hrv_rmssd_milli | ✅ 已采集 |
| score.spo2_percentage | ⚠️ 未采集 |
| score.skin_temp_celsius | ⚠️ 未采集 |

#### Sleep (`/v1/activity/sleep`)
| 字段 | 当前状态 |
|------|---------|
| id, user_id, created_at | ⚠️ 未采集 |
| start, end | ✅ 已采集 |
| timezone_offset | ⚠️ 未采集 |
| nap | ⚠️ 未采集 |
| score.stage_summary.total_in_bed_time_milli | ✅ 已采集 |
| score.stage_summary.total_awake_time_milli | ✅ 已采集 |
| score.stage_summary.total_light_sleep_time_milli | ✅ 已采集 |
| score.stage_summary.total_slow_wave_sleep_time_milli | ✅ 已采集 |
| score.stage_summary.total_rem_sleep_time_milli | ✅ 已采集 |
| score.stage_summary.sleep_cycle_count | ⚠️ 未采集 |
| score.stage_summary.disturbance_count | ⚠️ 未采集 |
| score.sleep_needed.baseline_milli | ⚠️ 未采集 |
| score.sleep_needed.need_from_sleep_debt_milli | ⚠️ 未采集 |
| score.sleep_needed.need_from_recent_strain_milli | ⚠️ 未采集 |
| score.sleep_needed.need_from_recent_nap_milli | ⚠️ 未采集 |
| score.respiratory_rate | ⚠️ 未采集 |
| score.sleep_performance_percentage | ⚠️ 未采集 |
| score.sleep_consistency_percentage | ⚠️ 未采集 |
| score.sleep_efficiency_percentage | ⚠️ 未采集 |

#### Workout (`/v1/activity/workout`)
| 字段 | 当前状态 |
|------|---------|
| id, user_id, created_at | ⚠️ 未采集 |
| start, end | ✅ 已采集 |
| sport_id | ✅ 已采集 |
| timezone_offset | ⚠️ 未采集 |
| score.strain | ⚠️ 未采集 |
| score.average_heart_rate | ✅ 已采集 |
| score.max_heart_rate | ✅ 已采集 |
| score.kilojoule | ⚠️ 未采集 |
| score.distance_meter | ⚠️ 未采集 |
| score.altitude_gain_meter | ⚠️ 未采集 |
| score.altitude_change_meter | ⚠️ 未采集 |
| score.zone_duration.zone_zero_milli ~ zone_five_milli | ⚠️ 未采集 |
| score.percent_recorded | ⚠️ 未采集 |

#### Body Measurement (`/v1/user/measurement/body`)
| 字段 | 当前状态 |
|------|---------|
| height_meter | ⚠️ 未采集 |
| weight_kilogram | ⚠️ 未采集 |
| max_heart_rate | ⚠️ 未采集 |

#### User Profile (`/v1/user/profile/basic`)
| 字段 | 当前状态 |
|------|---------|
| user_id, email, first_name, last_name | ⚠️ 未采集 |

---

## 8. Samsung Health（文件上传 — ZIP/CSV）

**连接方式**: 用户从 Samsung Health 导出 ZIP，包含多个 CSV
**导出路径**: 设置 > 下载个人数据

### 8.1 CSV 文件类型及字段

#### Sleep (`com.samsung.health.sleep`)
| 字段 | 当前状态 |
|------|---------|
| start_time, end_time | ✅ 已采集 |
| duration (minutes) | ✅ 已采集 |
| efficiency | ✅ 已采集 |
| deep_sleep_duration | ⚠️ 解析了但未存入数据库！（BUG） |
| light_sleep_duration | ⚠️ 解析了但未存入数据库！ |
| rem_sleep_duration | ⚠️ 解析了但未存入数据库！ |
| awake_duration | ⚠️ 解析了但未存入数据库！ |
| quality | ⚠️ 未采集 |
| comment | ⚠️ 未采集 |

#### Sleep Stage (`com.samsung.health.sleep_stage`)
| 字段 | 当前状态 |
|------|---------|
| start_time, end_time | ⚠️ 未采集 |
| stage (40001=Awake, 40002=Light, 40003=Deep, 40004=REM) | ⚠️ 未采集 |
| sleep_id (关联到 sleep session) | ⚠️ 未采集 |

#### Heart Rate (`com.samsung.health.heart_rate`)
| 字段 | 当前状态 |
|------|---------|
| start_time | ✅ 已采集 |
| heart_rate (bpm) | ✅ 已采集 |
| heart_beat_count | ⚠️ 未采集 |
| min, max | ⚠️ 未采集 |
| comment | ⚠️ 未采集 |

#### Exercise (`com.samsung.health.exercise`)
| 字段 | 当前状态 |
|------|---------|
| start_time, end_time | ✅ 已采集 |
| exercise_type | ✅ 已采集 |
| duration (ms) | ✅ 已采集 |
| calorie | ✅ 已采集 |
| distance | ⚠️ 未采集 |
| max_heart_rate, mean_heart_rate, min_heart_rate | ⚠️ 未采集 |
| max_speed, mean_speed | ⚠️ 未采集 |
| max_cadence, mean_cadence | ⚠️ 未采集 |
| total_step_count | ⚠️ 未采集 |
| max_altitude, min_altitude, altitude_gain | ⚠️ 未采集 |
| count | ⚠️ 未采集 |
| live_data (JSON 详细时间序列) | ⚠️ 未采集 |

#### Steps (`com.samsung.health.step_count`)
| 字段 | 当前状态 |
|------|---------|
| start_time, end_time | ✅ 已采集 |
| count | ✅ 已采集 |
| calorie | ⚠️ 未采集 |
| distance | ⚠️ 未采集 |
| speed | ⚠️ 未采集 |

#### Blood Pressure (`com.samsung.health.blood_pressure`)
| 字段 | 当前状态 |
|------|---------|
| start_time | ⚠️ 未采集 |
| systolic, diastolic | ⚠️ 未采集 |
| pulse | ⚠️ 未采集 |
| comment | ⚠️ 未采集 |

#### Blood Glucose (`com.samsung.health.blood_glucose`)
| 字段 | 当前状态 |
|------|---------|
| start_time | ⚠️ 未采集 |
| blood_glucose (mg/dL) | ⚠️ 未采集 |
| measurement_type | ⚠️ 未采集 |
| meal_type (before/after meal) | ⚠️ 未采集 |

#### Body Composition (`com.samsung.health.body_composition`)
| 字段 | 当前状态 |
|------|---------|
| start_time | ⚠️ 未采集 |
| weight, height | ⚠️ 未采集 |
| body_fat, skeletal_muscle, basal_metabolic_rate | ⚠️ 未采集 |
| body_fat_mass, total_body_water | ⚠️ 未采集 |

#### SpO2 (`com.samsung.health.oxygen_saturation`)
| 字段 | 当前状态 |
|------|---------|
| start_time | ⚠️ 未采集 |
| spo2 (%) | ⚠️ 未采集 |

#### Stress (`com.samsung.health.stress`)
| 字段 | 当前状态 |
|------|---------|
| start_time | ⚠️ 未采集 |
| score (0-100) | ⚠️ 未采集 |

#### Water Intake / Caffeine / Food
| 字段 | 当前状态 |
|------|---------|
| 水分摄入量、咖啡因、食物记录 | ⚠️ 全部未采集 |

#### Floors (`com.samsung.health.floors_climbed`)
| 字段 | 当前状态 |
|------|---------|
| start_time, end_time, floor | ⚠️ 未采集 |

---

## 9. Polar / Suunto（文件上传 — TCX/CSV）

**连接方式**: 用户从 Polar Flow / Suunto App 导出文件
**导出格式**: TCX, CSV, GPX, FIT
**Polar 文档**: https://support.polar.com/en/export-training-sessions-flow

### 9.1 TCX 文件字段

#### Activity (整次运动)
| 字段 | 当前状态 |
|------|---------|
| Sport (Running, Biking, etc.) | ✅ 已采集 |
| Id (start time) | ✅ 已采集 |

#### Lap (分段)
| 字段 | 当前状态 |
|------|---------|
| StartTime | ✅ 已采集（仅第一个 Lap） |
| TotalTimeSeconds | ✅ 已采集（仅第一个 Lap） |
| DistanceMeters | ✅ 已采集（仅第一个 Lap） |
| Calories | ✅ 已采集（仅第一个 Lap） |
| AverageHeartRateBpm | ✅ 已采集（仅第一个 Lap） |
| MaximumHeartRateBpm | ✅ 已采集（仅第一个 Lap） |
| Intensity | ⚠️ 未采集 |
| TriggerMethod | ⚠️ 未采集 |
| **后续 Lap** | ⚠️ 全部被忽略！ |

#### Trackpoint (逐秒/逐点数据)
| 字段 | 当前状态 |
|------|---------|
| Time | ⚠️ 未采集 |
| Position (LatitudeDegrees, LongitudeDegrees) | ⚠️ 未采集 |
| AltitudeMeters | ⚠️ 未采集 |
| DistanceMeters | ⚠️ 未采集 |
| HeartRateBpm | ⚠️ 未采集 |
| Cadence (RunCadence / BikeCadence) | ⚠️ 未采集 |
| Speed | ⚠️ 未采集 |
| Power (Watts) | ⚠️ 未采集 |
| Extensions (Speed, Power, etc.) | ⚠️ 未采集 |

### 9.2 CSV 文件字段（Polar Flow 导出）

| 字段 | 当前状态 |
|------|---------|
| Time (s) | ⚠️ 未采集 |
| HR (bpm) | ⚠️ 未采集 |
| Speed (km/h) | ⚠️ 未采集 |
| Cadence | ⚠️ 未采集 |
| Altitude (m) | ⚠️ 未采集 |
| Stride length (m) | ⚠️ 未采集 |
| Distance (km) | ⚠️ 未采集 |
| Temperature (°C) | ⚠️ 未采集 |
| Power (W) | ⚠️ 未采集 |

### 9.3 HRV Data Export (Polar)

| 字段 | 当前状态 |
|------|---------|
| RR Intervals (ms) — 逐拍心跳间隔 | ⚠️ 未采集 |
| timestamp | ⚠️ 未采集 |

---

## 10. Xiaomi / Mi Fitness（文件上传 — JSON）

**连接方式**: 用户从 Mi Fitness App 或 account.xiaomi.com 导出
**官方导出**: https://account.xiaomi.com → Privacy → Mi Fitness → Download

### 10.1 JSON 数据结构

#### Steps
| 字段 | 当前状态 |
|------|---------|
| date | ✅ 已采集 |
| steps | ✅ 已采集 |
| distance | ⚠️ 未采集 |
| calories | ⚠️ 未采集 |

#### Heart Rate
| 字段 | 当前状态 |
|------|---------|
| timestamp / date | ✅ 已采集 |
| heartRate (bpm) | ✅ 已采集 |
| source | ⚠️ 未采集 |

#### Sleep
| 字段 | 当前状态 |
|------|---------|
| date | ✅ 已采集 |
| start, end | ✅ 已采集 |
| deepSleepTime | ✅ 已采集 |
| shallowSleepTime | ✅ 已采集 |
| REMTime | ⚠️ 未采集 |
| wakeTime | ⚠️ 未采集 |
| score | ✅ 已采集 |
| sleepStages[] (逐段明细) | ⚠️ 未采集 |

#### Workouts
| 字段 | 当前状态 |
|------|---------|
| trackid, type | ⚠️ 未采集 |
| start_time, end_time | ⚠️ 未采集 |
| distance, calories | ⚠️ 未采集 |
| heart_rate (samples) | ⚠️ 未采集 |
| pace (samples) | ⚠️ 未采集 |
| speed (samples) | ⚠️ 未采集 |
| longitude_latitude (GPS track) | ⚠️ 未采集 |
| altitude (samples) | ⚠️ 未采集 |

#### SpO2 / Stress
| 字段 | 当前状态 |
|------|---------|
| 血氧、压力值 | ⚠️ 未采集（如设备支持） |

---

## 11. Terra（Webhook Aggregator）

**连接方式**: Webhook 接收标准化数据
**官方文档**: https://docs.tryterra.co/reference

### 11.1 数据模型及字段

#### Activity Model
| 字段 | 当前状态 |
|------|---------|
| metadata (start_time, end_time, type) | ✅ 已采集 |
| distance_meters | ✅ 已采集 |
| calories | ✅ 已采集 |
| active_durations_data (activity_seconds, rest_seconds, low/moderate/vigorous_intensity_seconds) | ⚠️ 未采集 |
| heart_rate_data.summary (avg_hr, max_hr, min_hr, resting_hr) | ✅ 部分采集 |
| heart_rate_data.detailed.hr_samples[] | ⚠️ 未采集 |
| MET_data.METs_samples[] | ⚠️ 未采集 |
| oxygen_data (avg_saturation, vo2max, vo2_samples[]) | ⚠️ 未采集 |
| strain_data (strain_level, samples[]) | ⚠️ 未采集 |
| stress_data (stress_duration, rest_stress_duration, activity_stress_duration, samples[]) | ⚠️ 未采集 |
| movement_data (speed, cadence samples) | ⚠️ 未采集 |
| lap_data[] (start_time, distance, calories, hr, cadence, speed) | ⚠️ 未采集 |
| power_data (avg_watts, max_watts, samples[]) | ⚠️ 未采集 |
| energy_data (energy_kilojoules, energy_planned_kilojoules) | ⚠️ 未采集 |
| polyline_map_data (summary_polyline) | ⚠️ 未采集 |
| position_data (start/end/center lat/lng, elevation_samples[]) | ⚠️ 未采集 |
| TSS_data (TSS, IF, training_load) | ⚠️ 未采集 |

#### Sleep Model
| 字段 | 当前状态 |
|------|---------|
| metadata (start_time, end_time) | ✅ 已采集 |
| sleep_durations_data.asleep (duration, light, deep, rem) | ✅ 已采集 |
| sleep_durations_data.awake (duration, short_interruption, long_interruption) | ⚠️ 未采集 |
| sleep_durations_data.other.in_bed | ⚠️ 未采集 |
| heart_rate_data (avg, max, min, resting, samples[]) | ⚠️ 未采集 |
| hrv_data (avg_hrv, samples[]) | ⚠️ 未采集 |
| respiratory_data (avg, samples[]) | ⚠️ 未采集 |
| temperature_data (delta, deviation, samples[]) | ⚠️ 未采集 |
| readiness_data (readiness, recovery_level) | ⚠️ 未采集 |
| sleep_efficiency | ⚠️ 未采集 |
| sleep_latency | ⚠️ 未采集 |
| snoring_data (total_snoring, duration, samples[]) | ⚠️ 未采集 |

#### Body Model
| 字段 | 当前状态 |
|------|---------|
| weight_kg | ⚠️ 未采集 |
| height_cm | ⚠️ 未采集 |
| bmi | ⚠️ 未采集 |
| body_fat_percentage | ⚠️ 未采集 |
| bone_mass_g | ⚠️ 未采集 |
| muscle_mass_g | ⚠️ 未采集 |
| lean_mass_g | ⚠️ 未采集 |
| water_percentage | ⚠️ 未采集 |
| basal_metabolic_rate_calories | ⚠️ 未采集 |
| blood_pressure_data (systolic, diastolic, samples[]) | ⚠️ 未采集 |
| blood_glucose_data (blood_glucose_mg, samples[]) | ⚠️ 未采集 |
| temperature_data (body_temperature, skin_temperature, samples[]) | ⚠️ 未采集 |
| oxygen_data (saturation_percentage, samples[]) | ⚠️ 未采集 |
| heart_rate_data (resting_hr, samples[]) | ⚠️ 未采集 |

#### Daily Model
| 字段 | 当前状态 |
|------|---------|
| metadata (start_time, end_time) | ✅ 已采集 |
| steps | ✅ 已采集 |
| calories_data (total, active, basal) | ⚠️ 未采集 |
| distance_meters | ⚠️ 未采集 |
| floors_climbed | ⚠️ 未采集 |
| heart_rate_data (avg, max, min, resting, samples[]) | ✅ 部分（只取 resting） |
| active_durations_data | ⚠️ 未采集 |
| stress_data | ⚠️ 未采集 |
| oxygen_data | ⚠️ 未采集 |
| tag_data | ⚠️ 未采集 |
| scores (recovery, activity, sleep, readiness) | ⚠️ 未采集 |

#### Nutrition Model
| 字段 | 当前状态 |
|------|---------|
| macros (calories, protein, carbohydrates, fat, fiber, sugar, etc.) | ⚠️ 全部未采集 |
| micros (vitamins, minerals) | ⚠️ 全部未采集 |
| water_ml | ⚠️ 未采集 |
| meals[] (name, type, macros) | ⚠️ 全部未采集 |

---

## 总结：各设备数据覆盖率

| 设备 | 已采集字段 | 可用字段（估计） | 覆盖率 |
|------|-----------|----------------|--------|
| Apple Health | ~15 | ~100+ | ~15% |
| Fitbit | ~8 | ~50+ | ~16% |
| Garmin (FIT) | ~8 | ~40+ | ~20% |
| Google Fit | ~3 | ~25+ | ~12% |
| Health Connect | ~5 | ~50+ | ~10% |
| Oura | ~6 | ~35+ | ~17% |
| WHOOP | ~8 | ~30+ | ~27% |
| Samsung | ~8 | ~30+ | ~27% |
| Polar/Suunto | ~6 | ~20+ | ~30% |
| Xiaomi | ~5 | ~15+ | ~33% |
| Terra | ~10 | ~60+ | ~17% |

**整体覆盖率约 18%，大量可用数据未被采集。**

---

## 数据源参考链接

- Apple HealthKit: https://developer.apple.com/documentation/healthkit/data-types
- Fitbit Web API: https://dev.fitbit.com/build/reference/web-api/
- Garmin FIT SDK: https://developer.garmin.com/fit/
- Google Fit (deprecated 2025-06): https://developers.google.com/fit/datatypes
- Health Connect: https://developer.android.com/health-and-fitness/health-connect/data-types
- Oura API v2: https://cloud.ouraring.com/v2/docs
- WHOOP API: https://developer.whoop.com/api/
- Samsung Health: Samsung Health App → Settings → Download Personal Data
- Polar Flow: https://support.polar.com/en/export-training-sessions-flow
- Xiaomi: https://account.xiaomi.com → Privacy → Mi Fitness
- Terra API: https://docs.tryterra.co/reference
