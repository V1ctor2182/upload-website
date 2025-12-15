import { DataSource, OAuthProvider } from '../types/oauth';
import { getDataSource, upsertDataSource } from './dataSourceService';
import { fitbitProvider } from '../providers/fitbit';
import { ouraProvider } from '../providers/oura';
import { whoopProvider } from '../providers/whoop';
import { googleFitProvider } from '../providers/googlefit';

/**
 * Token Refresh Service
 *
 * Handles OAuth token expiration and refresh with:
 * - Expiration checking
 * - Automatic refresh before API calls
 * - Refresh token rotation handling
 * - Concurrent refresh prevention (mutex/locking)
 */

// Map provider types to their instances
const providers: Record<string, OAuthProvider> = {
  fitbit: fitbitProvider,
  oura: ouraProvider,
  whoop: whoopProvider,
  googlefit: googleFitProvider,
};

// Mutex to prevent concurrent token refreshes for the same data source
// Key format: "userId:providerType"
const refreshLocks = new Map<string, Promise<void>>();

/**
 * Check if an access token is expired or will expire soon
 * @param expiresAt - Token expiration timestamp
 * @param bufferMinutes - Refresh tokens this many minutes before expiration (default: 5)
 */
export function isTokenExpired(expiresAt: Date | null | undefined, bufferMinutes: number = 5): boolean {
  if (!expiresAt) {
    // If no expiration time is set, assume token is valid
    // This shouldn't happen in normal operation
    return false;
  }

  const now = new Date();
  const expirationTime = new Date(expiresAt);
  const bufferMs = bufferMinutes * 60 * 1000;

  // Return true if token has expired OR will expire within buffer period
  return expirationTime.getTime() - now.getTime() <= bufferMs;
}

/**
 * Refresh OAuth tokens for a data source if needed
 *
 * This function:
 * 1. Checks if token is expired or expiring soon
 * 2. Uses a mutex to prevent concurrent refreshes
 * 3. Calls provider's refreshToken() method
 * 4. Persists new tokens (handling refresh token rotation)
 * 5. Returns updated data source with fresh tokens
 *
 * @param userId - User ID
 * @param providerType - Provider type (fitbit, oura, whoop, googlefit)
 * @returns Updated DataSource with fresh tokens
 */
export async function ensureFreshToken(
  userId: string,
  providerType: string
): Promise<DataSource> {
  // Get current data source
  const dataSource = await getDataSource(userId, providerType);

  if (!dataSource) {
    throw new Error(`No ${providerType} data source found for user ${userId}`);
  }

  if (!dataSource.oauthRefreshToken) {
    throw new Error(`No refresh token available for ${providerType}`);
  }

  // Check if token needs refresh
  const needsRefresh = isTokenExpired(dataSource.oauthTokenExpiresAt);

  if (!needsRefresh) {
    // Token is still valid, return current data source
    return dataSource;
  }

  // Use mutex to prevent concurrent refreshes
  const lockKey = `${userId}:${providerType}`;

  // If there's already a refresh in progress, wait for it
  if (refreshLocks.has(lockKey)) {
    console.log(`[TokenRefresh] Waiting for existing refresh: ${providerType} (user: ${userId})`);
    await refreshLocks.get(lockKey);

    // After waiting, get the updated data source
    const updatedDataSource = await getDataSource(userId, providerType);
    if (!updatedDataSource) {
      throw new Error(`Data source disappeared during refresh: ${providerType}`);
    }
    return updatedDataSource;
  }

  // Start refresh process
  console.log(`[TokenRefresh] Refreshing token: ${providerType} (user: ${userId})`);

  const refreshPromise = (async () => {
    try {
      const provider = providers[providerType];
      if (!provider || !provider.refreshToken) {
        throw new Error(`Provider ${providerType} does not support token refresh`);
      }

      // Call provider's refreshToken method
      const newTokens = await provider.refreshToken(dataSource.oauthRefreshToken!);

      // CRITICAL: Handle refresh token rotation
      // Some providers return a new refresh token, others don't
      // If no new refresh token is returned, preserve the existing one
      const refreshTokenToStore = newTokens.refreshToken || dataSource.oauthRefreshToken;

      // Persist new tokens to database
      await upsertDataSource(
        userId,
        providerType,
        newTokens.accessToken,
        refreshTokenToStore,
        newTokens.expiresAt
      );

      console.log(`[TokenRefresh] ✓ Successfully refreshed token: ${providerType} (user: ${userId})`);
    } catch (error: any) {
      console.error(`[TokenRefresh] ✗ Failed to refresh token: ${providerType} (user: ${userId})`, error.message);

      // If refresh fails with 400/401, the refresh token is likely invalid
      // Mark the data source as having an error
      if (error.response?.status === 400 || error.response?.status === 401) {
        const pool = await import('../config/database').then(m => m.default);
        await pool.query(
          `UPDATE data_sources SET connection_status = 'error', updated_at = NOW() WHERE user_id = $1 AND type = $2`,
          [userId, providerType]
        );
        console.error(`[TokenRefresh] Marked ${providerType} as error - refresh token invalid`);
      }

      throw error;
    } finally {
      // Release the lock
      refreshLocks.delete(lockKey);
    }
  })();

  // Store the promise so other concurrent requests can wait
  refreshLocks.set(lockKey, refreshPromise);

  // Wait for refresh to complete
  await refreshPromise;

  // Get and return the updated data source
  const updatedDataSource = await getDataSource(userId, providerType);
  if (!updatedDataSource) {
    throw new Error(`Data source disappeared after refresh: ${providerType}`);
  }

  return updatedDataSource;
}

/**
 * Execute an API call with automatic token refresh on 401 errors
 *
 * This is a wrapper function that:
 * 1. Executes the API call
 * 2. If it fails with 401 (unauthorized), refreshes the token
 * 3. Retries the API call once with the fresh token
 *
 * @param userId - User ID
 * @param providerType - Provider type
 * @param apiCall - Function that makes the API call (receives fresh access token)
 * @returns Result of the API call
 */
export async function withTokenRefresh<T>(
  userId: string,
  providerType: string,
  apiCall: (accessToken: string) => Promise<T>
): Promise<T> {
  // Get current data source
  let dataSource = await getDataSource(userId, providerType);

  if (!dataSource || !dataSource.oauthAccessToken) {
    throw new Error(`No ${providerType} data source found for user ${userId}`);
  }

  // Proactively refresh if token is expired
  if (isTokenExpired(dataSource.oauthTokenExpiresAt)) {
    dataSource = await ensureFreshToken(userId, providerType);
  }

  try {
    // Try the API call with current token
    return await apiCall(dataSource.oauthAccessToken!);
  } catch (error: any) {
    // If we get a 401, the token might be expired despite our checks
    // (could happen if expires_at was wrong, or token was revoked)
    if (error.response?.status === 401) {
      console.log(`[TokenRefresh] Got 401, attempting token refresh: ${providerType} (user: ${userId})`);

      // Refresh the token
      dataSource = await ensureFreshToken(userId, providerType);

      // Retry the API call once with fresh token
      return await apiCall(dataSource.oauthAccessToken!);
    }

    // For other errors, just throw
    throw error;
  }
}
