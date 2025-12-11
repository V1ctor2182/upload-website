import fs from 'fs';
import AdmZip from 'adm-zip';
import { parse } from 'csv-parse/sync';
import pool from '../config/database';

/**
 * Parse Samsung Health export ZIP
 * Contains multiple CSV files for different data types
 */
export async function parseSamsungHealth(
  userId: string,
  sourceId: string,
  filePath: string
): Promise<number> {
  console.log('Parsing Samsung Health export:', filePath);

  const zip = new AdmZip(filePath);
  const zipEntries = zip.getEntries();

  let recordsProcessed = 0;

  for (const entry of zipEntries) {
    if (!entry.entryName.endsWith('.csv')) continue;

    const csvData = entry.getData().toString('utf8');

    try {
      if (entry.entryName.includes('heart_rate')) {
        recordsProcessed += await parseHeartRateCSV(userId, sourceId, csvData);
      } else if (entry.entryName.includes('sleep')) {
        recordsProcessed += await parseSleepCSV(userId, sourceId, csvData);
      } else if (entry.entryName.includes('step_count')) {
        recordsProcessed += await parseStepsCSV(userId, sourceId, csvData);
      } else if (entry.entryName.includes('exercise')) {
        recordsProcessed += await parseExerciseCSV(userId, sourceId, csvData);
      }
    } catch (error) {
      console.error(`Error parsing ${entry.entryName}:`, error);
    }
  }

  return recordsProcessed;
}

/**
 * Parse heart rate CSV
 */
async function parseHeartRateCSV(
  userId: string,
  sourceId: string,
  csvData: string
): Promise<number> {
  const records = parse(csvData, {
    columns: true,
    skip_empty_lines: true,
  });

  let count = 0;

  for (const record of records) {
    try {
      const timestamp = new Date(record.start_time);
      const value = parseInt(record.heart_rate);

      if (isNaN(value) || value === 0) continue;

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
 * Parse sleep CSV
 */
async function parseSleepCSV(
  userId: string,
  sourceId: string,
  csvData: string
): Promise<number> {
  const records = parse(csvData, {
    columns: true,
    skip_empty_lines: true,
  });

  let count = 0;

  for (const record of records) {
    try {
      const startTime = new Date(record.start_time);
      const endTime = new Date(record.end_time);

      // Duration is in milliseconds, convert to minutes
      const durationMinutes = parseInt(record.sleep_duration || 0) / 60000;
      const efficiency = parseFloat(record.sleep_efficiency || 0);

      await pool.query(
        `INSERT INTO sleep_sessions (
          user_id, source_id, start_time, end_time, duration_minutes, efficiency_percent
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT DO NOTHING`,
        [userId, sourceId, startTime, endTime, durationMinutes, efficiency]
      );

      count++;
    } catch (error) {
      console.error('Error inserting sleep:', error);
    }
  }

  return count;
}

/**
 * Parse steps CSV
 */
async function parseStepsCSV(
  userId: string,
  sourceId: string,
  csvData: string
): Promise<number> {
  const records = parse(csvData, {
    columns: true,
    skip_empty_lines: true,
  });

  let count = 0;

  for (const record of records) {
    try {
      const startTime = new Date(record.start_time);
      const date = startTime.toISOString().split('T')[0];
      const steps = parseInt(record.count || 0);

      if (steps === 0) continue;

      // Check if hourly or daily
      const endTime = new Date(record.end_time);
      const durationHours = (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);

      if (durationHours <= 1) {
        await pool.query(
          `INSERT INTO steps (user_id, source_id, date, hour, count)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT DO NOTHING`,
          [userId, sourceId, date, startTime.getHours(), steps]
        );
      } else {
        await pool.query(
          `INSERT INTO steps (user_id, source_id, date, count)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING`,
          [userId, sourceId, date, steps]
        );
      }

      count++;
    } catch (error) {
      console.error('Error inserting steps:', error);
    }
  }

  return count;
}

/**
 * Parse exercise CSV
 */
async function parseExerciseCSV(
  userId: string,
  sourceId: string,
  csvData: string
): Promise<number> {
  const records = parse(csvData, {
    columns: true,
    skip_empty_lines: true,
  });

  let count = 0;

  for (const record of records) {
    try {
      const startTime = new Date(record.start_time);
      const endTime = new Date(record.end_time);
      const durationMinutes = Math.floor(
        (endTime.getTime() - startTime.getTime()) / (1000 * 60)
      );

      const type = record.exercise_type || 'other';
      const caloriesBurned = parseInt(record.calorie || 0) || null;
      const distanceMeters = parseFloat(record.distance || 0) || null;

      await pool.query(
        `INSERT INTO workouts (
          user_id, source_id, start_time, end_time, duration_minutes, type,
          calories_burned, distance_meters
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT DO NOTHING`,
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

      count++;
    } catch (error) {
      console.error('Error inserting exercise:', error);
    }
  }

  return count;
}
