import express, { Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import pool from '../config/database';

const router = express.Router();

/**
 * GET /api/v1/data/summary
 * Get overall health data summary
 */
router.get('/summary', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;

  try {
    // Get counts for each data type
    const countsQuery = `
      SELECT
        (SELECT COUNT(*) FROM steps WHERE user_id = $1) AS steps_count,
        (SELECT COUNT(*) FROM heart_rate WHERE user_id = $1) AS heart_rate_count,
        (SELECT COUNT(*) FROM hrv WHERE user_id = $1) AS hrv_count,
        (SELECT COUNT(*) FROM sleep_sessions WHERE user_id = $1) AS sleep_count,
        (SELECT COUNT(*) FROM workouts WHERE user_id = $1) AS workouts_count
    `;
    const countsResult = await pool.query(countsQuery, [userId]);

    // Get comprehensive date range across all data types
    const dateRangeQuery = `
      SELECT
        LEAST(
          (SELECT MIN(date) FROM steps WHERE user_id = $1),
          (SELECT MIN(timestamp) FROM heart_rate WHERE user_id = $1),
          (SELECT MIN(start_time) FROM sleep_sessions WHERE user_id = $1)
        ) AS earliest_date,
        GREATEST(
          (SELECT MAX(date) FROM steps WHERE user_id = $1),
          (SELECT MAX(timestamp) FROM heart_rate WHERE user_id = $1),
          (SELECT MAX(start_time) FROM sleep_sessions WHERE user_id = $1)
        ) AS latest_date
    `;
    const dateRangeResult = await pool.query(dateRangeQuery, [userId]);

    // Get 30-day averages
    const stepsAvg30Query = `
      SELECT ROUND(AVG(count)) AS avg_daily_steps
      FROM steps
      WHERE user_id = $1 AND date >= CURRENT_DATE - INTERVAL '30 days'
    `;
    const stepsAvg30Result = await pool.query(stepsAvg30Query, [userId]);

    const hrAvg30Query = `
      SELECT ROUND(AVG(value), 1) AS avg_heart_rate
      FROM heart_rate
      WHERE user_id = $1 AND timestamp >= CURRENT_TIMESTAMP - INTERVAL '30 days'
    `;
    const hrAvg30Result = await pool.query(hrAvg30Query, [userId]);

    const sleepAvg30Query = `
      SELECT ROUND(AVG(duration_minutes) / 60.0, 1) AS avg_sleep_hours
      FROM sleep_sessions
      WHERE user_id = $1 AND start_time >= CURRENT_TIMESTAMP - INTERVAL '30 days'
    `;
    const sleepAvg30Result = await pool.query(sleepAvg30Query, [userId]);

    // Get all-time averages
    const stepsAvgAllQuery = `
      SELECT ROUND(AVG(count)) AS avg_daily_steps
      FROM steps
      WHERE user_id = $1
    `;
    const stepsAvgAllResult = await pool.query(stepsAvgAllQuery, [userId]);

    const hrAvgAllQuery = `
      SELECT ROUND(AVG(value), 1) AS avg_heart_rate
      FROM heart_rate
      WHERE user_id = $1
    `;
    const hrAvgAllResult = await pool.query(hrAvgAllQuery, [userId]);

    const sleepAvgAllQuery = `
      SELECT ROUND(AVG(duration_minutes) / 60.0, 1) AS avg_sleep_hours
      FROM sleep_sessions
      WHERE user_id = $1
    `;
    const sleepAvgAllResult = await pool.query(sleepAvgAllQuery, [userId]);

    res.json({
      success: true,
      data: {
        counts: countsResult.rows[0],
        date_range: dateRangeResult.rows[0],
        recent_averages: {
          avg_daily_steps: stepsAvg30Result.rows[0]?.avg_daily_steps || null,
          avg_heart_rate: hrAvg30Result.rows[0]?.avg_heart_rate || null,
          avg_sleep_hours: sleepAvg30Result.rows[0]?.avg_sleep_hours || null,
        },
        alltime_averages: {
          avg_daily_steps: stepsAvgAllResult.rows[0]?.avg_daily_steps || null,
          avg_heart_rate: hrAvgAllResult.rows[0]?.avg_heart_rate || null,
          avg_sleep_hours: sleepAvgAllResult.rows[0]?.avg_sleep_hours || null,
        },
      },
    });
  } catch (error) {
    console.error('Error fetching summary:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch data summary',
      },
    });
  }
});

