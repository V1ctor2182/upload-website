/**
 * Health Data Repository
 * Implements data access layer for all health metrics
 * Handles timezone normalization, deduplication, and aggregations
 *
 * Milestone 5 - D5.6 Data Access Layer
 */

import pool from '../config/database';
import { Pool, QueryResult } from 'pg';

export interface HeartRateRecord {
  id?: string;
  userId: string;
  sourceId: string;
  timestamp: Date; // Always UTC
  value: number;
  restingHr?: boolean;
  originalTimezone?: string; // e.g., "-0500", "UTC"
  deviceName?: string;
}

export interface HRVRecord {
  id?: string;
  userId: string;
  sourceId: string;
  timestamp: Date;
  rmssd?: number;
  sdnn?: number;
  hrvMetricType?: string;
  originalTimezone?: string;
  deviceName?: string;
}

export interface SleepSession {
  id?: string;
  userId: string;
  sourceId: string;
  startTime: Date; // UTC
  endTime: Date; // UTC
  durationMinutes: number;
  deepMinutes?: number;
  lightMinutes?: number;
  remMinutes?: number;
  awakeMinutes?: number;
  efficiencyPercent?: number;
  sleepScore?: number;
  sleepDay?: string; // Date string in user's timezone
  originalTimezone?: string;
  deviceName?: string;
}

export interface StepsRecord {
  id?: string;
  userId: string;
  sourceId: string;
  date: string; // YYYY-MM-DD
  hour?: number; // 0-23, or null for daily total
  count: number;
  originalTimezone?: string;
}

export interface WorkoutRecord {
  id?: string;
  userId: string;
  sourceId: string;
  startTime: Date;
  endTime: Date;
  durationMinutes: number;
  type: string;
  caloriesBurned?: number;
  distanceMeters?: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  elevationGain?: number;
  originalTimezone?: string;
  deviceName?: string;
}

export interface DailyHealthSummary {
  date: string;
  totalSleepMinutes?: number;
  sleepEfficiencyPercent?: number;
  sleepScore?: number;
  totalSteps?: number;
  workoutCount?: number;
  workoutDurationMinutes?: number;
  caloriesBurned?: number;
  restingHr?: number;
  avgHr?: number;
  maxHr?: number;
  avgHrv?: number;
  hasSleepData: boolean;
  hasHeartRateData: boolean;
  hasStepsData: boolean;
  hasWorkoutData: boolean;
  hasHrvData: boolean;
}

export class HealthDataRepository {
  private pool: Pool;

  constructor(dbPool: Pool = pool) {
    this.pool = dbPool;
  }

  // =========================================================================
  // HEART RATE METHODS
  // =========================================================================

