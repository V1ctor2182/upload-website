/**
 * Terra Data Mapper
 * Maps Terra's standardized JSON payloads to our database schema
 */

import pool from '../config/database';
import { getUserFromTerraId } from '../services/terraService';

// Terra webhook payload types (simplified)
interface TerraWebhookPayload {
  type: string;
  user?: {
    user_id: string;
    reference_id?: string;
    provider?: string;
  };
  data?: any[];
}

/**
 * Process activity webhook payload
 */
export async function processActivity(payload: TerraWebhookPayload): Promise<void> {
  const userInfo = await getUserFromTerraId(payload.user?.user_id || '');
  if (!userInfo) {
    console.warn('No user mapping found for Terra user:', payload.user?.user_id);
    return;
  }

  await processActivityData(payload.data || [], userInfo.dataSourceId);
}

/**
 * Process activity data array (used by both webhooks and historical fetch)
 */
export async function processActivityData(data: any[], dataSourceId: string): Promise<void> {
  // Get userId from dataSourceId
  const dsResult = await pool.query('SELECT user_id FROM data_sources WHERE id = $1', [dataSourceId]);
  if (dsResult.rows.length === 0) return;
  const userId = dsResult.rows[0].user_id;

  for (const activity of data) {
    try {
      // Map steps
      const steps = activity.distance_data?.steps;
      if (steps && steps > 0) {
        const date = activity.metadata?.start_time?.split('T')[0] ||
                     activity.start_time?.split('T')[0] ||
                     new Date().toISOString().split('T')[0];

        await pool.query(
          `INSERT INTO steps (user_id, source_id, date, count)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (user_id, source_id, date, hour) DO UPDATE SET count = EXCLUDED.count`,
          [userId, dataSourceId, date, steps]
        );
      }

      // Map workouts (activities with type)
      const activityType = activity.metadata?.type || activity.type;
      if (activityType) {
        const startTime = activity.metadata?.start_time || activity.start_time;
        const endTime = activity.metadata?.end_time || activity.end_time;

        if (startTime && endTime) {
          const durationMs = new Date(endTime).getTime() - new Date(startTime).getTime();
          const durationMinutes = Math.max(1, Math.round(durationMs / 60000));

          await pool.query(
            `INSERT INTO workouts (user_id, source_id, start_time, end_time, duration_minutes, type, calories_burned, avg_heart_rate, max_heart_rate, distance_meters)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
             ON CONFLICT (user_id, source_id, start_time) DO NOTHING`,
            [
              userId,
              dataSourceId,
              startTime,
              endTime,
              durationMinutes,
              activityType,
              activity.calories_data?.total_burned_calories || activity.calories_data?.net_activity_calories || null,
              activity.heart_rate_data?.summary?.avg_hr_bpm || activity.heart_rate_data?.avg_hr || null,
              activity.heart_rate_data?.summary?.max_hr_bpm || activity.heart_rate_data?.max_hr || null,
              activity.distance_data?.distance_meters || null,
            ]
          );
        }
      }

      // Map heart rate samples from activity (if present)
      const hrSamples = activity.heart_rate_data?.hr_samples || activity.heart_rate_data?.heart_rate_samples || [];
      for (const hr of hrSamples) {
        if (hr.timestamp && hr.bpm) {
          await pool.query(
            `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
             VALUES ($1, $2, $3, $4, false)
             ON CONFLICT (user_id, source_id, timestamp, resting_hr) DO NOTHING`,
            [userId, dataSourceId, hr.timestamp, hr.bpm]
          );
        }
      }
    } catch (error) {
      console.error('Error processing activity record:', error);
    }
  }
}

/**
 * Process sleep webhook payload
 */
export async function processSleep(payload: TerraWebhookPayload): Promise<void> {
  const userInfo = await getUserFromTerraId(payload.user?.user_id || '');
  if (!userInfo) {
    console.warn('No user mapping found for Terra user:', payload.user?.user_id);
    return;
  }

  await processSleepData(payload.data || [], userInfo.dataSourceId);
}

/**
 * Process sleep data array
 */
