import express, { Response } from 'express';
import { requireAdmin, requireAdminWrite, AdminRequest } from '../middleware/adminAuth';
import pool from '../config/database';
import { logAdminAction } from '../utils/auditLog';
import { syncUserDataSource, updateSyncSchedule } from '../jobs/syncScheduler';
import { getSettings, updateSetting } from '../services/settingsService';

const router = express.Router();

/**
 * ============================================================
 * ADMIN OVERVIEW ENDPOINT
 * ============================================================
 */

/**
 * GET /api/v1/admin/overview
 * Get dashboard overview statistics and provider breakdown
 * Auth: Requires admin or viewer role
 */
router.get('/overview', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    // Fetch from admin_overview_stats view
    const statsResult = await pool.query('SELECT * FROM admin_overview_stats');

    // Fetch provider breakdown from view
    const providerResult = await pool.query('SELECT * FROM admin_provider_sync_stats');

    // Fetch recent activity counts
    const activityResult = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE started_at > NOW() - INTERVAL '1 hour') as last_hour,
        COUNT(*) FILTER (WHERE started_at > NOW() - INTERVAL '6 hours') as last_6_hours,
        COUNT(*) FILTER (WHERE started_at > NOW() - INTERVAL '24 hours') as last_24_hours
      FROM sync_runs
    `);

    res.json({
      success: true,
      data: {
        stats: statsResult.rows[0] || {},
        provider_breakdown: providerResult.rows,
        recent_sync_activity: activityResult.rows[0] || {},
      },
    });
  } catch (error) {
    console.error('Admin overview error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch overview' },
    });
  }
});

/**
 * ============================================================
 * USERS ENDPOINTS
 * ============================================================
 */

/**
 * GET /api/v1/admin/users
 * Get paginated users list with search and filters
 * Auth: Requires admin or viewer role
 */
router.get('/users', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const {
      search = '',
      provider,
      status,
      sort = 'created_at',
      order = 'desc',
      limit = '50',
      offset = '0',
    } = req.query;

    const validSort = ['created_at', 'email'];
    const validOrder = ['asc', 'desc'];
    const sortField = validSort.includes(sort as string) ? sort : 'created_at';
    const sortOrder = validOrder.includes(order as string) ? order : 'desc';
    const pageLimit = Math.min(parseInt(limit as string) || 50, 100);
    const pageOffset = parseInt(offset as string) || 0;

    // Build dynamic query
    let query = `
      SELECT
        u.id,
        u.email,
        u.name,
        u.role,
        u.email_verified,
        u.created_at,
        COUNT(DISTINCT ds.id) FILTER (WHERE ds.connection_status = 'connected') as connected_sources_count,
        COUNT(DISTINCT ds.id) FILTER (WHERE ds.connection_status = 'error') as error_sources_count,
        MAX(ds.last_sync_at) as last_sync_at,
        ARRAY_AGG(DISTINCT ds.type) FILTER (WHERE ds.type IS NOT NULL) as providers
      FROM users u
      LEFT JOIN data_sources ds ON u.id = ds.user_id
    `;

    const params: any[] = [];
    const conditions: string[] = [];

    // Search filter
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.email ILIKE $${params.length} OR u.name ILIKE $${params.length})`);
    }

    // Provider filter
    if (provider) {
      params.push(provider);
      conditions.push(`EXISTS (
        SELECT 1 FROM data_sources ds2
        WHERE ds2.user_id = u.id AND ds2.type = $${params.length}
      )`);
    }

    // Status filter
    if (status) {
      params.push(status);
      conditions.push(`EXISTS (
        SELECT 1 FROM data_sources ds3
        WHERE ds3.user_id = u.id AND ds3.connection_status = $${params.length}
      )`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ` GROUP BY u.id, u.email, u.name, u.role, u.email_verified, u.created_at`;

    // Get total count
    const countQuery = `SELECT COUNT(DISTINCT u.id) as total FROM users u
      LEFT JOIN data_sources ds ON u.id = ds.user_id
      ${conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : ''}`;
    const countResult = await pool.query(countQuery, params);

    // Add sorting and pagination
    query += ` ORDER BY u.${sortField} ${(sortOrder as string).toUpperCase()}`;
    params.push(pageLimit, pageOffset);
    query += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: {
        users: result.rows,
        total: parseInt(countResult.rows[0].total),
        limit: pageLimit,
        offset: pageOffset,
      },
    });
  } catch (error) {
    console.error('Admin users list error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch users' },
    });
  }
});

