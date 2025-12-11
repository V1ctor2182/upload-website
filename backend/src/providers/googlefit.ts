import axios from 'axios';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { OAuthProvider, OAuthTokens } from '../types/oauth';
import { upsertDataSource, getDataSource, updateLastSync } from '../services/dataSourceService';
import pool from '../config/database';

dotenv.config();

const GOOGLE_FIT_CLIENT_ID = process.env.GOOGLE_FIT_CLIENT_ID!;
const GOOGLE_FIT_CLIENT_SECRET = process.env.GOOGLE_FIT_CLIENT_SECRET!;
const GOOGLE_FIT_REDIRECT_URI = process.env.GOOGLE_FIT_REDIRECT_URI!;

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API_BASE = 'https://www.googleapis.com/fitness/v1';

const stateStore = new Map<string, { userId: string; expires: number }>();

export class GoogleFitProvider implements OAuthProvider {
  authorize(userId: string): string {
    const state = crypto.randomBytes(16).toString('hex');
    const expires = Date.now() + 10 * 60 * 1000;

    stateStore.set(state, { userId, expires });

    const scopes = [
      'https://www.googleapis.com/auth/fitness.activity.read',
      'https://www.googleapis.com/auth/fitness.heart_rate.read',
      'https://www.googleapis.com/auth/fitness.sleep.read',
    ];

    const params = new URLSearchParams({
      client_id: GOOGLE_FIT_CLIENT_ID,
      redirect_uri: GOOGLE_FIT_REDIRECT_URI,
      response_type: 'code',
      scope: scopes.join(' '),
      access_type: 'offline',
      prompt: 'consent',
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
        code,
        client_id: GOOGLE_FIT_CLIENT_ID,
        client_secret: GOOGLE_FIT_CLIENT_SECRET,
        redirect_uri: GOOGLE_FIT_REDIRECT_URI,
        grant_type: 'authorization_code',
      }),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }
    );

    const { access_token, refresh_token, expires_in } = response.data;
    const expiresAt = new Date(Date.now() + expires_in * 1000);

    await upsertDataSource(stateData.userId, 'googlefit', access_token, refresh_token, expiresAt);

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
        refresh_token: refreshToken,
        client_id: GOOGLE_FIT_CLIENT_ID,
        client_secret: GOOGLE_FIT_CLIENT_SECRET,
        grant_type: 'refresh_token',
      }),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }
    );

    const { access_token, expires_in } = response.data;

    return {
      accessToken: access_token,
      expiresAt: new Date(Date.now() + expires_in * 1000),
    };
  }

  async fetchHistoricalData(userId: string): Promise<void> {
    const dataSource = await getDataSource(userId, 'googlefit');
    if (!dataSource || !dataSource.oauthAccessToken) {
      throw new Error('No Google Fit data source found');
    }

    const endTime = Date.now();
    const startTime = endTime - 30 * 24 * 60 * 60 * 1000; // 30 days ago

    try {
      await this.fetchSteps(userId, dataSource.id, dataSource.oauthAccessToken, startTime, endTime);
      await this.fetchHeartRate(userId, dataSource.id, dataSource.oauthAccessToken, startTime, endTime);
      await this.fetchSleep(userId, dataSource.id, dataSource.oauthAccessToken, startTime, endTime);
    } catch (error) {
      console.error('Error fetching Google Fit historical data:', error);
    }

    await updateLastSync(dataSource.id);
  }

  async fetchSteps(userId: string, sourceId: string, accessToken: string, startTimeMillis: number, endTimeMillis: number): Promise<void> {
    const response = await axios.post(
      `${API_BASE}/users/me/dataset:aggregate`,
      {
        aggregateBy: [
          {
            dataTypeName: 'com.google.step_count.delta',
          },
        ],
        bucketByTime: { durationMillis: 86400000 }, // 1 day buckets
        startTimeMillis,
        endTimeMillis,
      },
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const buckets = response.data.bucket || [];

    for (const bucket of buckets) {
      const date = new Date(parseInt(bucket.startTimeMillis));
      const dateStr = date.toISOString().split('T')[0];

      const dataset = bucket.dataset?.[0]?.point || [];
      let totalSteps = 0;

      for (const point of dataset) {
        totalSteps += point.value?.[0]?.intVal || 0;
      }

      if (totalSteps > 0) {
        await pool.query(
          `INSERT INTO steps (user_id, source_id, date, count)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING`,
          [userId, sourceId, dateStr, totalSteps]
        );
      }
    }
  }

  async fetchHeartRate(userId: string, sourceId: string, accessToken: string, startTimeMillis: number, endTimeMillis: number): Promise<void> {
    // Convert to nanoseconds (Google Fit uses nanoseconds)
    const startTimeNanos = startTimeMillis * 1000000;
    const endTimeNanos = endTimeMillis * 1000000;

    const response = await axios.get(
      `${API_BASE}/users/me/dataSources/derived:com.google.heart_rate.bpm:com.google.android.gms:merge_heart_rate_bpm/datasets/${startTimeNanos}-${endTimeNanos}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const points = response.data.point || [];

    if (points.length > 0) {
      const values: any[] = [];

      for (const point of points) {
        const timestamp = new Date(Math.floor(parseInt(point.startTimeNanos) / 1000000));
        const bpm = Math.round(point.value?.[0]?.fpVal || 0);

        if (bpm > 0) {
          values.push([userId, sourceId, timestamp, bpm, false]);
        }
      }

      if (values.length > 0) {
        const query = `
          INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
          VALUES ${values.map((_, i) => `($${i * 5 + 1}, $${i * 5 + 2}, $${i * 5 + 3}, $${i * 5 + 4}, $${i * 5 + 5})`).join(', ')}
          ON CONFLICT DO NOTHING
        `;

        await pool.query(query, values.flat());
      }
    }
  }

  async fetchSleep(userId: string, sourceId: string, accessToken: string, startTimeMillis: number, endTimeMillis: number): Promise<void> {
    const startTime = new Date(startTimeMillis).toISOString();
    const endTime = new Date(endTimeMillis).toISOString();

    const response = await axios.get(
      `${API_BASE}/users/me/sessions?startTime=${startTime}&endTime=${endTime}&activityType=72`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const sessions = response.data.session || [];

    for (const session of sessions) {
      const startTime = new Date(parseInt(session.startTimeMillis));
      const endTime = new Date(parseInt(session.endTimeMillis));
      const durationMinutes = Math.floor(parseInt(session.activeTimeMillis) / 60000);

      await pool.query(
        `INSERT INTO sleep_sessions (
          user_id, source_id, start_time, end_time, duration_minutes
        )
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT DO NOTHING`,
        [userId, sourceId, startTime, endTime, durationMinutes]
      );
    }
  }

  async fetchData(userId: string, sourceId: string): Promise<void> {
    const dataSource = await getDataSource(userId, 'googlefit');
    if (!dataSource || !dataSource.oauthAccessToken) {
      throw new Error('No Google Fit data source found');
    }

    const endTime = Date.now();
    const startTime = endTime - 24 * 60 * 60 * 1000; // Last 24 hours

    await this.fetchSteps(userId, sourceId, dataSource.oauthAccessToken, startTime, endTime);
    await this.fetchHeartRate(userId, sourceId, dataSource.oauthAccessToken, startTime, endTime);
    await this.fetchSleep(userId, sourceId, dataSource.oauthAccessToken, startTime, endTime);

    await updateLastSync(sourceId);
  }
}

export const googleFitProvider = new GoogleFitProvider();