export async function processSleepData(data: any[], dataSourceId: string): Promise<void> {
  const dsResult = await pool.query('SELECT user_id FROM data_sources WHERE id = $1', [dataSourceId]);
  if (dsResult.rows.length === 0) return;
  const userId = dsResult.rows[0].user_id;

  for (const sleep of data) {
    try {
      const startTime = sleep.sleep_durations_data?.asleep_time ||
                        sleep.metadata?.start_time ||
                        sleep.start_time;
      const endTime = sleep.sleep_durations_data?.wake_up_time ||
                      sleep.metadata?.end_time ||
                      sleep.end_time;

      if (!startTime || !endTime) continue;

      // Calculate duration from seconds or timestamps
      let durationMinutes: number | null = null;
      if (sleep.sleep_durations_data?.duration_asleep_state_seconds) {
        durationMinutes = Math.round(sleep.sleep_durations_data.duration_asleep_state_seconds / 60);
      } else {
        const durationMs = new Date(endTime).getTime() - new Date(startTime).getTime();
        durationMinutes = Math.round(durationMs / 60000);
      }

      // Sleep stage durations (convert seconds to minutes)
      const deepMinutes = sleep.sleep_durations_data?.duration_deep_sleep_state_seconds
        ? Math.round(sleep.sleep_durations_data.duration_deep_sleep_state_seconds / 60)
        : null;
      const lightMinutes = sleep.sleep_durations_data?.duration_light_sleep_state_seconds
        ? Math.round(sleep.sleep_durations_data.duration_light_sleep_state_seconds / 60)
        : null;
      const remMinutes = sleep.sleep_durations_data?.duration_rem_sleep_state_seconds
        ? Math.round(sleep.sleep_durations_data.duration_rem_sleep_state_seconds / 60)
        : null;
      const awakeMinutes = sleep.sleep_durations_data?.duration_awake_state_seconds
        ? Math.round(sleep.sleep_durations_data.duration_awake_state_seconds / 60)
        : null;

      // Sleep quality metrics
      const efficiency = sleep.sleep_durations_data?.sleep_efficiency || null;
      const sleepScore = sleep.sleep_score_data?.overall ||
                         sleep.sleep_score_data?.sleep_score ||
                         null;

      await pool.query(
        `INSERT INTO sleep_sessions (user_id, source_id, start_time, end_time, duration_minutes,
          deep_minutes, light_minutes, rem_minutes, awake_minutes, efficiency_percent, sleep_score)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (user_id, source_id, start_time) DO NOTHING`,
        [
          userId,
          dataSourceId,
          startTime,
          endTime,
          durationMinutes,
          deepMinutes,
          lightMinutes,
          remMinutes,
          awakeMinutes,
          efficiency,
          sleepScore,
        ]
      );

      // Process heart rate samples during sleep (if present)
      const hrSamples = sleep.heart_rate_data?.hr_samples || sleep.heart_rate_data?.heart_rate_samples || [];
      for (const hr of hrSamples) {
        if (hr.timestamp && hr.bpm) {
          await pool.query(
            `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
             VALUES ($1, $2, $3, $4, false)
             ON CONFLICT (user_id, source_id, timestamp, resting_hr) DO NOTHING`,
            [userId, dataSourceId, hr.timestamp, hr.bpm]
          );
        }
      }

      // Process HRV samples during sleep (if present)
      const hrvSamples = sleep.heart_rate_data?.hrv_samples || [];
      for (const hrv of hrvSamples) {
        if (hrv.timestamp) {
          await pool.query(
            `INSERT INTO hrv (user_id, source_id, timestamp, rmssd, sdnn)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (user_id, source_id, timestamp) DO NOTHING`,
            [userId, dataSourceId, hrv.timestamp, hrv.rmssd || null, hrv.sdnn || null]
          );
        }
      }
    } catch (error) {
      console.error('Error processing sleep record:', error);
    }
  }
}

/**
 * Process body webhook payload
 */
export async function processBody(payload: TerraWebhookPayload): Promise<void> {
  const userInfo = await getUserFromTerraId(payload.user?.user_id || '');
  if (!userInfo) {
    console.warn('No user mapping found for Terra user:', payload.user?.user_id);
    return;
  }

  await processBodyData(payload.data || [], userInfo.dataSourceId);
}

/**
 * Process body data array
 */