/**
 * GET /api/v1/admin/users/:id
 * Get detailed user information
 * Auth: Requires admin or viewer role
 */
router.get('/users/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Validate UUID
    if (!id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'Invalid user ID format' },
      });
      return;
    }

    // Fetch user
    const userResult = await pool.query(
      'SELECT id, email, name, role, email_verified, created_at FROM users WHERE id = $1',
      [id]
    );

    if (userResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' },
      });
      return;
    }

    // Fetch data sources
    const sourcesResult = await pool.query(
      `SELECT id, type as provider, type as device_name, connection_status, connection_method as source_type, last_sync_at, created_at
       FROM data_sources
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [id]
    );

    // Fetch recent syncs
    const syncsResult = await pool.query(
      `SELECT id, provider, started_at, completed_at, duration_ms, status, trigger_type, records_succeeded
       FROM sync_runs
       WHERE user_id = $1
       ORDER BY started_at DESC
       LIMIT 20`,
      [id]
    );

    // Fetch recent errors
    const errorsResult = await pool.query(
      `SELECT id, provider, started_at, status, error_code, error_message
       FROM sync_runs
       WHERE user_id = $1 AND status = 'failed'
       ORDER BY started_at DESC
       LIMIT 10`,
      [id]
    );

    // Fetch stats
    const statsResult = await pool.query(
      `SELECT
        COUNT(*) as total_syncs,
        COUNT(*) FILTER (WHERE status = 'success') as successful_syncs,
        COUNT(*) FILTER (WHERE status = 'failed') as failed_syncs,
        SUM(records_succeeded) as total_data_points
       FROM sync_runs
       WHERE user_id = $1`,
      [id]
    );

    res.json({
      success: true,
      data: {
        user: userResult.rows[0],
        data_sources: sourcesResult.rows,
        recent_syncs: syncsResult.rows,
        recent_errors: errorsResult.rows,
        stats: statsResult.rows[0],
      },
    });
  } catch (error) {
    console.error('Admin user detail error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch user details' },
    });
  }
});

/**
 * POST /api/v1/admin/users/:id/sync
 * Trigger manual sync for a user
 * Auth: Requires admin role (write operation)
 */
router.post('/users/:id/sync', requireAdmin, requireAdminWrite, async (req: AdminRequest, res: Response) => {
  try {
    const { id } = req.params;
    const { provider } = req.body;

    if (!provider) {
      res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Provider is required' },
      });
      return;
    }

    // Validate user exists
    const userCheck = await pool.query('SELECT id, email FROM users WHERE id = $1', [id]);
    if (userCheck.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' },
      });
      return;
    }

    // Get data sources to sync (OAuth and Terra connections)
    let sourcesQuery = `
      SELECT id, type FROM data_sources
      WHERE user_id = $1
        AND connection_status = 'connected'
        AND connection_method IN ('oauth', 'terra')
    `;
    const params = [id];

    if (provider !== 'all') {
      params.push(provider);
      sourcesQuery += ` AND type = $${params.length}`;
    }

    const sourcesResult = await pool.query(sourcesQuery, params);

    if (sourcesResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'NO_SOURCES', message: 'No connected sources found for this provider' },
      });
      return;
    }

    // Trigger actual sync
    const syncRunId = await syncUserDataSource(
      id,
      provider === 'all' ? undefined : provider,
      'manual',
      req.user!.userId
    );

    // Log audit trail
    await logAdminAction(req, 'trigger_sync', 'user', id, {
      provider,
      sync_run_id: syncRunId,
    });

    res.json({
      success: true,
      data: {
        message: `Sync initiated successfully`,
        provider,
        sync_run_id: syncRunId,
      },
    });
  } catch (error) {
    console.error('Admin trigger sync error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to trigger sync' },
    });
  }
});

/**
 * ============================================================
 * DATA SOURCES ENDPOINTS
 * ============================================================
 */

/**
 * GET /api/v1/admin/data-sources
 * Get paginated data sources list with filters
 * Auth: Requires admin or viewer role
 */
router.get('/data-sources', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const {
      provider,
      status,
      stale,
      sort = 'last_sync_at',
      order = 'desc',
      limit = '50',
      offset = '0',
    } = req.query;

    const validSort = ['last_sync_at', 'created_at'];
    const validOrder = ['asc', 'desc'];
    const sortField = validSort.includes(sort as string) ? sort : 'last_sync_at';
    const sortOrder = validOrder.includes(order as string) ? order : 'desc';
    const pageLimit = Math.min(parseInt(limit as string) || 50, 100);
    const pageOffset = parseInt(offset as string) || 0;

    let query = `
      SELECT
        ds.id,
        ds.user_id,
        u.email as user_email,
        ds.type as provider,
        ds.type as device_name,
        ds.connection_status,
        ds.connection_method as source_type,
        ds.last_sync_at,
        ds.status_verified_at,
        ds.created_at,
        EXTRACT(EPOCH FROM (NOW() - ds.last_sync_at)) / 86400 as days_since_sync,
        EXTRACT(EPOCH FROM (NOW() - ds.status_verified_at)) / 3600 as hours_since_verification
      FROM data_sources ds
      JOIN users u ON ds.user_id = u.id
      WHERE 1=1
    `;

    const params: any[] = [];

    if (provider) {
      params.push(provider);
      query += ` AND ds.type = $${params.length}`;
    }

    if (status) {
      params.push(status);
      query += ` AND ds.connection_status = $${params.length}`;
    }

    if (stale === 'true') {
      query += ` AND ds.connection_status = 'connected'
                 AND ds.connection_method IN ('oauth', 'terra')
                 AND (ds.last_sync_at IS NULL OR ds.last_sync_at < NOW() - INTERVAL '7 days')`;
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM data_sources ds
      JOIN users u ON ds.user_id = u.id
      WHERE 1=1
      ${provider ? ` AND ds.type = $1` : ''}
      ${status && !provider ? ` AND ds.connection_status = $1` : ''}
      ${status && provider ? ` AND ds.connection_status = $2` : ''}
      ${stale === 'true' ? ` AND ds.connection_status = 'connected' AND ds.connection_method IN ('oauth', 'terra') AND (ds.last_sync_at IS NULL OR ds.last_sync_at < NOW() - INTERVAL '7 days')` : ''}`;

    const countResult = await pool.query(countQuery, params);

    // Add sorting and pagination
    query += ` ORDER BY ds.${sortField} ${(sortOrder as string).toUpperCase()} NULLS LAST`;
    params.push(pageLimit, pageOffset);
    query += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: {
        data_sources: result.rows,
        total: parseInt(countResult.rows[0].total),
        limit: pageLimit,
        offset: pageOffset,
      },
    });
  } catch (error) {
    console.error('Admin data sources list error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch data sources' },
    });
  }
});

