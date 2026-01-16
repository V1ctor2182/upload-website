'use client';

import { useEffect, useState, useCallback } from 'react';
import { getDataSources, verifyDataSource } from '@/lib/adminApi';
import type { DataSource, DataSourceFilters, ConnectionStatus } from '@/types/admin';
import {
  LoadingState,
  ErrorState,
  EmptyState,
  StatusBadge,
} from '@/components/admin';

export default function AdminDataSourcesPage() {
  const [sources, setSources] = useState<DataSource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);

  // Filters
  const [providerFilter, setProviderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [staleFilter, setStaleFilter] = useState(false);

  const fetchDataSources = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const filters: DataSourceFilters = {};
      if (providerFilter) filters.provider = providerFilter;
      if (statusFilter) filters.status = statusFilter as ConnectionStatus;
      if (staleFilter) filters.stale = true;

      const response = await getDataSources(filters);

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch data sources');
      }

      setSources(response.data.data_sources);
      setTotal(response.data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load data sources');
    } finally {
      setLoading(false);
    }
  }, [providerFilter, statusFilter, staleFilter]);

  useEffect(() => {
    fetchDataSources();
  }, [fetchDataSources]);

  const handleVerify = async (sourceId: string) => {
    try {
      setVerifyingId(sourceId);
      const response = await verifyDataSource(sourceId);

      if (!response.success) {
        throw new Error(response.error?.message || 'Verification failed');
      }

      // Refresh the data sources list to show updated status
      await fetchDataSources();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify data source');
    } finally {
      setVerifyingId(null);
    }
  };

  const formatVerificationTime = (verifiedAt: string | null, hoursSince?: number) => {
    if (!verifiedAt) return 'Never verified';
    if (hoursSince !== undefined && hoursSince !== null) {
      if (hoursSince < 1) return 'Verified < 1h ago';
      if (hoursSince < 24) return `Verified ${Math.floor(hoursSince)}h ago`;
      return `Verified ${Math.floor(hoursSince / 24)}d ago`;
    }
    return new Date(verifiedAt).toLocaleString();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Data Sources</h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor and manage connected data sources
          </p>
        </div>
        <div className="text-sm text-gray-500">{total} total sources</div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="">All Statuses</option>
            <option value="connected">Connected</option>
            <option value="error">Error</option>
            <option value="disconnected">Disconnected</option>
          </select>
          <label className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg">
            <input
              type="checkbox"
              checked={staleFilter}
              onChange={(e) => setStaleFilter(e.target.checked)}
              className="rounded text-blue-600 focus:ring-blue-500"
            />
            <span className="text-sm text-gray-700">Stale (7+ days)</span>
          </label>
        </div>
      </div>

      {/* Data Sources Table */}
      {loading ? (
        <LoadingState message="Loading data sources..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchDataSources} />
      ) : sources.length === 0 ? (
        <EmptyState message="No data sources found" icon="🔌" />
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
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Verified
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Last Sync
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {sources.map((source) => (
                <tr key={source.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 text-sm font-medium text-gray-900 capitalize">
                    {source.type}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-600">
                    {source.user_email || source.user_id}
                  </td>
                  <td className="px-6 py-4">
                    <StatusBadge status={source.connection_status} />
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    <span className={
                      !source.status_verified_at
                        ? 'text-yellow-600'
                        : source.hours_since_verification && source.hours_since_verification > 24
                        ? 'text-orange-600'
                        : 'text-green-600'
                    }>
                      {formatVerificationTime(source.status_verified_at, source.hours_since_verification)}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {source.last_sync_at
                      ? new Date(source.last_sync_at).toLocaleString()
                      : 'Never'}
                    {source.days_since_sync && source.days_since_sync > 7 && (
                      <div className="text-xs text-red-600">
                        ({Math.floor(source.days_since_sync)} days ago)
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm">
                    {source.connection_method === 'oauth' && (
                      <button
                        onClick={() => handleVerify(source.id)}
                        disabled={verifyingId === source.id}
                        className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                          verifyingId === source.id
                            ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                            : 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                        }`}
                      >
                        {verifyingId === source.id ? 'Verifying...' : 'Verify'}
                      </button>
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