export async function processBodyData(data: any[], dataSourceId: string): Promise<void> {
  const dsResult = await pool.query('SELECT user_id FROM data_sources WHERE id = $1', [dataSourceId]);
  if (dsResult.rows.length === 0) return;
  const userId = dsResult.rows[0].user_id;

  for (const body of data) {
    try {
      // Heart rate samples
      const hrSamples = body.heart_rate_data?.hr_samples ||
                        body.heart_rate_data?.heart_rate_samples ||
                        [];
      for (const hr of hrSamples) {
        if (hr.timestamp && hr.bpm) {
          await pool.query(
            `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
             VALUES ($1, $2, $3, $4, false)
             ON CONFLICT (user_id, source_id, timestamp, resting_hr) DO NOTHING`,
            [userId, dataSourceId, hr.timestamp, hr.bpm]
          );
        }
      }

      // Resting heart rate (daily summary)
      const restingHr = body.heart_rate_data?.summary?.resting_hr_bpm ||
                        body.heart_rate_data?.resting_hr_bpm;
      if (restingHr) {
        const timestamp = body.metadata?.start_time || body.metadata?.end_time || new Date().toISOString();
        await pool.query(
          `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
           VALUES ($1, $2, $3, $4, true)
           ON CONFLICT (user_id, source_id, timestamp, resting_hr) DO NOTHING`,
          [userId, dataSourceId, timestamp, restingHr]
        );
      }

      // HRV samples
      const hrvSamples = body.heart_rate_data?.hrv_samples || [];
      for (const hrv of hrvSamples) {
        if (hrv.timestamp) {
          await pool.query(
            `INSERT INTO hrv (user_id, source_id, timestamp, rmssd, sdnn)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT (user_id, source_id, timestamp) DO NOTHING`,
            [userId, dataSourceId, hrv.timestamp, hrv.rmssd || null, hrv.sdnn || null]
          );
        }
      }
    } catch (error) {
      console.error('Error processing body record:', error);
    }
  }
}

/**
 * Process daily webhook payload
 */
export async function processDaily(payload: TerraWebhookPayload): Promise<void> {
  const userInfo = await getUserFromTerraId(payload.user?.user_id || '');
  if (!userInfo) {
    console.warn('No user mapping found for Terra user:', payload.user?.user_id);
    return;
  }

  await processDailyData(payload.data || [], userInfo.dataSourceId);
}

/**
 * Process daily summary data
 */
export async function processDailyData(data: any[], dataSourceId: string): Promise<void> {
  const dsResult = await pool.query('SELECT user_id FROM data_sources WHERE id = $1', [dataSourceId]);
  if (dsResult.rows.length === 0) return;
  const userId = dsResult.rows[0].user_id;

  for (const daily of data) {
    try {
      // Daily steps
      const steps = daily.distance_data?.steps;
      if (steps && steps > 0) {
        const date = daily.metadata?.start_time?.split('T')[0] ||
                     daily.metadata?.end_time?.split('T')[0] ||
                     new Date().toISOString().split('T')[0];

        await pool.query(
          `INSERT INTO steps (user_id, source_id, date, count)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (user_id, source_id, date, hour) DO UPDATE SET count = GREATEST(steps.count, EXCLUDED.count)`,
          [userId, dataSourceId, date, steps]
        );
      }

      // Daily heart rate summary
      const avgHr = daily.heart_rate_data?.summary?.avg_hr_bpm;
      const restingHr = daily.heart_rate_data?.summary?.resting_hr_bpm;

      if (restingHr) {
        const timestamp = daily.metadata?.start_time || new Date().toISOString();
        await pool.query(
          `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
           VALUES ($1, $2, $3, $4, true)
           ON CONFLICT (user_id, source_id, timestamp, resting_hr) DO NOTHING`,
          [userId, dataSourceId, timestamp, restingHr]
        );
      }
    } catch (error) {
      console.error('Error processing daily record:', error);
    }
  }
}

/**
 * Handle user deauthorization
 */
export async function handleDeauth(payload: TerraWebhookPayload): Promise<void> {
  const terraUserId = payload.user?.user_id;
  if (!terraUserId) return;

  // Import handleDeauth from terraService to avoid circular dependency
  const { handleDeauth: serviceDeauth } = await import('../services/terraService');
  await serviceDeauth(terraUserId);
}