/**
 * POST /api/v1/admin/data-sources/:id/sync
 * Trigger manual sync for a specific data source
 * Auth: Requires admin role (write operation)
 */
router.post('/data-sources/:id/sync', requireAdmin, requireAdminWrite, async (req: AdminRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Verify data source exists and is syncable
    const sourceResult = await pool.query(
      `SELECT id, user_id, type as provider, connection_status, connection_method
       FROM data_sources WHERE id = $1`,
      [id]
    );

    if (sourceResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'SOURCE_NOT_FOUND', message: 'Data source not found' },
      });
      return;
    }

    const source = sourceResult.rows[0];

    if (!['oauth', 'terra'].includes(source.connection_method)) {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_SOURCE_TYPE', message: 'Only OAuth and Terra sources can be synced' },
      });
      return;
    }

    if (source.connection_status !== 'connected') {
      res.status(400).json({
        success: false,
        error: { code: 'SOURCE_NOT_CONNECTED', message: 'Data source is not connected' },
      });
      return;
    }

    // TODO: Trigger actual sync (will be implemented when we update syncScheduler)

    // Log audit trail
    await logAdminAction(req, 'trigger_sync', 'data_source', id, {
      provider: source.provider,
      user_id: source.user_id,
    });

    res.json({
      success: true,
      data: {
        message: 'Sync initiated successfully',
        data_source_id: id,
        provider: source.provider,
      },
    });
  } catch (error) {
    console.error('Admin data source sync error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to trigger sync' },
    });
  }
});

/**
 * POST /api/v1/admin/data-sources/:id/disable
 * Disable a data source
 * Auth: Requires admin role (write operation)
 */
