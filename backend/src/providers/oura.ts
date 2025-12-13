import axios from 'axios';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { OAuthProvider, OAuthTokens } from '../types/oauth';
import { upsertDataSource, getDataSource, updateLastSync } from '../services/dataSourceService';
import pool from '../config/database';

dotenv.config();

const OURA_CLIENT_ID = process.env.OURA_CLIENT_ID!;
const OURA_CLIENT_SECRET = process.env.OURA_CLIENT_SECRET!;
const OURA_REDIRECT_URI = process.env.OURA_REDIRECT_URI!;

const AUTH_URL = 'https://cloud.ouraring.com/oauth/authorize';
const TOKEN_URL = 'https://api.ouraring.com/oauth/token';
const API_BASE = 'https://api.ouraring.com/v2';

const stateStore = new Map<string, { userId: string; expires: number }>();

export class OuraProvider implements OAuthProvider {
  authorize(userId: string): string {
    const state = crypto.randomBytes(16).toString('hex');
    const expires = Date.now() + 10 * 60 * 1000;

    stateStore.set(state, { userId, expires });

    const params = new URLSearchParams({
      client_id: OURA_CLIENT_ID,
      response_type: 'code',
      scope: 'daily heartrate personal',
      redirect_uri: OURA_REDIRECT_URI,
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
        redirect_uri: OURA_REDIRECT_URI,
        client_id: OURA_CLIENT_ID,
        client_secret: OURA_CLIENT_SECRET,
      }),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      }
    );

    const { access_token, refresh_token, expires_in } = response.data;
    const expiresAt = new Date(Date.now() + expires_in * 1000);

    await upsertDataSource(stateData.userId, 'oura', access_token, refresh_token, expiresAt);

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
        client_id: OURA_CLIENT_ID,
        client_secret: OURA_CLIENT_SECRET,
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
    const dataSource = await getDataSource(userId, 'oura');
    if (!dataSource || !dataSource.oauthAccessToken) {
      throw new Error('No Oura data source found');
    }

    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 30);
    const startDateStr = startDate.toISOString().split('T')[0];

    try {
      await this.fetchSleep(userId, dataSource.id, dataSource.oauthAccessToken, startDateStr, endDate);
      await this.fetchActivity(userId, dataSource.id, dataSource.oauthAccessToken, startDateStr, endDate);
      await this.fetchHeartRate(userId, dataSource.id, dataSource.oauthAccessToken, startDateStr, endDate);
    } catch (error) {
      console.error('Error fetching Oura historical data:', error);
    }

    await updateLastSync(dataSource.id);
  }

  async fetchSleep(userId: string, sourceId: string, accessToken: string, startDate: string, endDate: string): Promise<void> {
    const response = await axios.get(
      `${API_BASE}/usercollection/sleep?start_date=${startDate}&end_date=${endDate}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const sleepSessions = response.data.data || [];

    for (const session of sleepSessions) {
      const startTime = new Date(session.bedtime_start);
      const endTime = new Date(session.bedtime_end);
      const durationMinutes = Math.floor(session.total_sleep_duration / 60);

      const deepMinutes = Math.floor((session.deep_sleep_duration || 0) / 60);
      const lightMinutes = Math.floor((session.light_sleep_duration || 0) / 60);
      const remMinutes = Math.floor((session.rem_sleep_duration || 0) / 60);
      const awakeMinutes = Math.floor((session.awake_time || 0) / 60);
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

      // Store HRV if available
      if (session.hrv?.average) {
        await pool.query(
          `INSERT INTO hrv (user_id, source_id, timestamp, rmssd)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING`,
          [userId, sourceId, startTime, session.hrv.average]
        );
      }
    }
  }

  async fetchActivity(userId: string, sourceId: string, accessToken: string, startDate: string, endDate: string): Promise<void> {
    const response = await axios.get(
      `${API_BASE}/usercollection/daily_activity?start_date=${startDate}&end_date=${endDate}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const activities = response.data.data || [];

    for (const activity of activities) {
      const steps = activity.steps || 0;

      if (steps > 0) {
        await pool.query(
          `INSERT INTO steps (user_id, source_id, date, count)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING`,
          [userId, sourceId, activity.day, steps]
        );
      }
    }
  }

  async fetchHeartRate(userId: string, sourceId: string, accessToken: string, startDate: string, endDate: string): Promise<void> {
    const startDateTime = `${startDate}T00:00:00`;
    const endDateTime = `${endDate}T23:59:59`;

    const response = await axios.get(
      `${API_BASE}/usercollection/heartrate?start_datetime=${startDateTime}&end_datetime=${endDateTime}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    const heartRateData = response.data.data || [];

    if (heartRateData.length > 0) {
      const values: any[] = [];
      heartRateData.forEach((record: any) => {
        const timestamp = new Date(record.timestamp);
        const bpm = record.bpm;
        values.push([userId, sourceId, timestamp, bpm, false]);
      });

      const query = `
        INSERT INTO heart_rate (user_id, source_id, timestamp, value, resting_hr)
        VALUES ${values.map((_, i) => `($${i * 5 + 1}, $${i * 5 + 2}, $${i * 5 + 3}, $${i * 5 + 4}, $${i * 5 + 5})`).join(', ')}
        ON CONFLICT DO NOTHING
      `;

      await pool.query(query, values.flat());
    }
  }

  async fetchData(userId: string, sourceId: string): Promise<void> {
    const dataSource = await getDataSource(userId, 'oura');
    if (!dataSource || !dataSource.oauthAccessToken) {
      throw new Error('No Oura data source found');
    }

    // Use last_sync_at to fetch only new data since last sync
    // If never synced, default to last 7 days
    const endDate = new Date();
    const startDate = dataSource.lastSyncAt
      ? new Date(dataSource.lastSyncAt)
      : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago

    const startDateStr = startDate.toISOString().split('T')[0];
    const endDateStr = endDate.toISOString().split('T')[0];

    await this.fetchSleep(userId, sourceId, dataSource.oauthAccessToken, startDateStr, endDateStr);
    await this.fetchActivity(userId, sourceId, dataSource.oauthAccessToken, startDateStr, endDateStr);
    await this.fetchHeartRate(userId, sourceId, dataSource.oauthAccessToken, startDateStr, endDateStr);

    await updateLastSync(sourceId);
  }
}

export const ouraProvider = new OuraProvider();
