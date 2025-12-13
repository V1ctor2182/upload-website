import axios from 'axios';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { OAuthProvider, OAuthTokens } from '../types/oauth';
import { upsertDataSource, getDataSource, updateLastSync } from '../services/dataSourceService';
import pool from '../config/database';

dotenv.config();

const WHOOP_CLIENT_ID = process.env.WHOOP_CLIENT_ID!;
const WHOOP_CLIENT_SECRET = process.env.WHOOP_CLIENT_SECRET!;
const WHOOP_REDIRECT_URI = process.env.WHOOP_REDIRECT_URI!;

const AUTH_URL = 'https://api.prod.whoop.com/oauth/oauth2/auth';
const TOKEN_URL = 'https://api.prod.whoop.com/oauth/oauth2/token';
const API_BASE = 'https://api.prod.whoop.com/developer/v1';

const stateStore = new Map<string, { userId: string; expires: number }>();

export class WhoopProvider implements OAuthProvider {
  authorize(userId: string): string {
    const state = crypto.randomBytes(16).toString('hex');
    const expires = Date.now() + 10 * 60 * 1000;

    stateStore.set(state, { userId, expires });

    const params = new URLSearchParams({
      client_id: WHOOP_CLIENT_ID,
      response_type: 'code',
      scope: 'read:recovery read:cycles read:sleep read:workout read:profile',
      redirect_uri: WHOOP_REDIRECT_URI,
      state,
    });

    return `${AUTH_URL}?${params.toString()}`;
  }

  async handleCallback(code: string, state: string): Promise<OAuthTokens> {
    const stateData = stateStore.get(state);
    if (!stateData || stateData.expires < Date.now()) {
      throw new Error('Invalid or expired state');
    }
    stateStore.delete(state);

    const response = await axios.post(
      TOKEN_URL,
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: WHOOP_REDIRECT_URI,
        client_id: WHOOP_CLIENT_ID,
        client_secret: WHOOP_CLIENT_SECRET,
      }),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }
    );

    const { access_token, refresh_token, expires_in } = response.data;
    const expiresAt = new Date(Date.now() + expires_in * 1000);

    await upsertDataSource(stateData.userId, 'whoop', access_token, refresh_token, expiresAt);

    this.fetchHistoricalData(stateData.userId).catch(console.error);

    return {
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresAt,
    };
  }

  async refreshToken(refreshToken: string): Promise<OAuthTokens> {
    const response = await axios.post(
      TOKEN_URL,
      new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: WHOOP_CLIENT_ID,
        client_secret: WHOOP_CLIENT_SECRET,
      }),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }
    );

    const { access_token, refresh_token, expires_in } = response.data;

    return {
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresAt: new Date(Date.now() + expires_in * 1000),
    };
  }

  async fetchHistoricalData(userId: string): Promise<void> {
    const dataSource = await getDataSource(userId, 'whoop');
    if (!dataSource || !dataSource.oauthAccessToken) {
      throw new Error('No WHOOP data source found');
    }

    const endDate = new Date().toISOString();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);
    const startDateStr = startDate.toISOString();

    try {
      await this.fetchSleep(userId, dataSource.id, dataSource.oauthAccessToken, startDateStr, endDate);
      await this.fetchRecovery(userId, dataSource.id, dataSource.oauthAccessToken, startDateStr, endDate);
      await this.fetchWorkouts(userId, dataSource.id, dataSource.oauthAccessToken, startDateStr, endDate);
    } catch (error) {
      console.error('Error fetching WHOOP historical data:', error);
    }

    await updateLastSync(dataSource.id);
  }

  async fetchSleep(userId: string, sourceId: string, accessToken: string, startDate: string, endDate: string): Promise<void> {
    const response = await axios.get(
      `${API_BASE}/activity/sleep?start=${startDate}&end=${endDate}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const sleepRecords = response.data.records || [];

    for (const record of sleepRecords) {
      const startTime = new Date(record.start);
      const endTime = new Date(record.end);

      if (record.score_state === 'SCORED' && record.score) {
        const stageSummary = record.score.stage_summary;
        const durationMinutes = Math.floor(stageSummary.total_in_bed_time_milli / 60000);
        const deepMinutes = Math.floor((stageSummary.total_slow_wave_sleep_time_milli || 0) / 60000);
        const lightMinutes = Math.floor((stageSummary.total_light_sleep_time_milli || 0) / 60000);
        const remMinutes = Math.floor((stageSummary.total_rem_sleep_time_milli || 0) / 60000);
        const awakeMinutes = Math.floor((stageSummary.total_awake_time_milli || 0) / 60000);
        const efficiency = (stageSummary.sleep_efficiency || 0) * 100;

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
  }

  async fetchRecovery(userId: string, sourceId: string, accessToken: string, startDate: string, endDate: string): Promise<void> {
    const response = await axios.get(
      `${API_BASE}/recovery?start=${startDate}&end=${endDate}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const recoveryRecords = response.data.records || [];

    for (const record of recoveryRecords) {
      if (record.score_state === 'SCORED' && record.score) {
        const timestamp = new Date(record.created_at);
        const restingHR = record.score.resting_heart_rate;
        const hrvRmssd = record.score.hrv_rmssd_milli;

        // Store resting heart rate
        if (restingHR) {
          await pool.query(
            `INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
             VALUES ($1, $2, $3, $4, $5)
             ON CONFLICT DO NOTHING`,
            [userId, sourceId, timestamp, restingHR, true]
          );
        }

        // Store HRV
        if (hrvRmssd) {
          await pool.query(
            `INSERT INTO hrv (user_id, source_id, timestamp, rmssd)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT DO NOTHING`,
            [userId, sourceId, timestamp, hrvRmssd]
          );
        }
      }
    }
  }

  async fetchWorkouts(userId: string, sourceId: string, accessToken: string, startDate: string, endDate: string): Promise<void> {
    const response = await axios.get(
      `${API_BASE}/activity/workout?start=${startDate}&end=${endDate}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const workouts = response.data.records || [];

    for (const workout of workouts) {
      const startTime = new Date(workout.start);
      const endTime = new Date(workout.end);
      const durationMinutes = Math.floor((endTime.getTime() - startTime.getTime()) / 60000);

      await pool.query(
        `INSERT INTO workouts (
          user_id, source_id, start_time, end_time, duration_minutes, type, calories_burned
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT DO NOTHING`,
        [
          userId,
          sourceId,
          startTime,
          endTime,
          durationMinutes,
          workout.sport_name || 'unknown',
          workout.calories || null,
        ]
      );
    }
  }

  async fetchData(userId: string, sourceId: string): Promise<void> {
    const dataSource = await getDataSource(userId, 'whoop');
    if (!dataSource || !dataSource.oauthAccessToken) {
      throw new Error('No WHOOP data source found');
    }

    // Use last_sync_at to fetch only new data since last sync
    // If never synced, default to last 7 days
    const endDate = new Date();
    const startDate = dataSource.lastSyncAt
      ? new Date(dataSource.lastSyncAt)
      : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago

    const startDateStr = startDate.toISOString();
    const endDateStr = endDate.toISOString();

    await this.fetchSleep(userId, sourceId, dataSource.oauthAccessToken, startDateStr, endDateStr);
    await this.fetchRecovery(userId, sourceId, dataSource.oauthAccessToken, startDateStr, endDateStr);
    await this.fetchWorkouts(userId, sourceId, dataSource.oauthAccessToken, startDateStr, endDateStr);

    await updateLastSync(sourceId);
  }
}

export const whoopProvider = new WhoopProvider();