router.post('/data-sources/:id/disable', requireAdmin, requireAdminWrite, async (req: AdminRequest, res: Response) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `UPDATE data_sources
       SET connection_status = 'disconnected'
       WHERE id = $1
       RETURNING id, type as provider, user_id`,
      [id]
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'SOURCE_NOT_FOUND', message: 'Data source not found' },
      });
      return;
    }

    // Log audit trail
    await logAdminAction(req, 'disable_source', 'data_source', id, {
      provider: result.rows[0].provider,
      user_id: result.rows[0].user_id,
    });

    res.json({
      success: true,
      data: {
        message: 'Data source disabled successfully',
        data_source_id: id,
      },
    });
  } catch (error) {
    console.error('Admin disable source error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to disable data source' },
    });
  }
});

/**
 * POST /api/v1/admin/data-sources/:id/verify
 * Verify and double-check the connection status of a data source
 * Checks if OAuth tokens are still valid by attempting a token refresh
 * Auth: Requires admin role (write operation)
 */
router.post('/data-sources/:id/verify', requireAdmin, requireAdminWrite, async (req: AdminRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Fetch data source details
    const sourceResult = await pool.query(
      `SELECT id, user_id, type, connection_status, connection_method,
              oauth_token_expires_at, last_sync_at
       FROM data_sources WHERE id = $1`,
      [id]
    );

    if (sourceResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'SOURCE_NOT_FOUND', message: 'Data source not found' },
      });
      return;
    }

    const source = sourceResult.rows[0];

    // Only OAuth sources can be verified (Terra connections don't need token refresh)
    if (source.connection_method !== 'oauth') {
      res.status(400).json({
        success: false,
        error: { code: 'INVALID_SOURCE_TYPE', message: 'Only OAuth sources can be verified (Terra uses webhooks)' },
      });
      return;
    }

    let verificationResult: {
      status: 'valid' | 'expired' | 'error';
      message: string;
      token_expires_at?: string;
      previous_status: string;
      new_status: string;
    };

    try {
      // Import token service dynamically to avoid circular deps
      const { ensureFreshToken, isTokenExpired } = await import('../services/tokenRefreshService');

      // Check if token is currently expired
      const tokenExpired = isTokenExpired(source.oauth_token_expires_at, 0);

      if (tokenExpired) {
        // Try to refresh the token
        try {
          const refreshedSource = await ensureFreshToken(source.user_id, source.type);

          // Token refresh succeeded - update status to connected
          await pool.query(
            `UPDATE data_sources
             SET connection_status = 'connected',
                 status_verified_at = NOW(),
                 updated_at = NOW()
             WHERE id = $1`,
            [id]
          );

          verificationResult = {
            status: 'valid',
            message: 'Token was expired but successfully refreshed',
            token_expires_at: refreshedSource.oauthTokenExpiresAt?.toISOString(),
            previous_status: source.connection_status,
            new_status: 'connected',
          };
        } catch (refreshError: any) {
          // Token refresh failed - mark as error
          await pool.query(
            `UPDATE data_sources
             SET connection_status = 'error',
                 status_verified_at = NOW(),
                 updated_at = NOW()
             WHERE id = $1`,
            [id]
          );

          verificationResult = {
            status: 'error',
            message: `Token refresh failed: ${refreshError.message}`,
            previous_status: source.connection_status,
            new_status: 'error',
          };
        }
      } else {
        // Token is not expired - verify it's still valid by attempting refresh
        try {
          const refreshedSource = await ensureFreshToken(source.user_id, source.type);

          // Update status to connected and record verification time
          await pool.query(
            `UPDATE data_sources
             SET connection_status = 'connected',
                 status_verified_at = NOW(),
                 updated_at = NOW()
             WHERE id = $1`,
            [id]
          );

          verificationResult = {
            status: 'valid',
            message: 'Connection verified successfully',
            token_expires_at: refreshedSource.oauthTokenExpiresAt?.toISOString(),
            previous_status: source.connection_status,
            new_status: 'connected',
          };
        } catch (verifyError: any) {
          // Verification failed
          await pool.query(
            `UPDATE data_sources
             SET connection_status = 'error',
                 status_verified_at = NOW(),
                 updated_at = NOW()
             WHERE id = $1`,
            [id]
          );

          verificationResult = {
            status: 'error',
            message: `Verification failed: ${verifyError.message}`,
            previous_status: source.connection_status,
            new_status: 'error',
          };
        }
      }
    } catch (error: any) {
      verificationResult = {
        status: 'error',
        message: `Verification error: ${error.message}`,
        previous_status: source.connection_status,
        new_status: source.connection_status,
      };
    }

    // Log audit trail
    await logAdminAction(req, 'verify_source', 'data_source', id, {
      provider: source.type,
      user_id: source.user_id,
      verification_result: verificationResult.status,
    });

    res.json({
      success: true,
      data: {
        data_source_id: id,
        provider: source.type,
        verification: verificationResult,
        verified_at: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('Admin verify source error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to verify data source' },
    });
  }
});

