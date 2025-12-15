import pool from '../config/database';
import { DataSource } from '../types/oauth';
import { encryptTokenForDB, decryptTokenFromDB } from '../utils/crypto';

/**
 * Create or update a data source for a user
 */
export async function upsertDataSource(
  userId: string,
  type: string,
  accessToken: string,
  refreshToken?: string,
  expiresAt?: Date
): Promise<DataSource> {
  const encryptedAccessToken = encryptTokenForDB(accessToken);
  const encryptedRefreshToken = refreshToken ? encryptTokenForDB(refreshToken) : null;

  // IMPORTANT: Only update refresh_token if a new one is provided
  // This prevents overwriting valid refresh tokens with NULL when providers
  // don't return a new refresh token on every token refresh
  const query = `
    INSERT INTO data_sources (
      user_id,
      type,
      connection_method,
      connection_status,
      oauth_access_token,
      oauth_refresh_token,
      oauth_token_expires_at,
      last_sync_at
    )
    VALUES ($1, $2, 'oauth', 'connected', $3, $4, $5, NOW())
    ON CONFLICT (user_id, type)
    DO UPDATE SET
      oauth_access_token = EXCLUDED.oauth_access_token,
      oauth_refresh_token = COALESCE(EXCLUDED.oauth_refresh_token, data_sources.oauth_refresh_token),
      oauth_token_expires_at = EXCLUDED.oauth_token_expires_at,
      connection_status = 'connected',
      last_sync_at = NOW(),
      updated_at = NOW()
    RETURNING *
  `;

  const values = [userId, type, encryptedAccessToken, encryptedRefreshToken, expiresAt];
  const result = await pool.query(query, values);

  return mapDataSource(result.rows[0]);
}

/**
 * Get data source by user and type
 */
export async function getDataSource(userId: string, type: string): Promise<DataSource | null> {
  const query = `
    SELECT * FROM data_sources
    WHERE user_id = $1 AND type = $2
  `;

  const result = await pool.query(query, [userId, type]);

  if (result.rows.length === 0) {
    return null;
  }

  return mapDataSource(result.rows[0]);
}

/**
 * Get all data sources for a user
 */
export async function getUserDataSources(userId: string): Promise<DataSource[]> {
  const query = `
    SELECT * FROM data_sources
    WHERE user_id = $1
    ORDER BY created_at DESC
  `;

  const result = await pool.query(query, [userId]);
  return result.rows.map(mapDataSource);
}

/**
 * Update sync timestamp
 */
export async function updateLastSync(sourceId: string): Promise<void> {
  const query = `
    UPDATE data_sources
    SET last_sync_at = NOW(), updated_at = NOW()
    WHERE id = $1
  `;

  await pool.query(query, [sourceId]);
}

/**
 * Update connection status
 */
export async function updateConnectionStatus(
  sourceId: string,
  status: 'connected' | 'disconnected' | 'pending' | 'error'
): Promise<void> {
  const query = `
    UPDATE data_sources
    SET connection_status = $1, updated_at = NOW()
    WHERE id = $1
  `;

  await pool.query(query, [status, sourceId]);
}

/**
 * Disconnect a data source
 */
export async function disconnectDataSource(userId: string, type: string): Promise<void> {
  const query = `
    UPDATE data_sources
    SET
      connection_status = 'disconnected',
      oauth_access_token = NULL,
      oauth_refresh_token = NULL,
      oauth_token_expires_at = NULL,
      updated_at = NOW()
    WHERE user_id = $1 AND type = $2
  `;

  await pool.query(query, [userId, type]);
}

/**
 * Map database row to DataSource object
 */
function mapDataSource(row: any): DataSource {
  return {
    id: row.id,
    userId: row.user_id,
    type: row.type,
    connectionMethod: row.connection_method,
    connectionStatus: row.connection_status,
    lastSyncAt: row.last_sync_at,
    oauthAccessToken: row.oauth_access_token ? decryptTokenFromDB(row.oauth_access_token) : undefined,
    oauthRefreshToken: row.oauth_refresh_token ? decryptTokenFromDB(row.oauth_refresh_token) : undefined,
    oauthTokenExpiresAt: row.oauth_token_expires_at,
    metadata: row.metadata,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
