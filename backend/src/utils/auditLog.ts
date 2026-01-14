import { Request } from 'express';
import pool from '../config/database';

/**
 * Audit log action types
 */
export type AuditAction =
  | 'trigger_sync'
  | 'disable_source'
  | 'enable_source'
  | 'verify_source'
  | 'ack_error'
  | 'promote_user'
  | 'view_user_details'
  | 'export_data'
  | 'delete_user'
  | 'update_sync_settings'
  | 'system_action';

/**
 * Audit log target types
 */
export type AuditTargetType =
  | 'user'
  | 'data_source'
  | 'sync_run'
  | 'error_group'
  | 'system_setting'
  | 'system';

/**
 * Audit log entry interface
 */
export interface AuditLogEntry {
  adminUserId: string;
  adminEmail: string;
  adminRole: 'admin' | 'viewer';
  action: AuditAction;
  targetType?: AuditTargetType;
  targetId?: string;
  payload?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

/**
 * Create an audit log entry
 *
 * @param entry - Audit log entry data
 * @returns Promise that resolves with the created audit log ID
 *
 * @example
 * ```typescript
 * await createAuditLog({
 *   adminUserId: req.user.userId,
 *   adminEmail: req.user.email,
 *   adminRole: req.user.role,
 *   action: 'trigger_sync',
 *   targetType: 'data_source',
 *   targetId: dataSourceId,
 *   payload: { provider: 'fitbit', manual: true },
 *   ipAddress: req.ip,
 *   userAgent: req.get('user-agent')
 * });
 * ```
 */
export async function createAuditLog(entry: AuditLogEntry): Promise<string> {
  try {
    const result = await pool.query(
      `INSERT INTO admin_audit_logs
       (admin_user_id, admin_email, admin_role, action, target_type, target_id, payload, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`,
      [
        entry.adminUserId,
        entry.adminEmail,
        entry.adminRole,
        entry.action,
        entry.targetType || null,
        entry.targetId || null,
        entry.payload ? JSON.stringify(entry.payload) : null,
        entry.ipAddress || null,
        entry.userAgent || null,
      ]
    );

    return result.rows[0].id;
  } catch (error) {
    console.error('Failed to create audit log:', error);
    throw error;
  }
}

/**
 * Helper function to extract IP address from Express request
 * Handles both direct connections and proxied requests
 *
 * @param req - Express request object
 * @returns IP address string
 */
export function getIpAddress(req: Request): string {
  // Check for X-Forwarded-For header (from proxy/load balancer)
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) {
    const ips = Array.isArray(forwarded) ? forwarded[0] : forwarded;
    return ips.split(',')[0].trim();
  }

  // Check for X-Real-IP header
  const realIp = req.headers['x-real-ip'];
  if (realIp) {
    return Array.isArray(realIp) ? realIp[0] : realIp;
  }

  // Fall back to direct connection IP
  return req.ip || req.socket.remoteAddress || 'unknown';
}

/**
 * Simplified audit log function for use in route handlers
 * Automatically extracts IP and user agent from request
 *
 * @param req - Express request with user info attached (from requireAdmin middleware)
 * @param action - Action being performed
 * @param targetType - Type of target entity (optional)
 * @param targetId - ID of target entity (optional)
 * @param payload - Additional context data (optional)
 *
 * @example
 * ```typescript
 * import { logAdminAction } from '../utils/auditLog';
 *
 * // In a route handler after requireAdmin middleware
 * await logAdminAction(req, 'trigger_sync', 'user', userId, {
 *   provider: 'fitbit',
 *   manual: true
 * });
 * ```
 */
export async function logAdminAction(
  req: Request & { user?: { userId: string; email: string; role: 'admin' | 'viewer' } },
  action: AuditAction,
  targetType?: AuditTargetType,
  targetId?: string,
  payload?: Record<string, any>
): Promise<string | null> {
  // Only log if user info is present (from requireAdmin middleware)
  if (!req.user) {
    console.warn('Attempted to log admin action without user context');
    return null;
  }

  try {
    return await createAuditLog({
      adminUserId: req.user.userId,
      adminEmail: req.user.email,
      adminRole: req.user.role,
      action,
      targetType,
      targetId,
      payload,
      ipAddress: getIpAddress(req),
      userAgent: req.get('user-agent'),
    });
  } catch (error) {
    // Log error but don't throw - audit logging failures shouldn't break the main operation
    console.error('Failed to log admin action:', error);
    return null;
  }
}

/**
 * Query audit logs with filters
 *
 * @param filters - Optional filters for querying audit logs
 * @returns Array of audit log entries
 */
export interface AuditLogFilters {
  adminUserId?: string;
  action?: AuditAction;
  targetType?: AuditTargetType;
  targetId?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export async function getAuditLogs(filters: AuditLogFilters = {}): Promise<any[]> {
  let query = `
    SELECT
      id,
      admin_user_id,
      admin_email,
      admin_role,
      action,
      target_type,
      target_id,
      payload,
      ip_address,
      user_agent,
      created_at
    FROM admin_audit_logs
    WHERE 1=1
  `;

  const params: any[] = [];
  let paramCount = 0;

  if (filters.adminUserId) {
    paramCount++;
    query += ` AND admin_user_id = $${paramCount}`;
    params.push(filters.adminUserId);
  }

  if (filters.action) {
    paramCount++;
    query += ` AND action = $${paramCount}`;
    params.push(filters.action);
  }

  if (filters.targetType) {
    paramCount++;
    query += ` AND target_type = $${paramCount}`;
    params.push(filters.targetType);
  }

  if (filters.targetId) {
    paramCount++;
    query += ` AND target_id = $${paramCount}`;
    params.push(filters.targetId);
  }

  if (filters.startDate) {
    paramCount++;
    query += ` AND created_at >= $${paramCount}`;
    params.push(filters.startDate);
  }

  if (filters.endDate) {
    paramCount++;
    query += ` AND created_at <= $${paramCount}`;
    params.push(filters.endDate);
  }

  query += ` ORDER BY created_at DESC`;

  if (filters.limit) {
    paramCount++;
    query += ` LIMIT $${paramCount}`;
    params.push(filters.limit);
  }

  if (filters.offset) {
    paramCount++;
    query += ` OFFSET $${paramCount}`;
    params.push(filters.offset);
  }

  const result = await pool.query(query, params);
  return result.rows;
}
