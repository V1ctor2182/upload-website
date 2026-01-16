'use client';

import { useEffect, useState, useCallback } from 'react';
import { getUsers } from '@/lib/adminApi';
import type { AdminUser, UserFilters, ConnectionStatus } from '@/types/admin';
import Link from 'next/link';
import { useDebounce } from '@/hooks/useDebounce';
import {
  LoadingState,
  ErrorState,
  EmptyState,
  Pagination,
} from '@/components/admin';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [total, setTotal] = useState(0);

  // Filters
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 500); // 500ms debounce
  const [providerFilter, setProviderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // Pagination
  const [limit] = useState(50);
  const [offset, setOffset] = useState(0);

  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const filters: UserFilters = {
        limit,
        offset,
      };
      if (debouncedSearch) filters.search = debouncedSearch;
      if (providerFilter) filters.provider = providerFilter;
      if (statusFilter) filters.status = statusFilter as ConnectionStatus;

      const response = await getUsers(filters);

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch users');
      }

      setUsers(response.data.users);
      setTotal(response.data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, providerFilter, statusFilter, offset, limit]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handlePageChange = (newOffset: number) => {
    setOffset(newOffset);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Users</h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage platform users and their data sources
          </p>
        </div>
        <div className="text-sm text-gray-500">{total} total users</div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Search by email or name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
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
            <option value="apple_health">Apple Health</option>
            <option value="google_fit">Google Fit</option>
            <option value="samsung_health">Samsung Health</option>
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
        </div>
      </div>

      {/* Users Table */}
      {loading ? (
        <LoadingState message="Loading users..." />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchUsers} />
      ) : users.length === 0 ? (
        <EmptyState message="No users found" icon="👥" />
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Providers
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Sources
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Last Sync
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Joined
                </th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-gray-900">
                      {user.email}
                    </div>
                    {user.name && (
                      <div className="text-sm text-gray-500">{user.name}</div>
                    )}
                    {user.role && (
                      <div className="mt-1">
                        <span className="px-2 py-1 text-xs font-medium bg-purple-100 text-purple-800 rounded capitalize">
                          {user.role}
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {user.providers && user.providers.length > 0 ? (
                        user.providers.map((provider) => (
                          <span
                            key={provider}
                            className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded capitalize"
                          >
                            {provider}
                          </span>
                        ))
                      ) : (
                        <span className="text-sm text-gray-400">None</span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="text-sm text-gray-900">
                      {user.connected_sources_count}
                    </div>
                    {user.error_sources_count > 0 && (
                      <div className="text-xs text-red-600">
                        {user.error_sources_count} errors
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {user.last_sync_at
                      ? new Date(user.last_sync_at).toLocaleString()
                      : 'Never'}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(user.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium transition-colors"
                    >
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Pagination */}
          <Pagination
            total={total}
            limit={limit}
            offset={offset}
            onPageChange={handlePageChange}
          />
        </div>
      )}
    </div>
  );
}