  /**
   * Insert heart rate records in batch (with deduplication)
   * Uses ON CONFLICT to handle duplicates automatically
   */
  async insertHeartRateBatch(records: HeartRateRecord[]): Promise<{ inserted: number; skipped: number }> {
    if (records.length === 0) return { inserted: 0, skipped: 0 };

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      let inserted = 0;
      let skipped = 0;

      const query = `
        INSERT INTO heart_rate (
          user_id, source_id, timestamp, value, resting_hr,
          original_timezone, device_name
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (user_id, source_id, timestamp, resting_hr) DO NOTHING
        RETURNING id
      `;

      for (const record of records) {
        const result = await client.query(query, [
          record.userId,
          record.sourceId,
          record.timestamp,
          record.value,
          record.restingHr || false,
          record.originalTimezone || 'UTC',
          record.deviceName
        ]);

        if (result.rowCount && result.rowCount > 0) {
          inserted++;
        } else {
          skipped++;
        }
      }

      await client.query('COMMIT');
      return { inserted, skipped };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Get heart rate data for a specific date range
   * Returns data in user's local timezone for display
   */
  async getHeartRateRange(
    userId: string,
    startDate: Date,
    endDate: Date,
    sourceId?: string
  ): Promise<HeartRateRecord[]> {
    let query = `
      SELECT
        id,
        user_id AS "userId",
        source_id AS "sourceId",
        timestamp,
        value,
        resting_hr AS "restingHr",
        original_timezone AS "originalTimezone",
        device_name AS "deviceName"
      FROM heart_rate
      WHERE user_id = $1
        AND timestamp >= $2
        AND timestamp < $3
    `;

    const params: any[] = [userId, startDate, endDate];

    if (sourceId) {
      query += ` AND source_id = $4`;
      params.push(sourceId);
    }

    query += ` ORDER BY timestamp ASC`;

    const result = await this.pool.query(query, params);
    return result.rows;
  }

  /**
   * Get daily heart rate summary (fast, uses aggregation table)
   */
  async getHeartRateDailySummary(userId: string, date: string) {
    const query = `
      SELECT
        date,
        SUM(count) AS total_readings,
        AVG(avg_value) AS avg_hr,
        MIN(min_value) AS min_hr,
        MAX(max_value) AS max_hr,
        MIN(resting_hr) AS resting_hr,
        MIN(resting_hr_time) AS resting_hr_time
      FROM heart_rate_daily
      WHERE user_id = $1 AND date = $2
      GROUP BY date
    `;

    const result = await this.pool.query(query, [userId, date]);
    return result.rows[0] || null;
  }

  /**
   * Get hourly heart rate summary for a day (for charts)
   */
  async getHeartRateHourlySummary(userId: string, date: string) {
    const query = `
      SELECT
        hour_start,
        SUM(count) AS readings,
        AVG(avg_value) AS avg_hr,
        MIN(min_value) AS min_hr,
        MAX(max_value) AS max_hr
      FROM heart_rate_hourly
      WHERE user_id = $1
        AND hour_start >= $2::date
        AND hour_start < ($2::date + INTERVAL '1 day')
      GROUP BY hour_start
      ORDER BY hour_start ASC
    `;

    const result = await this.pool.query(query, [userId, date]);
    return result.rows;
  }

  // =========================================================================
  // HRV METHODS
  // =========================================================================

  async insertHRVBatch(records: HRVRecord[]): Promise<{ inserted: number; skipped: number }> {
    if (records.length === 0) return { inserted: 0, skipped: 0 };

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      let inserted = 0;
      let skipped = 0;

      const query = `
        INSERT INTO hrv (
          user_id, source_id, timestamp, rmssd, sdnn,
          hrv_metric_type, original_timezone, device_name
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
        ON CONFLICT (user_id, source_id, timestamp) DO NOTHING
        RETURNING id
      `;

      for (const record of records) {
        const result = await client.query(query, [
          record.userId,
          record.sourceId,
          record.timestamp,
          record.rmssd,
          record.sdnn,
          record.hrvMetricType,
          record.originalTimezone || 'UTC',
          record.deviceName
        ]);

        if (result.rowCount && result.rowCount > 0) {
          inserted++;
        } else {
          skipped++;
        }
      }

      await client.query('COMMIT');
      return { inserted, skipped };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // =========================================================================
  // SLEEP METHODS
  // =========================================================================

  async insertSleepSession(session: SleepSession): Promise<string> {
    const query = `
      INSERT INTO sleep_sessions (
        user_id, source_id, start_time, end_time, duration_minutes,
        deep_minutes, light_minutes, rem_minutes, awake_minutes,
        efficiency_percent, sleep_score, sleep_day,
        original_timezone, device_name
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      ON CONFLICT (user_id, source_id, start_time) DO UPDATE SET
        end_time = EXCLUDED.end_time,
        duration_minutes = EXCLUDED.duration_minutes,
        deep_minutes = EXCLUDED.deep_minutes,
        light_minutes = EXCLUDED.light_minutes,
        rem_minutes = EXCLUDED.rem_minutes,
        awake_minutes = EXCLUDED.awake_minutes,
        efficiency_percent = EXCLUDED.efficiency_percent,
        sleep_score = EXCLUDED.sleep_score,
        sleep_day = EXCLUDED.sleep_day
      RETURNING id
    `;

    const result = await this.pool.query(query, [
      session.userId,
      session.sourceId,
      session.startTime,
      session.endTime,
      session.durationMinutes,
      session.deepMinutes,
      session.lightMinutes,
      session.remMinutes,
      session.awakeMinutes,
      session.efficiencyPercent,
      session.sleepScore,
      session.sleepDay,
      session.originalTimezone || 'UTC',
      session.deviceName
    ]);

    return result.rows[0].id;
  }

  async getSleepSessions(
    userId: string,
    startDate: Date,
    endDate: Date
  ): Promise<SleepSession[]> {
    const query = `
      SELECT
        id,
        user_id AS "userId",
        source_id AS "sourceId",
        start_time AS "startTime",
        end_time AS "endTime",
        duration_minutes AS "durationMinutes",
        deep_minutes AS "deepMinutes",
        light_minutes AS "lightMinutes",
        rem_minutes AS "remMinutes",
        awake_minutes AS "awakeMinutes",
        efficiency_percent AS "efficiencyPercent",
        sleep_score AS "sleepScore",
        sleep_day AS "sleepDay",
        original_timezone AS "originalTimezone",
        device_name AS "deviceName"
      FROM sleep_sessions
      WHERE user_id = $1
        AND start_time >= $2
        AND start_time < $3
      ORDER BY start_time DESC
    `;

    const result = await this.pool.query(query, [userId, startDate, endDate]);
    return result.rows;
  }

  // =========================================================================
  // STEPS METHODS
  // =========================================================================

  async insertStepsBatch(records: StepsRecord[]): Promise<{ inserted: number; skipped: number }> {
    if (records.length === 0) return { inserted: 0, skipped: 0 };

    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      let inserted = 0;
      let skipped = 0;

      const query = `
        INSERT INTO steps (
          user_id, source_id, date, hour, count, original_timezone
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        ON CONFLICT (user_id, source_id, date, hour) DO UPDATE SET
          count = EXCLUDED.count
        RETURNING id
      `;

      for (const record of records) {
        const result = await client.query(query, [
          record.userId,
          record.sourceId,
          record.date,
          record.hour,
          record.count,
          record.originalTimezone || 'UTC'
        ]);

        if (result.rowCount && result.rowCount > 0) {
          inserted++;
        }
      }

      await client.query('COMMIT');
      return { inserted, skipped: 0 }; // Steps use UPDATE on conflict, not skip
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getDailySteps(userId: string, startDate: string, endDate: string) {
    const query = `
      SELECT
        date,
        SUM(count) AS total_steps
      FROM steps
      WHERE user_id = $1
        AND date >= $2
        AND date <= $3
        AND hour IS NULL  -- Only daily totals, not hourly
      GROUP BY date
      ORDER BY date ASC
    `;

    const result = await this.pool.query(query, [userId, startDate, endDate]);
    return result.rows;
  }

  // =========================================================================
  // WORKOUTS METHODS
  // =========================================================================

  async insertWorkout(workout: WorkoutRecord): Promise<string> {
    const query = `
      INSERT INTO workouts (
        user_id, source_id, start_time, end_time, duration_minutes,
        type, calories_burned, distance_meters,
        avg_heart_rate, max_heart_rate, elevation_gain,
        original_timezone, device_name
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      ON CONFLICT (user_id, source_id, start_time) DO UPDATE SET
        end_time = EXCLUDED.end_time,
        duration_minutes = EXCLUDED.duration_minutes,
        type = EXCLUDED.type,
        calories_burned = EXCLUDED.calories_burned,
        distance_meters = EXCLUDED.distance_meters,
        avg_heart_rate = EXCLUDED.avg_heart_rate,
        max_heart_rate = EXCLUDED.max_heart_rate,
        elevation_gain = EXCLUDED.elevation_gain
      RETURNING id
    `;

    const result = await this.pool.query(query, [
      workout.userId,
      workout.sourceId,
      workout.startTime,
      workout.endTime,
      workout.durationMinutes,
      workout.type,
      workout.caloriesBurned,
      workout.distanceMeters,
      workout.avgHeartRate,
      workout.maxHeartRate,
      workout.elevationGain,
      workout.originalTimezone || 'UTC',
      workout.deviceName
    ]);

    return result.rows[0].id;
  }

  async getWorkouts(
    userId: string,
    startDate: Date,
    endDate: Date
  ): Promise<WorkoutRecord[]> {
    const query = `
      SELECT
        id,
        user_id AS "userId",
        source_id AS "sourceId",
        start_time AS "startTime",
        end_time AS "endTime",
        duration_minutes AS "durationMinutes",
        type,
        calories_burned AS "caloriesBurned",
        distance_meters AS "distanceMeters",
        avg_heart_rate AS "avgHeartRate",
        max_heart_rate AS "maxHeartRate",
        elevation_gain AS "elevationGain"
      FROM workouts
      WHERE user_id = $1
        AND start_time >= $2
        AND start_time < $3
      ORDER BY start_time DESC
    `;

    const result = await this.pool.query(query, [userId, startDate, endDate]);
    return result.rows;
  }

  // =========================================================================
  // UNIFIED DAILY SUMMARY
  // =========================================================================

  /**
   * Get unified daily health summary (fast, single query)
   * This is the main query for dashboard loading
   */
  async getDailyHealthSummary(
    userId: string,
    startDate: string,
    endDate: string
  ): Promise<DailyHealthSummary[]> {
    const query = `
      SELECT
        date,
        total_sleep_minutes AS "totalSleepMinutes",
        sleep_efficiency_percent AS "sleepEfficiencyPercent",
        sleep_score AS "sleepScore",
        total_steps AS "totalSteps",
        workout_count AS "workoutCount",
        workout_duration_minutes AS "workoutDurationMinutes",
        calories_burned AS "caloriesBurned",
        resting_hr AS "restingHr",
        avg_hr AS "avgHr",
        max_hr AS "maxHr",
        avg_hrv AS "avgHrv",
        has_sleep_data AS "hasSleepData",
        has_heart_rate_data AS "hasHeartRateData",
        has_steps_data AS "hasStepsData",
        has_workout_data AS "hasWorkoutData",
        has_hrv_data AS "hasHrvData"
      FROM user_daily_health_summary
      WHERE user_id = $1
        AND date >= $2
        AND date <= $3
      ORDER BY date DESC
    `;

    const result = await this.pool.query(query, [userId, startDate, endDate]);
    return result.rows;
  }

  /**
   * Trigger aggregation for a specific user and date
   * Call this after importing new data
   */
  async aggregateUserDay(userId: string, date: string): Promise<void> {
    await this.pool.query('SELECT aggregate_user_daily_summary($1, $2)', [userId, date]);
  }

  /**
   * Backfill aggregations for a user (run after initial data import)
   */
  async backfillAggregations(userId: string, daysBack: number = 30): Promise<void> {
    await this.pool.query('SELECT backfill_aggregations($1, $2)', [userId, daysBack]);
  }

  // =========================================================================
  // TIMEZONE UTILITIES
  // =========================================================================

  /**
   * Calculate sleep day based on user's timezone
   */
  async calculateSleepDay(sleepStart: Date, userTimezone: string): Promise<string> {
    const result = await this.pool.query(
      'SELECT calculate_sleep_day($1, $2) AS sleep_day',
      [sleepStart, userTimezone]
    );

    return result.rows[0].sleep_day;
  }

  /**
   * Parse Apple Health timezone offset to minutes
   */
  parseAppleTimezoneOffset(tzString: string): number {
    if (!tzString || tzString === '') return 0;

    const sign = tzString[0] === '-' ? -1 : 1;
    const hours = parseInt(tzString.substring(1, 3));
    const minutes = parseInt(tzString.substring(3, 5));

    return sign * (hours * 60 + minutes);
  }

  /**
   * Convert Apple Health timestamp to UTC
   * Input: "2025-01-15 10:30:00 -0500"
   * Output: Date object in UTC
   */
  parseAppleHealthTimestamp(appleDate: string): { utc: Date; timezone: string } {
    const parts = appleDate.split(' ');
    if (parts.length !== 3) {
      throw new Error(`Invalid Apple timestamp format: ${appleDate}`);
    }

    const [datePart, timePart, offset] = parts;

    // Parse date and time
    const [year, month, day] = datePart.split('-').map(Number);
    const [hour, minute, second] = timePart.split(':').map(Number);

    // Parse offset
    const offsetMinutes = this.parseAppleTimezoneOffset(offset);

    // Create local date
    const localDate = new Date(year, month - 1, day, hour, minute, second || 0);

    // Convert to UTC by subtracting offset
    const utcDate = new Date(localDate.getTime() - (offsetMinutes * 60 * 1000));

    return {
      utc: utcDate,
      timezone: offset
    };
  }
}

export default new HealthDataRepository();