/**
 * ============================================================
 * SYNC RUNS ENDPOINTS
 * ============================================================
 */

/**
 * GET /api/v1/admin/sync-runs
 * Get paginated sync runs list with filters
 * Auth: Requires admin or viewer role
 */
router.get('/sync-runs', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const {
      status,
      provider,
      trigger_type,
      user_id,
      limit = '50',
      offset = '0',
    } = req.query;

    const pageLimit = Math.min(parseInt(limit as string) || 50, 100);
    const pageOffset = parseInt(offset as string) || 0;

    let query = `
      SELECT
        sr.id,
        sr.user_id,
        u.email as user_email,
        sr.provider,
        sr.trigger_type,
        sr.started_at,
        sr.completed_at,
        sr.duration_ms,
        sr.status,
        sr.records_succeeded,
        sr.error_message
      FROM sync_runs sr
      JOIN users u ON sr.user_id = u.id
      WHERE 1=1
    `;

    const params: any[] = [];

    if (status) {
      params.push(status);
      query += ` AND sr.status = $${params.length}`;
    }

    if (provider) {
      params.push(provider);
      query += ` AND sr.provider = $${params.length}`;
    }

    if (trigger_type) {
      params.push(trigger_type);
      query += ` AND sr.trigger_type = $${params.length}`;
    }

    if (user_id) {
      params.push(user_id);
      query += ` AND sr.user_id = $${params.length}`;
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM sync_runs sr WHERE 1=1
      ${status ? ` AND sr.status = $1` : ''}
      ${provider && !status ? ` AND sr.provider = $1` : provider ? ` AND sr.provider = $2` : ''}`;

    const countParams = [];
    if (status) countParams.push(status);
    if (provider) countParams.push(provider);
    const countResult = await pool.query(countQuery, countParams);

    // Add sorting and pagination
    query += ` ORDER BY sr.started_at DESC`;
    params.push(pageLimit, pageOffset);
    query += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: {
        sync_runs: result.rows,
        total: parseInt(countResult.rows[0].total),
        limit: pageLimit,
        offset: pageOffset,
      },
    });
  } catch (error) {
    console.error('Admin sync runs list error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch sync runs' },
    });
  }
});

/**
 * GET /api/v1/admin/sync-runs/:id
 * Get detailed sync run information with items
 * Auth: Requires admin or viewer role
 */
router.get('/sync-runs/:id', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const { id } = req.params;

    // Fetch sync run
    const runResult = await pool.query(
      `SELECT
        sr.id,
        sr.user_id,
        u.email as user_email,
        sr.provider,
        sr.trigger_type,
        sr.triggered_by_admin_id,
        ua.email as triggered_by_admin_email,
        sr.started_at,
        sr.completed_at,
        sr.duration_ms,
        sr.status,
        sr.records_attempted,
        sr.records_succeeded,
        sr.records_failed,
        sr.error_code,
        sr.error_message
       FROM sync_runs sr
       JOIN users u ON sr.user_id = u.id
       LEFT JOIN users ua ON sr.triggered_by_admin_id = ua.id
       WHERE sr.id = $1`,
      [id]
    );

    if (runResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'SYNC_RUN_NOT_FOUND', message: 'Sync run not found' },
      });
      return;
    }

    // Fetch sync run items
    const itemsResult = await pool.query(
      `SELECT
        id,
        data_type,
        started_at,
        completed_at,
        duration_ms,
        status,
        records_fetched,
        records_inserted,
        records_updated,
        records_skipped,
        error_message
       FROM sync_run_items
       WHERE sync_run_id = $1
       ORDER BY started_at ASC`,
      [id]
    );

    res.json({
      success: true,
      data: {
        sync_run: runResult.rows[0],
        items: itemsResult.rows,
      },
    });
  } catch (error) {
    console.error('Admin sync run detail error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch sync run details' },
    });
  }
});

/**
 * ============================================================
 * ERROR ENDPOINTS
 * ============================================================
 */

/**
 * GET /api/v1/admin/errors
 * Get error groups with filters
 * Auth: Requires admin or viewer role
 */
router.get('/errors', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const {
      provider,
      status = 'active',
      sort = 'last_occurrence',
      limit = '50',
      offset = '0',
    } = req.query;

    const pageLimit = Math.min(parseInt(limit as string) || 50, 100);
    const pageOffset = parseInt(offset as string) || 0;

    let query = `
      SELECT
        id,
        error_code,
        provider,
        first_occurrence,
        last_occurrence,
        occurrence_count,
        affected_users_count,
        affected_data_sources_count,
        status,
        sample_error_message
      FROM error_groups
      WHERE 1=1
    `;

    const params: any[] = [];

    if (provider) {
      params.push(provider);
      query += ` AND provider = $${params.length}`;
    }

    if (status) {
      params.push(status);
      query += ` AND status = $${params.length}`;
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) as total FROM error_groups WHERE 1=1
      ${provider ? ` AND provider = $1` : ''}
      ${status && !provider ? ` AND status = $1` : status && provider ? ` AND status = $2` : ''}`;

    const countParams = [];
    if (provider) countParams.push(provider);
    if (status) countParams.push(status);
    const countResult = await pool.query(countQuery, countParams);

    // Add sorting and pagination
    query += ` ORDER BY ${sort} DESC`;
    params.push(pageLimit, pageOffset);
    query += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: {
        error_groups: result.rows,
        total: parseInt(countResult.rows[0].total),
        limit: pageLimit,
        offset: pageOffset,
      },
    });
  } catch (error) {
    console.error('Admin errors list error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch errors' },
    });
  }
});

