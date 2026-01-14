import fs from 'fs';
import { parse } from 'csv-parse/sync';
import { XMLParser } from 'fast-xml-parser';
import pool from '../config/database';
import { ParseResult } from '../services/fileProcessingService';

/**
 * Parse Polar/Suunto files (TCX or CSV format)
 */
export async function parsePolarSuunto(
  userId: string,
  sourceId: string,
  filePath: string
): Promise<ParseResult> {
  const ext = filePath.toLowerCase().split('.').pop();

  if (ext === 'tcx') {
    return parseTCX(userId, sourceId, filePath);
  } else if (ext === 'csv') {
    return parseCSV(userId, sourceId, filePath);
  } else {
    throw new Error(`Unsupported file format: ${ext}`);
  }
}

/**
 * Parse TCX (Training Center XML) file
 */
async function parseTCX(userId: string, sourceId: string, filePath: string): Promise<ParseResult> {
  console.log('Parsing TCX file:', filePath);

  const xmlData = fs.readFileSync(filePath, 'utf8');

  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '',
  });

  const xmlDoc = parser.parse(xmlData);

  if (!xmlDoc.TrainingCenterDatabase) {
    throw new Error('Invalid TCX format');
  }

  const activities = xmlDoc.TrainingCenterDatabase.Activities?.Activity || [];
  const activityArray = Array.isArray(activities) ? activities : [activities];

  let inserted = 0;
  let skipped = 0;

  for (const activity of activityArray) {
    if (!activity) continue;

    try {
      const lap = Array.isArray(activity.Lap) ? activity.Lap[0] : activity.Lap;

      if (!lap) continue;

      const startTime = new Date(lap.StartTime || activity.Id);
      const durationSeconds = parseFloat(lap.TotalTimeSeconds || 0);
      const durationMinutes = Math.floor(durationSeconds / 60);
      const distanceMeters = parseFloat(lap.DistanceMeters || 0);
      const calories = parseInt(lap.Calories || 0);

      const avgHR = lap.AverageHeartRateBpm?.Value || null;
      const maxHR = lap.MaximumHeartRateBpm?.Value || null;

      const endTime = new Date(startTime.getTime() + durationSeconds * 1000);
      const type = activity.Sport?.toLowerCase() || 'other';

      const result = await pool.query(
        `INSERT INTO workouts (
          user_id, source_id, start_time, end_time, duration_minutes, type,
          calories_burned, distance_meters, avg_heart_rate, max_heart_rate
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
          type,
          calories,
          distanceMeters,
          avgHR,
          maxHR,
        ]
      );

      if ((result.rowCount ?? 0) > 0) inserted++; else skipped++;

      // Parse trackpoint heart rate data
      const track = lap.Track;
      if (track && track.Trackpoint) {
        const trackpoints = Array.isArray(track.Trackpoint)
          ? track.Trackpoint
          : [track.Trackpoint];

        for (const point of trackpoints) {
          if (point && point.HeartRateBpm?.Value) {
            const timestamp = new Date(point.Time);
            const hr = parseInt(point.HeartRateBpm.Value);

            const hrResult = await pool.query(
              `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
               VALUES ($1, $2, $3, $4, $5)
               ON CONFLICT DO NOTHING
               RETURNING id`,
              [userId, sourceId, timestamp, hr, false]
            );

            if ((hrResult.rowCount ?? 0) > 0) inserted++; else skipped++;
          }
        }
      }
    } catch (error) {
      console.error('Error parsing TCX activity:', error);
      skipped++;
    }
  }

  return { inserted, skipped };
}

/**
 * Parse CSV file (for summary data)
 */
async function parseCSV(userId: string, sourceId: string, filePath: string): Promise<ParseResult> {
  console.log('Parsing CSV file:', filePath);

  const csvData = fs.readFileSync(filePath, 'utf8');
  const records = parse(csvData, {
    columns: true,
    skip_empty_lines: true,
  });

  let inserted = 0;
  let skipped = 0;

  for (const record of records) {
    try {
      // Generic CSV parser - adapt based on column names
      if (record.Date && record.Sport && record.Duration) {
        // Workout summary
        const date = new Date(record.Date);
        const durationParts = record.Duration.split(':');
        const durationMinutes =
          parseInt(durationParts[0]) * 60 + parseInt(durationParts[1]);

        const type = record.Sport?.toLowerCase() || 'other';
        const distance = parseFloat(record['Distance (km)'] || 0) * 1000;
        const calories = parseInt(record['Calories (kcal)'] || 0);
        const avgHR = parseInt(record['Avg HR (bpm)'] || 0) || null;
        const maxHR = parseInt(record['Max HR (bpm)'] || 0) || null;

        const endTime = new Date(date.getTime() + durationMinutes * 60 * 1000);

        const result = await pool.query(
          `INSERT INTO workouts (
            user_id, source_id, start_time, end_time, duration_minutes, type,
            calories_burned, distance_meters, avg_heart_rate, max_heart_rate
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          ON CONFLICT DO NOTHING
          RETURNING id`,
          [
            userId,
            sourceId,
            date,
            endTime,
            durationMinutes,
            type,
            calories,
            distance,
            avgHR,
            maxHR,
          ]
        );

        if ((result.rowCount ?? 0) > 0) inserted++; else skipped++;
      }
    } catch (error) {
      console.error('Error parsing CSV record:', error);
      skipped++;
    }
  }

  return { inserted, skipped };
}
