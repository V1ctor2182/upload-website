/**
 * TypeScript interfaces for Admin Dashboard
 */

// ============================================================
// Overview / Dashboard Types
// ============================================================

export interface OverviewStats {
  total_users: number;
  users_last_7_days: number;
  users_last_30_days: number;
  connected_sources: number;
  error_sources: number;
  disconnected_sources: number;
  syncs_last_24h: number;
  successful_syncs_last_24h: number;
  failed_syncs_last_24h: number;
  active_error_groups: number;
}

export interface ProviderStats {
  provider: string;
  total_syncs: number;
  successful_syncs: number;
  failed_syncs: number;
  partial_syncs: number;
  success_rate_pct: number;
  avg_duration_ms: number;
  last_sync_at: string;
}

export interface RecentSyncActivity {
  last_hour: number;
  last_6_hours: number;
  last_24_hours: number;
}

export interface OverviewData {
  stats: OverviewStats;
  provider_breakdown: ProviderStats[];
  recent_sync_activity: RecentSyncActivity;
}

// ============================================================
// User Types
// ============================================================

export type UserStatus = 'active' | 'inactive' | 'error';

export interface AdminUser {
  id: string;
  email: string;
  name: string | null;
  role: 'admin' | 'viewer' | null;
  email_verified: boolean;
  created_at: string;
  connected_sources_count: number;
  error_sources_count: number;
  last_sync_at: string | null;
  providers: string[];
}

export interface UserDetail {
  user: {
    id: string;
    email: string;
    name: string | null;
    role: 'admin' | 'viewer' | null;
    email_verified: boolean;
    created_at: string;
  };
  data_sources: DataSource[];
  recent_syncs: SyncRun[];
  recent_errors: SyncRun[];
  stats: {
    total_syncs: number;
    successful_syncs: number;
    failed_syncs: number;
    total_data_points: number;
  };
}

// ============================================================
// Data Source Types
// ============================================================

export type ConnectionStatus = 'connected' | 'error' | 'disconnected';

export interface DataSource {
  id: string;
  user_id: string;
  user_email?: string;
  type: string;
  device_name: string;
  connection_status: 'connected' | 'error' | 'disconnected';
  connection_method: 'oauth' | 'manual';
  last_sync_at: string | null;
  status_verified_at: string | null;
  created_at: string;
  days_since_sync?: number;
  hours_since_verification?: number;
}

// ============================================================
// Sync Run Types
// ============================================================

export type SyncStatus = 'running' | 'success' | 'partial_success' | 'failed';
export type TriggerType = 'scheduled' | 'manual' | 'oauth_callback';

export interface SyncRun {
  id: string;
  data_source_id: string;
  user_id: string;
  user_email?: string;
  provider: string;
  trigger_type: TriggerType;
  triggered_by_admin_id?: string;
  triggered_by_admin_email?: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  status: SyncStatus;
  records_attempted: number;
  records_succeeded: number;
  records_failed: number;
  error_code: string | null;
  error_message: string | null;
  error_details?: Record<string, unknown>;
  created_at: string;
}

export interface SyncRunItem {
  id: string;
  sync_run_id: string;
  data_type: string;
  started_at: string;
  completed_at: string | null;
  duration_ms: number | null;
  status: 'running' | 'success' | 'failed' | 'skipped';
  records_fetched: number;
  records_inserted: number;
  records_updated: number;
  records_skipped: number;
  error_message: string | null;
  error_details?: Record<string, unknown>;
  created_at: string;
}

export interface SyncRunDetail {
  sync_run: SyncRun;
  items: SyncRunItem[];
}

// ============================================================
// Error Types
// ============================================================

export type ErrorStatus = 'active' | 'acknowledged' | 'resolved';

export interface ErrorGroup {
  id: string;
  error_code: string;
  provider: string | null;
  first_occurrence: string;
  last_occurrence: string;
  occurrence_count: number;
  affected_users_count: number;
  affected_data_sources_count: number;
  status: ErrorStatus;
  acknowledged_by_admin_id: string | null;
  acknowledged_at: string | null;
  sample_error_message: string | null;
  sample_error_details?: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// ============================================================
// Audit Log Types
// ============================================================

export type AuditAction =
  | 'trigger_sync'
  | 'disable_source'
  | 'enable_source'
  | 'ack_error'
  | 'promote_user'
  | 'view_user_details'
  | 'export_data'
  | 'system_action';

export type AuditTargetType =
  | 'user'
  | 'data_source'
  | 'sync_run'
  | 'error_group'
  | 'system';

export interface AuditLog {
  id: string;
  admin_user_id: string;
  admin_email: string;
  admin_role: 'admin' | 'viewer';
  action: AuditAction;
  target_type: AuditTargetType | null;
  target_id: string | null;
  payload: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

// ============================================================
// API Response Types
// ============================================================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

// ============================================================
// Filter/Query Types
// ============================================================

export interface UserFilters {
  search?: string;
  provider?: string;
  status?: 'connected' | 'error' | 'disconnected';
  sort?: 'created_at' | 'last_sync_at' | 'email';
  order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface DataSourceFilters {
  provider?: string;
  status?: 'connected' | 'error' | 'disconnected';
  stale?: boolean;
  sort?: 'last_sync_at' | 'created_at';
  order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface SyncRunFilters {
  status?: SyncStatus;
  provider?: string;
  trigger_type?: TriggerType;
  user_id?: string;
  limit?: number;
  offset?: number;
}

export interface ErrorGroupFilters {
  provider?: string;
  status?: ErrorStatus;
  sort?: 'last_occurrence' | 'occurrence_count';
  order?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}
