import axios from 'axios';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { OAuthProvider, OAuthTokens } from '../types/oauth';
import { upsertDataSource, getDataSource, updateLastSync } from '../services/dataSourceService';
import pool from '../config/database';

dotenv.config();

const FITBIT_CLIENT_ID = process.env.FITBIT_CLIENT_ID!;
const FITBIT_CLIENT_SECRET = process.env.FITBIT_CLIENT_SECRET!;
const FITBIT_REDIRECT_URI = process.env.FITBIT_REDIRECT_URI!;

const AUTH_URL = 'https://www.fitbit.com/oauth2/authorize';
const TOKEN_URL = 'https://api.fitbit.com/oauth2/token';
const API_BASE = 'https://api.fitbit.com';

// Store state tokens temporarily (in production, use Redis)
const stateStore = new Map<string, { userId: string; expires: number }>();

export class FitbitProvider implements OAuthProvider {
  /**
   * Generate authorization URL for user to approve access
   */
  authorize(userId: string): string {
    const state = crypto.randomBytes(16).toString('hex');
    const expires = Date.now() + 10 * 60 * 1000; // 10 minutes

    stateStore.set(state, { userId, expires });

    const params = new URLSearchParams({
      client_id: FITBIT_CLIENT_ID,
      response_type: 'code',
      scope: 'activity heartrate sleep profile',
      redirect_uri: FITBIT_REDIRECT_URI,
      state,
    });

    return `${AUTH_URL}?${params.toString()}`;
  }

