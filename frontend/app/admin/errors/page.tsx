'use client';

import { useEffect, useState, useCallback } from 'react';
import { getErrorGroups, acknowledgeError } from '@/lib/adminApi';
import type { ErrorGroup, ErrorGroupFilters, ErrorStatus } from '@/types/admin';
import {
  LoadingState,
  ErrorState,
  EmptyState,
  StatusBadge,
} from '@/components/admin';

export default function AdminErrorsPage() {
  const [errorGroups, setErrorGroups] = useState<ErrorGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);
  const [acknowledging, setAcknowledging] = useState<string | null>(null);

  // Filters
  const [providerFilter, setProviderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('active'); // Default to active errors

  const fetchErrorGroups = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const filters: ErrorGroupFilters = {};
      if (providerFilter) filters.provider = providerFilter;
      if (statusFilter) filters.status = statusFilter as ErrorStatus;

      const response = await getErrorGroups(filters);

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch error groups');
      }

      setErrorGroups(response.data.error_groups);
      setTotal(response.data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load error groups');
    } finally {
      setLoading(false);
    }
  }, [providerFilter, statusFilter]);

  useEffect(() => {
    fetchErrorGroups();
  }, [fetchErrorGroups]);

  const handleAcknowledge = async (errorGroupId: string) => {
    if (!confirm('Mark this error group as acknowledged?')) {
      return;
    }

    try {
      setAcknowledging(errorGroupId);

      const response = await acknowledgeError(errorGroupId);

      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to acknowledge error');
      }

      // Refresh the list
      await fetchErrorGroups();
    } catch (err) {
      alert(`Failed to acknowledge error: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setAcknowledging(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Error Groups</h1>
          <p className="text-sm text-gray-500 mt-1">
            Monitor and manage recurring errors
          </p>
        </div>
        <div className="text-sm text-gray-500">{total} error groups</div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
            <option value="active">Active</option>
            <option value="acknowledged">Acknowledged</option>
            <option value="resolved">Resolved</option>
          </select>
        </div>
      </div>

      {/* Error Groups List */}
      {loading ? (
        <LoadingState message="Loading error groups..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchErrorGroups} />
      ) : errorGroups.length === 0 ? (
        <EmptyState message="No error groups found" icon="✅" />
      ) : (
        <div className="space-y-4">
          {errorGroups.map((group) => (
            <div
              key={group.id}
              className={`bg-white rounded-lg shadow p-6 ${
                group.status === 'acknowledged' ? 'opacity-75' : ''
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <h3 className="text-lg font-semibold text-gray-900">
                      {group.error_code}
                    </h3>
                    <StatusBadge status={group.status} />
                    {group.provider && (
                      <span className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded capitalize">
                        {group.provider}
                      </span>
                    )}
                  </div>

                  {group.sample_error_message && (
                    <p className="text-sm text-gray-600 mb-3">
                      {group.sample_error_message}
                    </p>
                  )}

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <div className="text-gray-500">Occurrences</div>
                      <div className="font-semibold text-gray-900">
                        {group.occurrence_count}
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-500">Affected Users</div>
                      <div className="font-semibold text-gray-900">
                        {group.affected_users_count}
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-500">First Seen</div>
                      <div className="font-semibold text-gray-900">
                        {new Date(group.first_occurrence).toLocaleDateString()}
                      </div>
                    </div>
                    <div>
                      <div className="text-gray-500">Last Seen</div>
                      <div className="font-semibold text-gray-900">
                        {new Date(group.last_occurrence).toLocaleString()}
                      </div>
                    </div>
                  </div>
                </div>

                {group.status === 'active' && (
                  <button
                    onClick={() => handleAcknowledge(group.id)}
                    disabled={acknowledging === group.id}
                    className="ml-4 px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {acknowledging === group.id ? 'Acknowledging...' : 'Acknowledge'}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
