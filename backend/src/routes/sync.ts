import { Router, Request, Response } from 'express';
import { syncUserDataSource, runManualSync } from '../jobs/syncScheduler';
import pool from '../config/database';

const router = Router();

/**
 * POST /api/v1/sync/user/:userId/:provider
 * Manually trigger sync for a specific user's data source
 *
 * Example: POST /api/v1/sync/user/123e4567-e89b-12d3-a456-426614174000/fitbit
 */
router.post('/user/:userId/:provider', async (req: Request, res: Response) => {
  try {
    const { userId, provider } = req.params;

    if (!userId || !provider) {
      return res.status(400).json({
        error: 'Missing required parameters: userId and provider',
      });
    }

    // Validate provider type (OAuth providers that support polling)
    // Note: Terra providers are not included - they receive data via webhooks
    const validProviders = ['fitbit', 'oura', 'whoop', 'googlefit'];
    if (!validProviders.includes(provider)) {
      return res.status(400).json({
        error: `Invalid provider. Must be one of: ${validProviders.join(', ')}`,
      });
    }

    await syncUserDataSource(userId, provider);

    res.json({
      success: true,
      message: `Successfully synced ${provider} data for user ${userId}`,
    });
  } catch (error: any) {
    console.error('Manual sync error:', error);
    res.status(500).json({
      error: 'Failed to sync data',
      message: error.message,
    });
  }
});

/**
 * POST /api/v1/sync/all
 * Manually trigger sync for all connected OAuth data sources
 * (Admin endpoint - should be protected in production)
 */
router.post('/all', async (req: Request, res: Response) => {
  try {
    // In production, add authentication check here
    // if (!req.user?.isAdmin) {
    //   return res.status(403).json({ error: 'Unauthorized' });
    // }

    // Run sync in background
    runManualSync().catch(console.error);

    res.json({
      success: true,
      message: 'Manual sync triggered for all data sources',
    });
  } catch (error: any) {
    console.error('Manual sync all error:', error);
    res.status(500).json({
      error: 'Failed to trigger sync',
      message: error.message,
    });
  }
});

/**
 * GET /api/v1/sync/status/:userId
 * Get sync status for all data sources of a user
 */
router.get('/status/:userId', async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;

    const result = await pool.query(
      `SELECT type, connection_status, last_sync_at, updated_at
       FROM data_sources
       WHERE user_id = $1
       ORDER BY type`,
      [userId]
    );

    res.json({
      userId,
      dataSources: result.rows.map((row: any) => ({
        provider: row.type,
        status: row.connection_status,
        lastSyncAt: row.last_sync_at,
        updatedAt: row.updated_at,
      })),
    });
  } catch (error: any) {
    console.error('Get sync status error:', error);
    res.status(500).json({
      error: 'Failed to get sync status',
      message: error.message,
    });
  }
});

export default router;
