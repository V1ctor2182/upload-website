import fs from 'fs';
import pool from '../config/database';

/**
 * Parse Xiaomi Mi Fitness export (JSON format)
 */
export async function parseXiaomiMiFitness(
  userId: string,
  sourceId: string,
  filePath: string
): Promise<number> {
  console.log('Parsing Xiaomi Mi Fitness export:', filePath);

  const fileContent = fs.readFileSync(filePath, 'utf8');
  const data = JSON.parse(fileContent);

  let recordsProcessed = 0;

  // Parse steps
  if (data.data?.steps) {
    for (const record of data.data.steps) {
      try {
        const date = record.date;
        const count = record.count || 0;

        if (count === 0) continue;

        await pool.query(
          `INSERT INTO steps (user_id, source_id, date, count)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING`,
          [userId, sourceId, date, count]
        );

        recordsProcessed++;
      } catch (error) {
        console.error('Error inserting steps:', error);
      }
    }
  }

  // Parse heart rate
  if (data.data?.heartRate) {
    for (const record of data.data.heartRate) {
      try {
        // Xiaomi uses Asia/Shanghai timezone by default
        const timestamp = new Date(record.timestamp);
        const value = record.value || 0;

        if (value === 0) continue;

        await pool.query(
          `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT DO NOTHING`,
          [userId, sourceId, timestamp, value, false]
        );

        recordsProcessed++;
      } catch (error) {
        console.error('Error inserting heart rate:', error);
      }
    }
  }

  // Parse sleep
  if (data.data?.sleep) {
    for (const record of data.data.sleep) {
      try {
        const startTime = new Date(record.startTime);
        const endTime = new Date(record.endTime);
        const durationMinutes = Math.floor(
          (endTime.getTime() - startTime.getTime()) / (1000 * 60)
        );

        const deepMinutes = record.deepSleep || 0;
        const lightMinutes = record.lightSleep || 0;
        const remMinutes = record.remSleep || 0;
        const awakeMinutes = record.awake || 0;

        const totalSleep = deepMinutes + lightMinutes + remMinutes;
        const efficiency = totalSleep > 0 ? (totalSleep / durationMinutes) * 100 : null;

        await pool.query(
          `INSERT INTO sleep_sessions (
            user_id, source_id, start_time, end_time, duration_minutes,
            deep_minutes, light_minutes, rem_minutes, awake_minutes, efficiency_percent, sleep_score
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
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
            record.score || null,
          ]
        );

        recordsProcessed++;
      } catch (error) {
        console.error('Error inserting sleep:', error);
      }
    }
  }

  return recordsProcessed;
}
