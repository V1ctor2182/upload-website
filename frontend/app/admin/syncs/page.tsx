'use client';

import { useEffect, useState, useCallback } from 'react';
import { getSyncRuns } from '@/lib/adminApi';
import type { SyncRun, SyncRunFilters, SyncStatus, TriggerType } from '@/types/admin';
import {
  LoadingState,
  ErrorState,
  EmptyState,
  StatusBadge,
} from '@/components/admin';

export default function AdminSyncRunsPage() {
  const [syncRuns, setSyncRuns] = useState<SyncRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);

  // Filters
  const [statusFilter, setStatusFilter] = useState('');
  const [providerFilter, setProviderFilter] = useState('');
  const [triggerTypeFilter, setTriggerTypeFilter] = useState('');

  const fetchSyncRuns = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const filters: SyncRunFilters = {};
      if (statusFilter) filters.status = statusFilter as SyncStatus;
      if (providerFilter) filters.provider = providerFilter;
      if (triggerTypeFilter) filters.trigger_type = triggerTypeFilter as TriggerType;

      const response = await getSyncRuns(filters);

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch sync runs');
      }

      setSyncRuns(response.data.sync_runs);
      setTotal(response.data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load sync runs');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, providerFilter, triggerTypeFilter]);

  useEffect(() => {
    fetchSyncRuns();
  }, [fetchSyncRuns]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Sync Runs</h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor data synchronization operations
          </p>
        </div>
        <div className="text-sm text-gray-500">{total} total runs</div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Statuses</option>
            <option value="running">Running</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
            <option value="partial_success">Partial Success</option>
          </select>
          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Providers</option>
            <option value="fitbit">Fitbit</option>
            <option value="oura">Oura</option>
            <option value="whoop">Whoop</option>
            <option value="garmin">Garmin</option>
          </select>
          <select
            value={triggerTypeFilter}
            onChange={(e) => setTriggerTypeFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Trigger Types</option>
            <option value="scheduled">Scheduled</option>
            <option value="manual">Manual</option>
            <option value="oauth_callback">OAuth Callback</option>
          </select>
        </div>
      </div>

      {/* Sync Runs Table */}
      {loading ? (
        <LoadingState message="Loading sync runs..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchSyncRuns} />
      ) : syncRuns.length === 0 ? (
        <EmptyState message="No sync runs found" icon="🔄" />
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Provider
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Trigger
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Started
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Duration
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Records
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {syncRuns.map((run) => (
                <tr key={run.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm font-medium text-gray-900 capitalize">
                    {run.provider}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    {run.user_email || run.user_id}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 capitalize">
                    {run.trigger_type.replace('_', ' ')}
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={run.status} />
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(run.started_at).toLocaleString()}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 text-right">
                    {run.duration_ms
                      ? `${(run.duration_ms / 1000).toFixed(1)}s`
                      : '-'}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600 text-right">
                    {run.records_succeeded > 0 ? run.records_succeeded : '-'}
                    {run.records_failed > 0 && (
                      <div className="text-xs text-red-600">
                        ({run.records_failed} failed)
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
