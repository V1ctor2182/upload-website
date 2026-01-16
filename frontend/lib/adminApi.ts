/**
 * Centralized Admin API Client
 * Handles all API calls to /api/v1/admin endpoints with authentication
 */

import type {
  ApiResponse,
  OverviewData,
  AdminUser,
  UserDetail,
  UserFilters,
  DataSource,
  DataSourceFilters,
  SyncRun,
  SyncRunDetail,
  SyncRunFilters,
  ErrorGroup,
  ErrorGroupFilters,
  AuditLog,
} from '@/types/admin';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

/**
 * Get authentication headers with JWT token
 */
function getAuthHeaders(): Record<string, string> {
  const token = localStorage.getItem('auth_token');

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  return headers;
}

/**
 * Generic fetch wrapper with error handling
 */
async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  try {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers: {
        ...getAuthHeaders(),
        ...options.headers,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      return {
        success: false,
        error: data.error || {
          code: 'API_ERROR',
          message: `Request failed with status ${response.status}`,
        },
      };
    }

    return data;
  } catch (error) {
    console.error('API request failed:', error);
    return {
      success: false,
      error: {
        code: 'NETWORK_ERROR',
        message: error instanceof Error ? error.message : 'Network error occurred',
      },
    };
  }
}

/**
 * Build query string from object
 */
function buildQueryString(params: Record<string, string | number | boolean | undefined | null>): string {
  const filtered = Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);

  return filtered.length > 0 ? `?${filtered.join('&')}` : '';
}

// ============================================================
// Overview API
// ============================================================

export async function getOverview(): Promise<ApiResponse<OverviewData>> {
  return fetchApi<OverviewData>('/api/v1/admin/overview');
}

// ============================================================
// Users API
// ============================================================

export async function getUsers(
  filters: UserFilters = {}
): Promise<ApiResponse<{ users: AdminUser[]; total: number; limit: number; offset: number }>> {
  const queryString = buildQueryString(filters);
  return fetchApi(`/api/v1/admin/users${queryString}`);
}

export async function getUserDetail(userId: string): Promise<ApiResponse<UserDetail>> {
  return fetchApi<UserDetail>(`/api/v1/admin/users/${userId}`);
}

export async function triggerUserSync(
  userId: string,
  provider: string
): Promise<ApiResponse<{ message: string; sync_runs: SyncRun[] }>> {
  return fetchApi(`/api/v1/admin/users/${userId}/sync`, {
    method: 'POST',
    body: JSON.stringify({ provider }),
  });
}

// ============================================================
// Data Sources API
// ============================================================

export async function getDataSources(
  filters: DataSourceFilters = {}
): Promise<ApiResponse<{ data_sources: DataSource[]; total: number; limit: number; offset: number }>> {
  const queryString = buildQueryString(filters);
  return fetchApi(`/api/v1/admin/data-sources${queryString}`);
}

export async function triggerDataSourceSync(
  dataSourceId: string
): Promise<ApiResponse<{ sync_run_id: string; status: string }>> {
  return fetchApi(`/api/v1/admin/data-sources/${dataSourceId}/sync`, {
    method: 'POST',
  });
}

export async function disableDataSource(
  dataSourceId: string
): Promise<ApiResponse<{ message: string }>> {
  return fetchApi(`/api/v1/admin/data-sources/${dataSourceId}/disable`, {
    method: 'POST',
  });
}

export async function verifyDataSource(
  dataSourceId: string
): Promise<ApiResponse<{
  data_source_id: string;
  provider: string;
  verification: {
    status: 'valid' | 'expired' | 'error';
    message: string;
    token_expires_at?: string;
    previous_status: string;
    new_status: string;
  };
  verified_at: string;
}>> {
  return fetchApi(`/api/v1/admin/data-sources/${dataSourceId}/verify`, {
    method: 'POST',
  });
}

// ============================================================
// Sync Runs API
// ============================================================