/**
 * POST /api/v1/admin/errors/:groupId/acknowledge
 * Acknowledge an error group
 * Auth: Requires admin role (write operation)
 */
router.post('/errors/:groupId/acknowledge', requireAdmin, requireAdminWrite, async (req: AdminRequest, res: Response) => {
  try {
    const { groupId } = req.params;

    const result = await pool.query(
      `UPDATE error_groups
       SET status = 'acknowledged',
           acknowledged_by_admin_id = $1,
           acknowledged_at = NOW()
       WHERE id = $2
       RETURNING id, error_code, provider`,
      [req.user!.userId, groupId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'ERROR_GROUP_NOT_FOUND', message: 'Error group not found' },
      });
      return;
    }

    // Log audit trail
    await logAdminAction(req, 'ack_error', 'error_group', groupId, {
      error_code: result.rows[0].error_code,
      provider: result.rows[0].provider,
    });

    res.json({
      success: true,
      data: {
        message: 'Error group acknowledged',
        error_group_id: groupId,
      },
    });
  } catch (error) {
    console.error('Admin ack error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to acknowledge error' },
    });
  }
});

/**
 * ============================================================
 * DATABASE STATISTICS ENDPOINTS
 * ============================================================
 */

/**
 * GET /api/v1/admin/stats/database
 * Get database storage statistics and record counts
 * Auth: Requires admin or viewer role
 */