  /**
   * Handle OAuth callback and exchange code for tokens
   */
  async handleCallback(code: string, state: string): Promise<OAuthTokens> {
    // Verify state
    const stateData = stateStore.get(state);
    if (!stateData || stateData.expires < Date.now()) {
      throw new Error('Invalid or expired state');
    }
    stateStore.delete(state);

    // Exchange code for tokens
    const basicAuth = Buffer.from(`${FITBIT_CLIENT_ID}:${FITBIT_CLIENT_SECRET}`).toString('base64');

    const response = await axios.post(
      TOKEN_URL,
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: FITBIT_REDIRECT_URI,
      }),
      {
        headers: {
          'Authorization': `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    const { access_token, refresh_token, expires_in } = response.data;

    const expiresAt = new Date(Date.now() + expires_in * 1000);

    // Store tokens in database
    await upsertDataSource(stateData.userId, 'fitbit', access_token, refresh_token, expiresAt);

    // Trigger historical data pull (async)
    this.fetchHistoricalData(stateData.userId).catch(console.error);

    return {
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresAt,
    };
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshToken: string): Promise<OAuthTokens> {
    const basicAuth = Buffer.from(`${FITBIT_CLIENT_ID}:${FITBIT_CLIENT_SECRET}`).toString('base64');

    const response = await axios.post(
      TOKEN_URL,
      new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
      }),
      {
        headers: {
          'Authorization': `Basic ${basicAuth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    const { access_token, refresh_token, expires_in } = response.data;

    return {
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresAt: new Date(Date.now() + expires_in * 1000),
    };
  }

  /**
   * Fetch historical data (last 30 days)
   */
  async fetchHistoricalData(userId: string): Promise<void> {
    const dataSource = await getDataSource(userId, 'fitbit');
    if (!dataSource || !dataSource.oauthAccessToken) {
      throw new Error('No Fitbit data source found');
    }

    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);

    // Fetch data for each day
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split('T')[0];

      try {
        await this.fetchHeartRate(userId, dataSource.id, dataSource.oauthAccessToken, dateStr);
        await this.fetchSleep(userId, dataSource.id, dataSource.oauthAccessToken, dateStr);
        await this.fetchActivity(userId, dataSource.id, dataSource.oauthAccessToken, dateStr);
      } catch (error) {
        console.error(`Error fetching Fitbit data for ${dateStr}:`, error);
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    await updateLastSync(dataSource.id);
  }

  /**
   * Fetch heart rate data for a specific date
   */
  async fetchHeartRate(userId: string, sourceId: string, accessToken: string, date: string): Promise<void> {
    const response = await axios.get(
      `${API_BASE}/1/user/-/activities/heart/date/${date}/1d/1min.json`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const intradayData = response.data['activities-heart-intraday']?.dataset || [];

    // Insert heart rate records
    if (intradayData.length > 0) {
      const values: any[] = [];
      intradayData.forEach((record: any) => {
        const timestamp = `${date}T${record.time}Z`;
        values.push([userId, sourceId, timestamp, record.value, false]);
      });

      const query = `
        INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
        VALUES ${values.map((_, i) => `($${i * 5 + 1}, $${i * 5 + 2}, $${i * 5 + 3}, $${i * 5 + 4}, $${i * 5 + 5})`).join(', ')}
        ON CONFLICT DO NOTHING
      `;

      await pool.query(query, values.flat());
    }

    // Store resting heart rate
    const restingHR = response.data['activities-heart']?.[0]?.value?.restingHeartRate;
    if (restingHR) {
      await pool.query(
        `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING`,
        [userId, sourceId, `${date}T00:00:00Z`, restingHR, true]
      );
    }
  }

  /**
   * Fetch sleep data for a specific date
   */
  async fetchSleep(userId: string, sourceId: string, accessToken: string, date: string): Promise<void> {
    const response = await axios.get(
      `${API_BASE}/1.2/user/-/sleep/date/${date}.json`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const sleepSessions = response.data.sleep || [];

    for (const session of sleepSessions) {
      const startTime = new Date(session.startTime);
      const endTime = new Date(session.endTime);
      const durationMinutes = Math.floor(session.duration / 60000);

      const levels = session.levels?.summary || {};
      const deepMinutes = levels.deep?.minutes || 0;
      const lightMinutes = levels.light?.minutes || 0;
      const remMinutes = levels.rem?.minutes || 0;
      const awakeMinutes = levels.wake?.minutes || 0;
      const efficiency = session.efficiency || null;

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
    }
  }

  /**
   * Fetch activity data (steps, calories) for a specific date
   */
  async fetchActivity(userId: string, sourceId: string, accessToken: string, date: string): Promise<void> {
    const response = await axios.get(
      `${API_BASE}/1/user/-/activities/date/${date}.json`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const summary = response.data.summary || {};
    const steps = summary.steps || 0;

    if (steps > 0) {
      await pool.query(
        `INSERT INTO steps (user_id, source_id, date, count)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT DO NOTHING`,
        [userId, sourceId, date, steps]
      );
    }
  }

  /**
   * Fetch data for a user (ongoing sync using last_sync_at)
   */
  async fetchData(userId: string, sourceId: string): Promise<void> {
    const dataSource = await getDataSource(userId, 'fitbit');
    if (!dataSource || !dataSource.oauthAccessToken) {
      throw new Error('No Fitbit data source found');
    }

    // Use last_sync_at to determine which dates to sync
    // If never synced, default to last 7 days
    const endDate = new Date();
    const startDate = dataSource.lastSyncAt
      ? new Date(dataSource.lastSyncAt)
      : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago

    // Fetch data for each day between startDate and endDate
    const currentDate = new Date(startDate);
    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split('T')[0];

      try {
        await this.fetchHeartRate(userId, sourceId, dataSource.oauthAccessToken, dateStr);
        await this.fetchSleep(userId, sourceId, dataSource.oauthAccessToken, dateStr);
        await this.fetchActivity(userId, sourceId, dataSource.oauthAccessToken, dateStr);
      } catch (error) {
        console.error(`Error fetching Fitbit data for ${dateStr}:`, error);
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    await updateLastSync(sourceId);
  }
}

export const fitbitProvider = new FitbitProvider();