export async function getSyncRuns(
  filters: SyncRunFilters = {}
): Promise<ApiResponse<{ sync_runs: SyncRun[]; total: number; limit: number; offset: number }>> {
  const queryString = buildQueryString(filters);
  return fetchApi(`/api/v1/admin/sync-runs${queryString}`);
}

export async function getSyncRunDetail(syncRunId: string): Promise<ApiResponse<SyncRunDetail>> {
  return fetchApi<SyncRunDetail>(`/api/v1/admin/sync-runs/${syncRunId}`);
}

// ============================================================
// Error Groups API
// ============================================================

export async function getErrorGroups(
  filters: ErrorGroupFilters = {}
): Promise<ApiResponse<{ error_groups: ErrorGroup[]; total: number; limit: number; offset: number }>> {
  const queryString = buildQueryString(filters);
  return fetchApi(`/api/v1/admin/errors${queryString}`);
}

export async function acknowledgeError(
  errorGroupId: string
): Promise<ApiResponse<{ message: string; error_group_id: string }>> {
  return fetchApi(`/api/v1/admin/errors/${errorGroupId}/acknowledge`, {
    method: 'POST',
  });
}

// ============================================================
// Audit Logs API (Bonus)
// ============================================================

export async function getAuditLogs(filters: {
  admin_user_id?: string;
  action?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<ApiResponse<{ logs: AuditLog[]; total: number; limit: number; offset: number }>> {
  const queryString = buildQueryString(filters);
  return fetchApi(`/api/v1/admin/audit-logs${queryString}`);
}

// ============================================================
// Database Statistics API
// ============================================================

export async function getDatabaseStats(): Promise<ApiResponse<{
  record_counts: Record<string, number>;
  database_size: { total_size: string; total_size_bytes: number };
  table_sizes: Array<{ tablename: string; size: string; size_bytes: number }>;
  data_age: Record<string, string>;
}>> {
  return fetchApi('/api/v1/admin/stats/database');
}

// ============================================================
// Data Export API
// ============================================================

export function getExportUserDataUrl(userId: string, format: 'json' | 'csv' = 'json', dataTypes: string = 'all'): string {
  const token = localStorage.getItem('auth_token');
  return `${API_BASE}/api/v1/admin/export/user/${userId}?format=${format}&data_types=${dataTypes}&token=${token}`;
}

export async function exportUserData(
  userId: string,
  format: 'json' | 'csv' = 'json',
  dataTypes: string = 'all'
): Promise<void> {
  const url = getExportUserDataUrl(userId, format, dataTypes);
  window.open(url, '_blank');
}

// ============================================================
// User Management API
// ============================================================

export async function deleteUser(userId: string): Promise<ApiResponse<{
  message: string;
  user_id: string;
  email: string;
}>> {
  return fetchApi(`/api/v1/admin/users/${userId}`, {
    method: 'DELETE',
  });
}

// ============================================================
// Admin Access Check
// ============================================================

/**
 * Check if the current user has admin access
 * Returns true if user is admin or viewer, false otherwise
 */
export async function checkAdminAccess(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE}/api/v1/admin/overview`, {
      headers: getAuthHeaders(),
    });

    // 200 = has access (admin or viewer)
    // 403 = forbidden (not admin)
    // 401 = unauthorized (not logged in)
    return response.ok;
  } catch (error) {
    console.error('Admin access check failed:', error);
    return false;
  }
}

/**
 * Get sync settings
 */
export async function getSyncSettings(): Promise<ApiResponse<{
  frequency: { interval_hours: number; cron: string };
  enabled: boolean;
  delay_between_sources_ms: number;
}>> {
  return fetchApi('/api/v1/admin/settings/sync');
}

/**
 * Update sync settings
 */
export async function updateSyncSettings(intervalHours: number): Promise<ApiResponse<{
  message: string;
  interval_hours: number;
  cron: string;
}>> {
  return fetchApi('/api/v1/admin/settings/sync', {
    method: 'PUT',
    body: JSON.stringify({ interval_hours: intervalHours }),
  });
}