router.get('/stats/database', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    // Get record counts for all health data tables
    const recordCountsResult = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM heart_rate) as heart_rate_count,
        (SELECT COUNT(*) FROM sleep_sessions) as sleep_count,
        (SELECT COUNT(*) FROM steps) as steps_count,
        (SELECT COUNT(*) FROM hrv) as hrv_count,
        (SELECT COUNT(*) FROM workouts) as workouts_count,
        (SELECT COUNT(*) FROM users) as users_count,
        (SELECT COUNT(*) FROM data_sources) as data_sources_count,
        (SELECT COUNT(*) FROM sync_runs) as sync_runs_count
    `);

    // Get database size (PostgreSQL specific)
    const dbSizeResult = await pool.query(`
      SELECT
        pg_size_pretty(pg_database_size(current_database())) as total_size,
        pg_database_size(current_database()) as total_size_bytes
    `);

    // Get table sizes
    const tableSizesResult = await pool.query(`
      SELECT
        schemaname,
        tablename,
        pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) as size,
        pg_total_relation_size(schemaname||'.'||tablename) as size_bytes
      FROM pg_tables
      WHERE schemaname = 'public'
      ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC
      LIMIT 20
    `);

    // Get data age statistics
    const dataAgeResult = await pool.query(`
      SELECT
        MIN(created_at) as oldest_user,
        MAX(created_at) as newest_user,
        (SELECT MIN(timestamp) FROM heart_rate) as oldest_heart_rate,
        (SELECT MAX(timestamp) FROM heart_rate) as newest_heart_rate,
        (SELECT MIN(start_time) FROM sleep_sessions) as oldest_sleep,
        (SELECT MAX(end_time) FROM sleep_sessions) as newest_sleep
      FROM users
    `);

    res.json({
      success: true,
      data: {
        record_counts: recordCountsResult.rows[0],
        database_size: dbSizeResult.rows[0],
        table_sizes: tableSizesResult.rows,
        data_age: dataAgeResult.rows[0],
      },
    });
  } catch (error) {
    console.error('Admin database stats error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch database statistics' },
    });
  }
});

/**
 * ============================================================
 * DATA EXPORT ENDPOINTS
 * ============================================================
 */

/**
 * GET /api/v1/admin/export/user/:userId
 * Export all health data for a specific user
 * Auth: Requires admin role
 * Query params:
 *   - format: 'json' or 'csv' (default: json)
 *   - data_types: comma-separated list (e.g., 'heart_rate,sleep,steps')
 */
router.get('/export/user/:userId', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const { userId } = req.params;
    const { format = 'json', data_types = 'all' } = req.query;

    // Verify user exists
    const userResult = await pool.query('SELECT email FROM users WHERE id = $1', [userId]);
    if (userResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' },
      });
      return;
    }

    const userEmail = userResult.rows[0].email;
    const requestedTypes = data_types === 'all'
      ? ['heart_rate', 'sleep', 'steps', 'hrv', 'workouts']
      : (data_types as string).split(',');

    const exportData: any = {
      user_id: userId,
      user_email: userEmail,
      exported_at: new Date().toISOString(),
      data: {},
    };

    // Fetch each requested data type
    for (const dataType of requestedTypes) {
      switch (dataType.trim()) {
        case 'heart_rate':
          const hrResult = await pool.query(
            'SELECT * FROM heart_rate WHERE user_id = $1 ORDER BY timestamp',
            [userId]
          );
          exportData.data.heart_rate = hrResult.rows;
          break;

        case 'sleep':
          const sleepResult = await pool.query(
            'SELECT * FROM sleep_sessions WHERE user_id = $1 ORDER BY start_time',
            [userId]
          );
          exportData.data.sleep_sessions = sleepResult.rows;
          break;

        case 'steps':
          const stepsResult = await pool.query(
            'SELECT * FROM steps WHERE user_id = $1 ORDER BY date',
            [userId]
          );
          exportData.data.steps = stepsResult.rows;
          break;

        case 'hrv':
          const hrvResult = await pool.query(
            'SELECT * FROM hrv WHERE user_id = $1 ORDER BY timestamp',
            [userId]
          );
          exportData.data.hrv = hrvResult.rows;
          break;

        case 'workouts':
          const workoutsResult = await pool.query(
            'SELECT * FROM workouts WHERE user_id = $1 ORDER BY start_time',
            [userId]
          );
          exportData.data.workouts = workoutsResult.rows;
          break;
      }
    }

    // Log admin action
    await logAdminAction(req, 'export_data', 'user', userId, {
      format,
      data_types: requestedTypes,
      record_count: Object.values(exportData.data).reduce((sum: number, arr: any) => sum + (arr?.length || 0), 0),
    });

    if (format === 'csv') {
      // For CSV, we'll export each data type as a separate section
      let csv = `User: ${userEmail} (${userId})\nExported: ${exportData.exported_at}\n\n`;

      for (const [dataType, records] of Object.entries(exportData.data) as [string, any[]][]) {
        if (records && records.length > 0) {
          csv += `\n=== ${dataType.toUpperCase()} (${records.length} records) ===\n`;
          const headers = Object.keys(records[0]);
          csv += headers.join(',') + '\n';
          records.forEach(record => {
            csv += headers.map(h => JSON.stringify(record[h] || '')).join(',') + '\n';
          });
        }
      }

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="user_${userId}_export.csv"`);
      res.send(csv);
    } else {
      // JSON format
      res.setHeader('Content-Type', 'application/json');
      res.setHeader('Content-Disposition', `attachment; filename="user_${userId}_export.json"`);
      res.json(exportData);
    }
  } catch (error) {
    console.error('Admin export user data error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to export user data' },
    });
  }
});

