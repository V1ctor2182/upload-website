import AdmZip from 'adm-zip';
import pool from '../config/database';
import { ParseResult } from '../services/fileProcessingService';

/**
 * Parse Health Connect export (Android 14+)
 * ZIP containing multiple JSON files for different data types
 */
export async function parseHealthConnect(
  userId: string,
  sourceId: string,
  filePath: string
): Promise<ParseResult> {
  console.log('Parsing Health Connect export:', filePath);

  const zip = new AdmZip(filePath);
  const zipEntries = zip.getEntries();

  let inserted = 0;
  let skipped = 0;

  for (const entry of zipEntries) {
    if (!entry.entryName.endsWith('.json')) continue;

    const jsonData = JSON.parse(entry.getData().toString('utf8'));

    try {
      const dataType = jsonData.dataType;
      let result: ParseResult;

      if (dataType === 'Steps') {
        result = await parseStepsJSON(userId, sourceId, jsonData);
        inserted += result.inserted;
        skipped += result.skipped;
      } else if (dataType === 'HeartRate') {
        result = await parseHeartRateJSON(userId, sourceId, jsonData);
        inserted += result.inserted;
        skipped += result.skipped;
      } else if (dataType === 'SleepSession') {
        result = await parseSleepJSON(userId, sourceId, jsonData);
        inserted += result.inserted;
        skipped += result.skipped;
      } else if (dataType === 'ExerciseSession') {
        result = await parseExerciseJSON(userId, sourceId, jsonData);
        inserted += result.inserted;
        skipped += result.skipped;
      } else if (dataType === 'HeartRateVariabilityRmssd') {
        result = await parseHRVJSON(userId, sourceId, jsonData);
        inserted += result.inserted;
        skipped += result.skipped;
      }
    } catch (error) {
      console.error(`Error parsing ${entry.entryName}:`, error);
    }
  }

  return { inserted, skipped };
}

/**
 * Parse steps JSON
 */
async function parseStepsJSON(userId: string, sourceId: string, data: any): Promise<ParseResult> {
  const records = data.records || [];
  let inserted = 0;
  let skipped = 0;

  for (const record of records) {
    try {
      const startTime = new Date(record.startTime);
      const date = startTime.toISOString().split('T')[0];
      const steps = record.count || 0;

      if (steps === 0) continue;

      const result = await pool.query(
        `INSERT INTO steps (user_id, source_id, date, count)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [userId, sourceId, date, steps]
      );

      if ((result.rowCount ?? 0) > 0) inserted++; else skipped++;
    } catch (error) {
      console.error('Error inserting steps:', error);
      skipped++;
    }
  }

  return { inserted, skipped };
}

/**
 * Parse heart rate JSON
 */
async function parseHeartRateJSON(
  userId: string,
  sourceId: string,
  data: any
): Promise<ParseResult> {
  const records = data.records || [];
  let inserted = 0;
  let skipped = 0;

  for (const record of records) {
    try {
      const timestamp = new Date(record.time);
      const value = record.beatsPerMinute || 0;

      if (value === 0) continue;

      const result = await pool.query(
        `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [userId, sourceId, timestamp, value, false]
      );

      if ((result.rowCount ?? 0) > 0) inserted++; else skipped++;
    } catch (error) {
      console.error('Error inserting heart rate:', error);
      skipped++;
    }
  }

  return { inserted, skipped };
}

/**
 * Parse sleep JSON
 */
async function parseSleepJSON(userId: string, sourceId: string, data: any): Promise<ParseResult> {
  const records = data.records || [];
  let inserted = 0;
  let skipped = 0;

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

      if ((result.rowCount ?? 0) > 0) inserted++; else skipped++;
    } catch (error) {
      console.error('Error inserting sleep:', error);
      skipped++;
    }
  }

  return { inserted, skipped };
}

/**
 * Parse exercise JSON
 */
async function parseExerciseJSON(userId: string, sourceId: string, data: any): Promise<ParseResult> {
  const records = data.records || [];
  let inserted = 0;
  let skipped = 0;

  for (const record of records) {
    try {
      const startTime = new Date(record.startTime);
      const endTime = new Date(record.endTime);
      const durationMinutes = Math.floor(
        (endTime.getTime() - startTime.getTime()) / (1000 * 60)
      );

      const type = record.exerciseType?.toLowerCase() || 'other';

      const result = await pool.query(
        `INSERT INTO workouts (
          user_id, source_id, start_time, end_time, duration_minutes, type
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT DO NOTHING
        RETURNING id`,
        [userId, sourceId, startTime, endTime, durationMinutes, type]
      );

      if ((result.rowCount ?? 0) > 0) inserted++; else skipped++;
    } catch (error) {
      console.error('Error inserting exercise:', error);
      skipped++;
    }
  }

  return { inserted, skipped };
}

/**
 * Parse HRV JSON
 */
async function parseHRVJSON(userId: string, sourceId: string, data: any): Promise<ParseResult> {
  const records = data.records || [];
  let inserted = 0;
  let skipped = 0;

  for (const record of records) {
    try {
      const timestamp = new Date(record.time);
      const rmssd = record.heartRateVariabilityMillis || 0;

      if (rmssd === 0) continue;

      const result = await pool.query(
        `INSERT INTO hrv (user_id, source_id, timestamp, rmssd, hrv_metric_type)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [userId, sourceId, timestamp, rmssd, 'RMSSD']
      );

      if ((result.rowCount ?? 0) > 0) inserted++; else skipped++;
    } catch (error) {
      console.error('Error inserting HRV:', error);
      skipped++;
    }
  }

  return { inserted, skipped };
}
