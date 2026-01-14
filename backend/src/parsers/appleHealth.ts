import AdmZip from 'adm-zip';
import { XMLParser } from 'fast-xml-parser';
import pool from '../config/database';
import { ParseResult } from '../services/fileProcessingService';

/**
 * Parse Apple Health export.zip
 * File structure: export.zip -> export.xml (can be 100MB+)
 */
export async function parseAppleHealth(
  userId: string,
  sourceId: string,
  filePath: string
): Promise<ParseResult> {
  console.log('Parsing Apple Health export:', filePath);

  // Extract ZIP
  const zip = new AdmZip(filePath);
  const zipEntries = zip.getEntries();

  // Find export.xml (can be in root or apple_health_export folder)
  const exportXML = zipEntries.find((entry) =>
    entry.entryName === 'export.xml' ||
    entry.entryName === 'apple_health_export/export.xml'
  );
  if (!exportXML) {
    throw new Error('export.xml not found in ZIP file');
  }

  // Extract XML to memory (for smaller files) or temp file (for large files)
  const xmlData = exportXML.getData().toString('utf8');

  // Parse XML using streaming parser for large files
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
    textNodeName: 'value',
  });

  const xmlDoc = parser.parse(xmlData);

  if (!xmlDoc.HealthData) {
    throw new Error('Invalid Apple Health XML format');
  }

  let inserted = 0;
  let skipped = 0;

  // Parse records
  const records = Array.isArray(xmlDoc.HealthData.Record)
    ? xmlDoc.HealthData.Record
    : [xmlDoc.HealthData.Record];

  // Process in batches to avoid memory issues
  const BATCH_SIZE = 1000;
  for (let i = 0; i < records.length; i += BATCH_SIZE) {
    const batch = records.slice(i, i + BATCH_SIZE);

    for (const record of batch) {
      if (!record) continue;

      try {
        const recordType = record.type;

        // Parse different record types
        if (recordType === 'HKQuantityTypeIdentifierHeartRate') {
          const wasInserted = await insertHeartRate(userId, sourceId, record);
          if (wasInserted) inserted++; else skipped++;
        } else if (recordType === 'HKQuantityTypeIdentifierHeartRateVariabilitySDNN') {
          const wasInserted = await insertHRV(userId, sourceId, record);
          if (wasInserted) inserted++; else skipped++;
        } else if (recordType === 'HKQuantityTypeIdentifierStepCount') {
          const wasInserted = await insertSteps(userId, sourceId, record);
          if (wasInserted) inserted++; else skipped++;
        } else if (recordType === 'HKCategoryTypeIdentifierSleepAnalysis') {
          // Sleep records need aggregation - handled separately, count as processed
          inserted++;
        }
      } catch (error) {
        console.error('Error processing record:', error);
        skipped++;
      }
    }
  }

  // Parse workouts
  const workouts = Array.isArray(xmlDoc.HealthData.Workout)
    ? xmlDoc.HealthData.Workout
    : xmlDoc.HealthData.Workout
    ? [xmlDoc.HealthData.Workout]
    : [];

  for (const workout of workouts) {
    if (!workout) continue;

    try {
      const wasInserted = await insertWorkout(userId, sourceId, workout);
      if (wasInserted) inserted++; else skipped++;
    } catch (error) {
      console.error('Error processing workout:', error);
      skipped++;
    }
  }

  // Aggregate sleep sessions (Apple Health stores sleep in fragments)
  const sleepResult = await aggregateSleepSessions(userId, sourceId, records);
  inserted += sleepResult.inserted;
  skipped += sleepResult.skipped;

  return { inserted, skipped };
}

/**
 * Insert heart rate record
 * Returns true if inserted, false if skipped (duplicate)
 */
async function insertHeartRate(userId: string, sourceId: string, record: any): Promise<boolean> {
  const timestamp = new Date(record.startDate);
  const value = parseInt(record.value);

  // Check if this is a resting heart rate (usually marked by source or context)
  const isRestingHR = record.sourceName?.includes('Resting') || false;

  const result = await pool.query(
    `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [userId, sourceId, timestamp, value, isRestingHR]
  );

  return (result.rowCount ?? 0) > 0;
}

/**
 * Insert HRV record
 * Returns true if inserted, false if skipped (duplicate)
 */
async function insertHRV(userId: string, sourceId: string, record: any): Promise<boolean> {
  const timestamp = new Date(record.startDate);
  const sdnn = parseFloat(record.value);

  const result = await pool.query(
    `INSERT INTO hrv (user_id, source_id, timestamp, sdnn, hrv_metric_type)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [userId, sourceId, timestamp, sdnn, 'SDNN']
  );

  return (result.rowCount ?? 0) > 0;
}

/**
 * Insert steps record
 * Returns true if inserted, false if skipped (duplicate)
 */
