import cron, { ScheduledTask } from 'node-cron';
import pool from '../config/database';
import { fitbitProvider } from '../providers/fitbit';
import { ouraProvider } from '../providers/oura';
import { whoopProvider } from '../providers/whoop';
import { googleFitProvider } from '../providers/googlefit';
import { ensureFreshToken } from '../services/tokenRefreshService';
import { getSetting } from '../services/settingsService';

/**
 * Map of provider types to their implementation instances
 */
const providers: Record<string, any> = {
  fitbit: fitbitProvider,
  oura: ouraProvider,
  whoop: whoopProvider,
  googlefit: googleFitProvider,
};

/**
 * Current cron task instance (for dynamic updates)
 */
let currentCronTask: ScheduledTask | null = null;

/**
 * Sync data for a single data source
 */
async function syncDataSource(
  source: any,
  triggerType: 'scheduled' | 'manual' | 'oauth_callback' = 'scheduled',
  triggeredByAdminId?: string
): Promise<string> {
  const provider = providers[source.type];

  if (!provider) {
    console.warn(`No provider found for type: ${source.type}`);
    throw new Error(`No provider found for type: ${source.type}`);
  }

  const startTime = Date.now();

  // Create sync_run record
  const syncRunResult = await pool.query(
    `INSERT INTO sync_runs
     (data_source_id, user_id, provider, trigger_type, triggered_by_admin_id, status, started_at)
     VALUES ($1, $2, $3, $4, $5, 'running', NOW())
     RETURNING id`,
    [source.id, source.user_id, source.type, triggerType, triggeredByAdminId || null]
  );

  const syncRunId = syncRunResult.rows[0].id;

  try {
    console.log(`[Sync] Starting sync for ${source.type} (user: ${source.user_id}, run: ${syncRunId})`);

    // Ensure we have a fresh access token before syncing
    // This prevents 401 errors due to expired tokens
    await ensureFreshToken(source.user_id, source.type);

    await provider.fetchData(source.user_id, source.id);

    const duration = Date.now() - startTime;

    // Update sync_run as successful
    await pool.query(
      `UPDATE sync_runs
       SET status = 'success',
           completed_at = NOW(),
           duration_ms = $1,
           records_succeeded = 0
       WHERE id = $2`,
      [duration, syncRunId]
    );

    // Update data source last_sync_at
    await pool.query(
      `UPDATE data_sources SET last_sync_at = NOW(), updated_at = NOW() WHERE id = $1`,
      [source.id]
    );

    console.log(`[Sync] ✓ Successfully synced ${source.type} for user ${source.user_id} (${duration}ms)`);
    return syncRunId;
  } catch (error: any) {
    const duration = Date.now() - startTime;
    console.error(`[Sync] ✗ Failed to sync ${source.type} for user ${source.user_id}:`, error.message);

    // Determine error code
    let errorCode = 'SYNC_ERROR';
    if (error.response?.status === 401 || error.response?.status === 403) {
      errorCode = 'AUTH_EXPIRED';
    } else if (error.response?.status === 429) {
      errorCode = 'RATE_LIMIT';
    } else if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
      errorCode = 'NETWORK_ERROR';
    }

    // Update sync_run as failed
    await pool.query(
      `UPDATE sync_runs
       SET status = 'failed',
           completed_at = NOW(),
           duration_ms = $1,
           error_code = $2,
           error_message = $3
       WHERE id = $4`,
      [duration, errorCode, error.message, syncRunId]
    );

    // Update connection status if authentication fails
    if (error.response?.status === 401 || error.response?.status === 403) {
      await pool.query(
        `UPDATE data_sources SET connection_status = 'error', updated_at = NOW() WHERE id = $1`,
        [source.id]
      );
      console.error(`[Sync] Marked ${source.type} as error due to auth failure`);
    }

    throw error;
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
export async function syncUserDataSource(
  userId: string,
  providerType?: string,
  triggerType: 'scheduled' | 'manual' | 'oauth_callback' = 'manual',
  triggeredByAdminId?: string
): Promise<string> {
  console.log(`[Sync] Manual sync requested for ${providerType || 'all providers'} (user: ${userId})`);

  try {
    let query = `SELECT id, user_id, type
       FROM data_sources
       WHERE user_id = $1 AND connection_status = 'connected'`;
    const params: any[] = [userId];

    if (providerType) {
      params.push(providerType);
      query += ` AND type = $${params.length}`;
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      throw new Error(`No connected ${providerType || 'data sources'} found for user ${userId}`);
    }

    // Sync the first matching source and return its sync_run_id
    const syncRunId = await syncDataSource(result.rows[0], triggerType, triggeredByAdminId);
    return syncRunId;
  } catch (error) {
    console.error(`[Sync] Manual sync failed:`, error);
    throw error;
  }
}

/**
 * Initialize scheduled sync jobs
 */
export async function initializeSyncScheduler(): Promise<void> {
  console.log('[Sync] Initializing data sync scheduler...');

  try {
    // Read sync frequency from settings
    const frequencySetting = await getSetting('sync.frequency');
    const cronExpression = frequencySetting?.value?.cron || '0 */6 * * *';
    const intervalHours = frequencySetting?.value?.interval_hours || 6;

    // Schedule sync with configured frequency
    currentCronTask = cron.schedule(cronExpression, async () => {
      await syncAllDataSources();
    });

    console.log(`[Sync] ✓ Scheduler initialized - syncing every ${intervalHours} hours (cron: ${cronExpression})`);
  } catch (error) {
    console.error('[Sync] Failed to initialize scheduler from settings, using default:', error);

    // Fallback to default schedule
    currentCronTask = cron.schedule('0 */6 * * *', async () => {
      await syncAllDataSources();
    });

    console.log('[Sync] ✓ Scheduler initialized with default - syncing every 6 hours');
  }

  // Optional: Run an initial sync on startup (disabled by default)
  // Uncomment the following line if you want to sync immediately when the server starts
  // syncAllDataSources().catch(console.error);
}

/**
 * Update the sync schedule dynamically
 * @param cronExpression - New cron expression
 */
export async function updateSyncSchedule(cronExpression: string): Promise<void> {
  console.log(`[Sync] Updating sync schedule to: ${cronExpression}`);

  // Stop current cron task if exists
  if (currentCronTask) {
    currentCronTask.stop();
    console.log('[Sync] Stopped existing cron task');
  }

  // Start new cron task with updated schedule
  currentCronTask = cron.schedule(cronExpression, async () => {
    await syncAllDataSources();
  });

  console.log('[Sync] ✓ Sync schedule updated successfully');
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
  updateSyncSchedule,
};