/**
 * ============================================================
 * USER MANAGEMENT ENDPOINTS
 * ============================================================
 */

/**
 * DELETE /api/v1/admin/users/:userId
 * Delete a user and all associated data
 * Auth: Requires admin role (write operation)
 */
router.delete('/users/:userId', requireAdmin, requireAdminWrite, async (req: AdminRequest, res: Response) => {
  try {
    const { userId } = req.params;

    // Prevent admin from deleting themselves
    if (userId === req.user!.userId) {
      res.status(400).json({
        success: false,
        error: { code: 'CANNOT_DELETE_SELF', message: 'Cannot delete your own account' },
      });
      return;
    }

    // Get user info before deletion
    const userResult = await pool.query('SELECT email, role FROM users WHERE id = $1', [userId]);
    if (userResult.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' },
      });
      return;
    }

    const userEmail = userResult.rows[0].email;
    const userRole = userResult.rows[0].role;

    // Prevent deletion of last admin
    if (userRole === 'admin') {
      const adminCountResult = await pool.query('SELECT COUNT(*) as count FROM users WHERE role = $1', ['admin']);
      if (parseInt(adminCountResult.rows[0].count) <= 1) {
        res.status(400).json({
          success: false,
          error: { code: 'CANNOT_DELETE_LAST_ADMIN', message: 'Cannot delete the last admin user' },
        });
        return;
      }
    }

    // Delete user and all associated data (cascades via foreign key constraints)
    await pool.query('DELETE FROM users WHERE id = $1', [userId]);

    // Log admin action
    await logAdminAction(req, 'delete_user', 'user', userId, {
      email: userEmail,
      role: userRole,
    });

    res.json({
      success: true,
      data: {
        message: 'User deleted successfully',
        user_id: userId,
        email: userEmail,
      },
    });
  } catch (error) {
    console.error('Admin delete user error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to delete user' },
    });
  }
});

/**
 * ============================================================
 * SETTINGS ENDPOINTS
 * ============================================================
 */

/**
 * GET /api/v1/admin/settings/sync
 * Get sync configuration settings
 * Auth: Requires admin or viewer role
 */
router.get('/settings/sync', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const settings = await getSettings('sync');

    // Transform to a more user-friendly format
    const syncConfig: any = {};
    for (const setting of settings) {
      const key = setting.key.replace('sync.', '');
      syncConfig[key] = setting.value;
    }

    res.json({
      success: true,
      data: syncConfig,
    });
  } catch (error) {
    console.error('Admin get sync settings error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch sync settings' },
    });
  }
});

/**
 * PUT /api/v1/admin/settings/sync
 * Update sync configuration settings
 * Auth: Requires admin role (write access)
 */
router.put('/settings/sync', requireAdmin, requireAdminWrite, async (req: AdminRequest, res: Response) => {
  try {
    const { interval_hours } = req.body;

    if (!interval_hours || !Number.isInteger(interval_hours) || interval_hours < 1 || interval_hours > 24) {
      res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_INPUT',
          message: 'interval_hours must be an integer between 1 and 24'
        },
      });
      return;
    }

    // Generate cron expression based on interval
    // For simplicity: "0 */{interval} * * *" means "at minute 0 of every {interval}th hour"
    const cronExpression = `0 */${interval_hours} * * *`;

    // Update settings in database
    await updateSetting(
      'sync.frequency',
      { interval_hours, cron: cronExpression },
      req.user!.userId,
      req.user!.email
    );

    // Update the actual cron scheduler
    await updateSyncSchedule(cronExpression);

    // Log admin action
    await logAdminAction(req, 'update_sync_settings', 'system_setting', undefined, {
      interval_hours,
      cron: cronExpression,
    });

    res.json({
      success: true,
      data: {
        message: 'Sync settings updated successfully',
        interval_hours,
        cron: cronExpression,
      },
    });
  } catch (error) {
    console.error('Admin update sync settings error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to update sync settings' },
    });
  }
});

/**
 * GET /api/v1/admin/settings
 * Get all system settings
 * Auth: Requires admin or viewer role
 */
router.get('/settings', requireAdmin, async (req: AdminRequest, res: Response) => {
  try {
    const settings = await getSettings();

    res.json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error('Admin get settings error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch settings' },
    });
  }
});

export default router;
