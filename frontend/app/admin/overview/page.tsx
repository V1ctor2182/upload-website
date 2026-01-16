'use client';

import { useEffect, useState } from 'react';
import { getOverview, getDatabaseStats } from '@/lib/adminApi';
import type { OverviewData } from '@/types/admin';
import {
  StatCard,
  LoadingState,
  ErrorState,
  EmptyState,
} from '@/components/admin';

interface TableSize {
  tablename: string;
  size: string;
  size_bytes: number;
}

interface RecordCounts {
  heart_rate_count?: number;
  sleep_count?: number;
  steps_count?: number;
  hrv_count?: number;
  workouts_count?: number;
}

interface DbStats {
  record_counts?: RecordCounts;
  database_size?: {
    total_size: string;
    total_size_bytes: number;
  };
  table_sizes?: TableSize[];
  data_age?: Record<string, unknown>;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [dbStats, setDbStats] = useState<DbStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(false);

  useEffect(() => {
    fetchOverview();

    // Auto-refresh every 30 seconds if enabled
    if (autoRefresh) {
      const interval = setInterval(() => {
        fetchOverview();
      }, 30000);

      return () => clearInterval(interval);
    }
  }, [autoRefresh]);

  const fetchOverview = async () => {
    try {
      setLoading(true);
      setError('');

      const [overviewResponse, dbStatsResponse] = await Promise.all([
        getOverview(),
        getDatabaseStats(),
      ]);

      if (!overviewResponse.success || !overviewResponse.data) {
        throw new Error(overviewResponse.error?.message || 'Failed to fetch overview');
      }

      setData(overviewResponse.data);

      if (dbStatsResponse.success && dbStatsResponse.data) {
        setDbStats(dbStatsResponse.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load overview');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading overview..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchOverview} />;
  }

  if (!data) {
    return <EmptyState message="No data available" />;
  }

  const stats = data.stats;
  const syncSuccessRate =
    stats.syncs_last_24h > 0
      ? ((stats.successful_syncs_last_24h / stats.syncs_last_24h) * 100).toFixed(1)
      : '0';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Overview</h1>
          <p className="text-sm text-gray-500 mt-1">
            Platform health and performance metrics
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
          <input
            type="checkbox"
            checked={autoRefresh}
            onChange={(e) => setAutoRefresh(e.target.checked)}
            className="rounded text-blue-600"
          />
          Auto-refresh (30s)
        </label>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Users"
          value={stats.total_users}
          subtext={`+${stats.users_last_7_days} this week`}
          icon="👥"
        />
        <StatCard
          label="Connected Sources"
          value={stats.connected_sources}
          subtext={`${stats.error_sources} with errors`}
          icon="🔌"
          danger={stats.error_sources > 0}
        />
        <StatCard
          label="Syncs (24h)"
          value={stats.syncs_last_24h}
          subtext={`${syncSuccessRate}% success rate`}
          icon="🔄"
        />
        <StatCard
          label="Active Errors"
          value={stats.active_error_groups}
          subtext="Error groups"
          icon="⚠️"
          danger={stats.active_error_groups > 0}
        />
      </div>

      {/* Provider Breakdown */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Provider Performance (Last 7 Days)
        </h2>

        {data.provider_breakdown.length === 0 ? (
          <EmptyState message="No sync data available" icon="📊" />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Provider
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total Syncs
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Success Rate
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Avg Duration
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Last Sync
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {data.provider_breakdown.map((provider) => (
                  <tr key={provider.provider} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium text-gray-900 capitalize">
                      {provider.provider}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-600">
                      {provider.total_syncs.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-sm text-right">
                      <span
                        className={`font-medium ${
                          provider.success_rate_pct >= 95
                            ? 'text-green-600'
                            : provider.success_rate_pct >= 85
                            ? 'text-yellow-600'
                            : 'text-red-600'
                        }`}
                      >
                        {provider.success_rate_pct}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-600">
                      {provider.avg_duration_ms
                        ? `${(provider.avg_duration_ms / 1000).toFixed(1)}s`
                        : '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-500">
                      {provider.last_sync_at
                        ? new Date(provider.last_sync_at).toLocaleString()
                        : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Recent Sync Activity */}
      {data.recent_sync_activity && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Recent Sync Activity
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                {data.recent_sync_activity.last_hour.toLocaleString()}
              </div>
              <div className="text-sm text-gray-500">Last Hour</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                {data.recent_sync_activity.last_6_hours.toLocaleString()}
              </div>
              <div className="text-sm text-gray-500">Last 6 Hours</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900">
                {data.recent_sync_activity.last_24_hours.toLocaleString()}
              </div>
              <div className="text-sm text-gray-500">Last 24 Hours</div>
            </div>
          </div>
        </div>
      )}

      {/* Database Statistics */}
      {dbStats && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            Database Statistics
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Total Database Size */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">
                Total Database Size
              </h3>
              <div className="text-3xl font-bold text-gray-900">
                {dbStats.database_size?.total_size || 'N/A'}
              </div>
            </div>

            {/* Record Counts */}
            <div>
              <h3 className="text-sm font-medium text-gray-700 mb-2">
                Health Data Records
              </h3>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Heart Rate:</span>
                  <span className="font-medium text-gray-900">
                    {dbStats.record_counts?.heart_rate_count?.toLocaleString() || '0'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Sleep Sessions:</span>
                  <span className="font-medium text-gray-900">
                    {dbStats.record_counts?.sleep_count?.toLocaleString() || '0'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Steps:</span>
                  <span className="font-medium text-gray-900">
                    {dbStats.record_counts?.steps_count?.toLocaleString() || '0'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">HRV:</span>
                  <span className="font-medium text-gray-900">
                    {dbStats.record_counts?.hrv_count?.toLocaleString() || '0'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Workouts:</span>
                  <span className="font-medium text-gray-900">
                    {dbStats.record_counts?.workouts_count?.toLocaleString() || '0'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Top 10 Largest Tables */}
          {dbStats.table_sizes && dbStats.table_sizes.length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-medium text-gray-700 mb-3">
                Largest Tables
              </h3>
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-2 px-3 font-medium text-gray-700">Table</th>
                      <th className="text-right py-2 px-3 font-medium text-gray-700">Size</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {dbStats.table_sizes.slice(0, 10).map((table) => (
                      <tr key={table.tablename} className="hover:bg-gray-50">
                        <td className="py-2 px-3 text-gray-900">{table.tablename}</td>
                        <td className="py-2 px-3 text-right text-gray-600">{table.size}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
