import FitParser from 'fit-file-parser';
import fs from 'fs';
import pool from '../config/database';
import { ParseResult } from '../services/fileProcessingService';

/**
 * Parse Garmin .FIT file
 * Uses fit-file-parser library to decode binary FIT format
 */
export async function parseGarminFIT(
  userId: string,
  sourceId: string,
  filePath: string
): Promise<ParseResult> {
  console.log('Parsing Garmin FIT file:', filePath);

  const fitParser = new FitParser({
    force: true,
    speedUnit: 'km/h',
    lengthUnit: 'km',
    temperatureUnit: 'celsius',
    elapsedRecordField: true,
    mode: 'both',
  });

  // Read file
  const fileBuffer = fs.readFileSync(filePath);

  return new Promise((resolve, reject) => {
    fitParser.parse(fileBuffer, async (error: any, data: any) => {
      if (error) {
        reject(new Error(`FIT parse error: ${error}`));
        return;
      }

      try {
        let inserted = 0;
        let skipped = 0;

        // Parse session data (workout summary)
        if (data.sessions && data.sessions.length > 0) {
          for (const session of data.sessions) {
            const wasInserted = await insertWorkoutSession(userId, sourceId, session);
            if (wasInserted) inserted++; else skipped++;
          }
        }

        // Parse record data (time-series HR, GPS, etc.)
        if (data.records && data.records.length > 0) {
          for (const record of data.records) {
            if (record.heart_rate) {
              const wasInserted = await insertHeartRateFromRecord(userId, sourceId, record);
              if (wasInserted) inserted++; else skipped++;
            }
          }
        }

        resolve({ inserted, skipped });
      } catch (err: any) {
        reject(err);
      }
    });
  });
}

/**
 * Insert workout session from FIT data
 * Returns true if inserted, false if skipped (duplicate)
 */
async function insertWorkoutSession(
  userId: string,
  sourceId: string,
  session: any
): Promise<boolean> {
  const startTime = new Date(session.start_time);
  const endTime = new Date(
    startTime.getTime() + (session.total_timer_time || 0) * 1000
  );

  const durationMinutes = Math.floor((session.total_timer_time || 0) / 60);
  const type = mapGarminSport(session.sport);
  const caloriesBurned = session.total_calories || null;
  const distanceMeters = session.total_distance
    ? session.total_distance * 1000
    : null;
  const avgHeartRate = session.avg_heart_rate || null;
  const maxHeartRate = session.max_heart_rate || null;
  const elevationGain = session.total_ascent || null;

  const result = await pool.query(
    `INSERT INTO workouts (
      user_id, source_id, start_time, end_time, duration_minutes, type,
      calories_burned, distance_meters, avg_heart_rate, max_heart_rate, elevation_gain
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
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
      avgHeartRate,
      maxHeartRate,
      elevationGain,
    ]
  );

  return (result.rowCount ?? 0) > 0;
}

/**
 * Insert heart rate from record data
 * Returns true if inserted, false if skipped (duplicate)
 */
async function insertHeartRateFromRecord(
  userId: string,
  sourceId: string,
  record: any
): Promise<boolean> {
  if (!record.timestamp || !record.heart_rate) return false;

  const timestamp = new Date(record.timestamp);
  const value = record.heart_rate;

  const result = await pool.query(
    `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [userId, sourceId, timestamp, value, false]
  );

  return (result.rowCount ?? 0) > 0;
}

/**
 * Map Garmin sport types to standardized types
 */
function mapGarminSport(sport: string): string {
  const sportMap: Record<string, string> = {
    running: 'running',
    cycling: 'cycling',
    walking: 'walking',
    swimming: 'swimming',
    generic: 'other',
    fitness_equipment: 'gym',
    training: 'training',
  };

  return sportMap[sport?.toLowerCase()] || 'other';
}
