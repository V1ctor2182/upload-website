import express, { Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { getUserDataSources } from '../services/dataSourceService';

const router = express.Router();

/**
 * GET /api/v1/devices
 * Get all connected devices for the authenticated user
 */
router.get('/', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;

  try {
    const dataSources = await getUserDataSources(userId);

    // Filter to show OAuth and Terra connected devices (not manual uploads)
    const devices = dataSources
      .filter((source) => ['oauth', 'terra'].includes(source.connectionMethod))
      .map((source) => ({
        id: source.id,
        type: source.type,
        connection_method: source.connectionMethod,
        connection_status: source.connectionStatus,
        last_sync_at: source.lastSyncAt,
        created_at: source.createdAt,
      }));

    res.json({
      success: true,
      data: devices,
    });
  } catch (error) {
    console.error('Error fetching devices:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch devices',
      },
    });
  }
});

export default router;
