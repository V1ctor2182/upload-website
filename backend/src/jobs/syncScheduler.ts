import cron from 'node-cron';
import pool from '../config/database';
import { fitbitProvider } from '../providers/fitbit';
import { ouraProvider } from '../providers/oura';
import { whoopProvider } from '../providers/whoop';

/**
 * Map of provider types to their implementation instances
 */
const providers: Record<string, any> = {
  fitbit: fitbitProvider,
  oura: ouraProvider,
  whoop: whoopProvider,
};

/**
 * Sync data for a single data source
 */
async function syncDataSource(source: any): Promise<void> {
  const provider = providers[source.type];

  if (!provider) {
    console.warn(`No provider found for type: ${source.type}`);
    return;
  }

  try {
    console.log(`[Sync] Starting sync for ${source.type} (user: ${source.user_id})`);
    await provider.fetchData(source.user_id, source.id);
    console.log(`[Sync] ✓ Successfully synced ${source.type} for user ${source.user_id}`);
  } catch (error: any) {
    console.error(`[Sync] ✗ Failed to sync ${source.type} for user ${source.user_id}:`, error.message);

    // Update connection status if authentication fails
    if (error.response?.status === 401 || error.response?.status === 403) {
      await pool.query(
        `UPDATE data_sources SET connection_status = 'error', updated_at = NOW() WHERE id = $1`,
        [source.id]
      );
      console.error(`[Sync] Marked ${source.type} as error due to auth failure`);
    }
  }
}

/**
 * Main sync job - runs periodically to sync all connected OAuth data sources
 */
async function syncAllDataSources(): Promise<void> {
  console.log('[Sync] Starting scheduled sync for all OAuth data sources...');

  try {
    // Query all OAuth data sources that are connected and need syncing
    // We sync sources that either:
    // 1. Have never been synced (last_sync_at IS NULL)
    // 2. Haven't been synced in the last 6 hours
    const result = await pool.query(`
      SELECT id, user_id, type, last_sync_at
      FROM data_sources
      WHERE connection_method = 'oauth'
        AND connection_status = 'connected'
        AND (
          last_sync_at IS NULL
          OR last_sync_at < NOW() - INTERVAL '6 hours'
        )
      ORDER BY last_sync_at ASC NULLS FIRST
    `);

    if (result.rows.length === 0) {
      console.log('[Sync] No data sources need syncing at this time');
      return;
    }

    console.log(`[Sync] Found ${result.rows.length} data source(s) to sync`);

    // Sync each data source
    for (const source of result.rows) {
      await syncDataSource(source);

      // Add a small delay between syncs to avoid rate limiting
      await new Promise(resolve => setTimeout(resolve, 1000));
    }

    console.log('[Sync] Completed scheduled sync');
  } catch (error) {
    console.error('[Sync] Error during scheduled sync:', error);
  }
}

/**
 * Sync a specific user's data source (triggered by webhook or manual request)
 */
export async function syncUserDataSource(userId: string, providerType: string): Promise<void> {
  console.log(`[Sync] Manual sync requested for ${providerType} (user: ${userId})`);

  try {
    const result = await pool.query(
      `SELECT id, user_id, type
       FROM data_sources
       WHERE user_id = $1 AND type = $2 AND connection_status = 'connected'`,
      [userId, providerType]
    );

    if (result.rows.length === 0) {
      throw new Error(`No connected ${providerType} data source found for user ${userId}`);
    }

    await syncDataSource(result.rows[0]);
  } catch (error) {
    console.error(`[Sync] Manual sync failed:`, error);
    throw error;
  }
}

/**
 * Initialize scheduled sync jobs
 */
export function initializeSyncScheduler(): void {
  console.log('[Sync] Initializing data sync scheduler...');

  // Schedule sync every 6 hours
  // Cron pattern: '0 */6 * * *' means "at minute 0 of every 6th hour"
  // This runs at: 00:00, 06:00, 12:00, 18:00 daily
  cron.schedule('0 */6 * * *', async () => {
    await syncAllDataSources();
  });

  console.log('[Sync] ✓ Scheduler initialized - syncing every 6 hours at 00:00, 06:00, 12:00, 18:00');

  // Optional: Run an initial sync on startup (disabled by default)
  // Uncomment the following line if you want to sync immediately when the server starts
  // syncAllDataSources().catch(console.error);
}

/**
 * Sync all data sources immediately (for manual triggering or testing)
 */
export async function runManualSync(): Promise<void> {
  await syncAllDataSources();
}

// Export for use in other modules
export default {
  initializeSyncScheduler,
  syncUserDataSource,
  runManualSync,
};