/**
 * GET /api/v1/data/steps
 * Get steps data with optional date range
 */
router.get('/steps', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { start_date, end_date, limit = '30' } = req.query;

  try {
    let query = `
      SELECT date, count, source
      FROM steps
      WHERE user_id = $1
    `;
    const params: any[] = [userId];
    let paramIndex = 2;

    if (start_date) {
      query += ` AND date >= $${paramIndex++}`;
      params.push(start_date);
    }

    if (end_date) {
      query += ` AND date <= $${paramIndex++}`;
      params.push(end_date);
    }

    query += ` ORDER BY date DESC LIMIT $${paramIndex}`;
    params.push(parseInt(limit as string, 10));

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error fetching steps:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch steps data',
      },
    });
  }
});

/**
 * GET /api/v1/data/heart-rate
 * Get heart rate data
 */
router.get('/heart-rate', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { start_date, end_date, limit = '100' } = req.query;

  try {
    let query = `
      SELECT timestamp, value, resting_hr, source
      FROM heart_rate
      WHERE user_id = $1
    `;
    const params: any[] = [userId];
    let paramIndex = 2;

    if (start_date) {
      query += ` AND timestamp >= $${paramIndex++}`;
      params.push(start_date);
    }

    if (end_date) {
      query += ` AND timestamp <= $${paramIndex++}`;
      params.push(end_date);
    }

    query += ` ORDER BY timestamp DESC LIMIT $${paramIndex}`;
    params.push(parseInt(limit as string, 10));

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error fetching heart rate:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch heart rate data',
      },
    });
  }
});

/**
 * GET /api/v1/data/sleep
 * Get sleep sessions
 */
router.get('/sleep', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { start_date, end_date, limit = '30' } = req.query;

  try {
    let query = `
      SELECT
        start_time,
        end_time,
        duration_minutes,
        deep_minutes,
        light_minutes,
        rem_minutes,
        awake_minutes,
        efficiency_percent,
        sleep_score,
        source
      FROM sleep_sessions
      WHERE user_id = $1
    `;
    const params: any[] = [userId];
    let paramIndex = 2;

    if (start_date) {
      query += ` AND start_time >= $${paramIndex++}`;
      params.push(start_date);
    }

    if (end_date) {
      query += ` AND start_time <= $${paramIndex++}`;
      params.push(end_date);
    }

    query += ` ORDER BY start_time DESC LIMIT $${paramIndex}`;
    params.push(parseInt(limit as string, 10));

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error fetching sleep data:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch sleep data',
      },
    });
  }
});

/**
 * GET /api/v1/data/workouts
 * Get workout sessions
 */
router.get('/workouts', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { start_date, end_date, limit = '50' } = req.query;

  try {
    let query = `
      SELECT
        workout_type,
        start_time,
        end_time,
        duration_minutes,
        distance_meters,
        calories,
        avg_heart_rate,
        max_heart_rate,
        source
      FROM workouts
      WHERE user_id = $1
    `;
    const params: any[] = [userId];
    let paramIndex = 2;

    if (start_date) {
      query += ` AND start_time >= $${paramIndex++}`;
      params.push(start_date);
    }

    if (end_date) {
      query += ` AND start_time <= $${paramIndex++}`;
      params.push(end_date);
    }

    query += ` ORDER BY start_time DESC LIMIT $${paramIndex}`;
    params.push(parseInt(limit as string, 10));

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error fetching workouts:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch workout data',
      },
    });
  }
});

export default router;