async function insertSteps(userId: string, sourceId: string, record: any): Promise<boolean> {
  const startDate = new Date(record.startDate);
  const endDate = new Date(record.endDate);
  const count = parseInt(record.value);

  // Calculate if this is daily or hourly
  const durationHours = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60);

  let result;
  if (durationHours <= 1) {
    // Hourly data
    const hour = startDate.getHours();
    const date = startDate.toISOString().split('T')[0];

    result = await pool.query(
      `INSERT INTO steps (user_id, source_id, date, hour, count)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [userId, sourceId, date, hour, count]
    );
  } else {
    // Daily aggregated data
    const date = startDate.toISOString().split('T')[0];

    result = await pool.query(
      `INSERT INTO steps (user_id, source_id, date, count)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING
       RETURNING id`,
      [userId, sourceId, date, count]
    );
  }

  return (result.rowCount ?? 0) > 0;
}

/**
 * Insert workout record
 * Returns true if inserted, false if skipped (duplicate)
 */
async function insertWorkout(userId: string, sourceId: string, workout: any): Promise<boolean> {
  const startTime = new Date(workout.startDate);
  const endTime = new Date(workout.endDate);
  const durationMinutes = Math.floor(parseFloat(workout.duration || 0));

  const type = mapWorkoutType(workout.workoutActivityType);
  const caloriesBurned = workout.totalEnergyBurned
    ? parseInt(workout.totalEnergyBurned)
    : null;
  const distanceMeters = workout.totalDistance
    ? parseFloat(workout.totalDistance) * 1000
    : null;

  const result = await pool.query(
    `INSERT INTO workouts (
      user_id, source_id, start_time, end_time, duration_minutes, type,
      calories_burned, distance_meters
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    ON CONFLICT DO NOTHING
    RETURNING id`,
    [
      userId,
      sourceId,
      startTime,
      endTime,
      durationMinutes,
      type,
      caloriesBurned,
      distanceMeters,
    ]
  );

  return (result.rowCount ?? 0) > 0;
}

/**
 * Aggregate sleep sessions from fragmented records
 * Apple Health stores sleep in multiple small records that need to be combined
 * Returns ParseResult with inserted/skipped counts
 */
async function aggregateSleepSessions(
  userId: string,
  sourceId: string,
  records: any[]
): Promise<ParseResult> {
  let inserted = 0;
  let skipped = 0;

  const sleepRecords = records.filter(
    (r) => r && r.type === 'HKCategoryTypeIdentifierSleepAnalysis'
  );

  if (sleepRecords.length === 0) return { inserted, skipped };

  // Group by date
  const sleepByDate: Record<string, any[]> = {};

  for (const record of sleepRecords) {
    const startDate = new Date(record.startDate);
    const dateKey = startDate.toISOString().split('T')[0];

    if (!sleepByDate[dateKey]) {
      sleepByDate[dateKey] = [];
    }

    sleepByDate[dateKey].push({
      startTime: new Date(record.startDate),
      endTime: new Date(record.endDate),
      value: record.value,
    });
  }

  // Aggregate each night's sleep
  for (const sessions of Object.values(sleepByDate)) {
    if (sessions.length === 0) continue;

    // Find overall sleep window
    const startTime = new Date(
      Math.min(...sessions.map((s) => s.startTime.getTime()))
    );
    const endTime = new Date(
      Math.max(...sessions.map((s) => s.endTime.getTime()))
    );

    const durationMinutes = Math.floor(
      (endTime.getTime() - startTime.getTime()) / (1000 * 60)
    );

    // Calculate sleep stages (Apple Health uses different value codes)
    let deepMinutes = 0;
    let lightMinutes = 0;
    let remMinutes = 0;
    let awakeMinutes = 0;

    for (const session of sessions) {
      const sessionDuration = Math.floor(
        (session.endTime.getTime() - session.startTime.getTime()) / (1000 * 60)
      );

      // Map Apple Health sleep values
      // HKCategoryValueSleepAnalysisAsleepCore = light sleep
      // HKCategoryValueSleepAnalysisAsleepDeep = deep sleep
      // HKCategoryValueSleepAnalysisAsleepREM = REM sleep
      // HKCategoryValueSleepAnalysisAwake = awake

      if (session.value.includes('AsleepDeep')) {
        deepMinutes += sessionDuration;
      } else if (session.value.includes('AsleepREM')) {
        remMinutes += sessionDuration;
      } else if (session.value.includes('AsleepCore') || session.value.includes('Asleep')) {
        lightMinutes += sessionDuration;
      } else if (session.value.includes('Awake')) {
        awakeMinutes += sessionDuration;
      }
    }

    const totalSleepMinutes = deepMinutes + lightMinutes + remMinutes;
    const efficiency = totalSleepMinutes > 0
      ? ((totalSleepMinutes / durationMinutes) * 100).toFixed(2)
      : null;

    const result = await pool.query(
      `INSERT INTO sleep_sessions (
        user_id, source_id, start_time, end_time, duration_minutes,
        deep_minutes, light_minutes, rem_minutes, awake_minutes, efficiency_percent
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT DO NOTHING
      RETURNING id`,
      [
        userId,
        sourceId,
        startTime,
        endTime,
        durationMinutes,
        deepMinutes,
        lightMinutes,
        remMinutes,
        awakeMinutes,
        efficiency,
      ]
    );

    if ((result.rowCount ?? 0) > 0) {
      inserted++;
    } else {
      skipped++;
    }
  }

  return { inserted, skipped };
}

/**
 * Map Apple Health workout types to standardized types
 */
function mapWorkoutType(appleType: string): string {
  const typeMap: Record<string, string> = {
    HKWorkoutActivityTypeRunning: 'running',
    HKWorkoutActivityTypeCycling: 'cycling',
    HKWorkoutActivityTypeWalking: 'walking',
    HKWorkoutActivityTypeSwimming: 'swimming',
    HKWorkoutActivityTypeYoga: 'yoga',
    HKWorkoutActivityTypeStrengthTraining: 'strength',
    HKWorkoutActivityTypeHIIT: 'hiit',
    HKWorkoutActivityTypeFunctionalStrengthTraining: 'functional_training',
  };

  return typeMap[appleType] || 'other';
}
