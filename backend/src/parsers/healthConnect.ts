import fs from 'fs';
import AdmZip from 'adm-zip';
import pool from '../config/database';

/**
 * Parse Health Connect export (Android 14+)
 * ZIP containing multiple JSON files for different data types
 */
export async function parseHealthConnect(
  userId: string,
  sourceId: string,
  filePath: string
): Promise<number> {
  console.log('Parsing Health Connect export:', filePath);

  const zip = new AdmZip(filePath);
  const zipEntries = zip.getEntries();

  let recordsProcessed = 0;

  for (const entry of zipEntries) {
    if (!entry.entryName.endsWith('.json')) continue;

    const jsonData = JSON.parse(entry.getData().toString('utf8'));

    try {
      const dataType = jsonData.dataType;

      if (dataType === 'Steps') {
        recordsProcessed += await parseStepsJSON(userId, sourceId, jsonData);
      } else if (dataType === 'HeartRate') {
        recordsProcessed += await parseHeartRateJSON(userId, sourceId, jsonData);
      } else if (dataType === 'SleepSession') {
        recordsProcessed += await parseSleepJSON(userId, sourceId, jsonData);
      } else if (dataType === 'ExerciseSession') {
        recordsProcessed += await parseExerciseJSON(userId, sourceId, jsonData);
      } else if (dataType === 'HeartRateVariabilityRmssd') {
        recordsProcessed += await parseHRVJSON(userId, sourceId, jsonData);
      }
    } catch (error) {
      console.error(`Error parsing ${entry.entryName}:`, error);
    }
  }

  return recordsProcessed;
}

/**
 * Parse steps JSON
 */
async function parseStepsJSON(userId: string, sourceId: string, data: any): Promise<number> {
  const records = data.records || [];
  let count = 0;

  for (const record of records) {
    try {
      const startTime = new Date(record.startTime);
      const date = startTime.toISOString().split('T')[0];
      const steps = record.count || 0;

      if (steps === 0) continue;

      await pool.query(
        `INSERT INTO steps (user_id, source_id, date, count)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING`,
        [userId, sourceId, date, steps]
      );

      count++;
    } catch (error) {
      console.error('Error inserting steps:', error);
    }
  }

  return count;
}

/**
 * Parse heart rate JSON
 */
async function parseHeartRateJSON(
  userId: string,
  sourceId: string,
  data: any
): Promise<number> {
  const records = data.records || [];
  let count = 0;

  for (const record of records) {
    try {
      const timestamp = new Date(record.time);
      const value = record.beatsPerMinute || 0;

      if (value === 0) continue;

      await pool.query(
        `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING`,
        [userId, sourceId, timestamp, value, false]
      );

      count++;
    } catch (error) {
      console.error('Error inserting heart rate:', error);
    }
  }

  return count;
}

/**
 * Parse sleep JSON
 */
async function parseSleepJSON(userId: string, sourceId: string, data: any): Promise<number> {
  const records = data.records || [];
  let count = 0;

  for (const record of records) {
    try {
      const startTime = new Date(record.startTime);
      const endTime = new Date(record.endTime);
      const durationMinutes = Math.floor(
        (endTime.getTime() - startTime.getTime()) / (1000 * 60)
      );

      // Calculate stage minutes
      let deepMinutes = 0;
      let lightMinutes = 0;
      let remMinutes = 0;
      let awakeMinutes = 0;

      const stages = record.stages || [];
      for (const stage of stages) {
        const stageDuration = Math.floor(
          (new Date(stage.endTime).getTime() - new Date(stage.startTime).getTime()) /
            (1000 * 60)
        );

        const stageType = stage.stage;
        if (stageType === 'DEEP') {
          deepMinutes += stageDuration;
        } else if (stageType === 'LIGHT') {
          lightMinutes += stageDuration;
        } else if (stageType === 'REM') {
          remMinutes += stageDuration;
        } else if (stageType === 'AWAKE') {
          awakeMinutes += stageDuration;
        }
      }

      const totalSleep = deepMinutes + lightMinutes + remMinutes;
      const efficiency = totalSleep > 0 ? (totalSleep / durationMinutes) * 100 : null;

      await pool.query(
        `INSERT INTO sleep_sessions (
          user_id, source_id, start_time, end_time, duration_minutes,
          deep_minutes, light_minutes, rem_minutes, awake_minutes, efficiency_percent
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        ON CONFLICT DO NOTHING`,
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

      count++;
    } catch (error) {
      console.error('Error inserting sleep:', error);
    }
  }

  return count;
}

/**
 * Parse exercise JSON
 */
async function parseExerciseJSON(userId: string, sourceId: string, data: any): Promise<number> {
  const records = data.records || [];
  let count = 0;

  for (const record of records) {
    try {
      const startTime = new Date(record.startTime);
      const endTime = new Date(record.endTime);
      const durationMinutes = Math.floor(
        (endTime.getTime() - startTime.getTime()) / (1000 * 60)
      );

      const type = record.exerciseType?.toLowerCase() || 'other';

      await pool.query(
        `INSERT INTO workouts (
          user_id, source_id, start_time, end_time, duration_minutes, type
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT DO NOTHING`,
        [userId, sourceId, startTime, endTime, durationMinutes, type]
      );

      count++;
    } catch (error) {
      console.error('Error inserting exercise:', error);
    }
  }

  return count;
}

/**
 * Parse HRV JSON
 */
async function parseHRVJSON(userId: string, sourceId: string, data: any): Promise<number> {
  const records = data.records || [];
  let count = 0;

  for (const record of records) {
    try {
      const timestamp = new Date(record.time);
      const rmssd = record.heartRateVariabilityMillis || 0;

      if (rmssd === 0) continue;

      await pool.query(
        `INSERT INTO hrv (user_id, source_id, timestamp, rmssd, hrv_metric_type)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING`,
        [userId, sourceId, timestamp, rmssd, 'RMSSD']
      );

      count++;
    } catch (error) {
      console.error('Error inserting HRV:', error);
    }
  }

  return count;
}
