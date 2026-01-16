'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { getSyncRunDetail } from '@/lib/adminApi';
import type { SyncRunDetail } from '@/types/admin';
import Link from 'next/link';
import {
  LoadingState,
  ErrorState,
  EmptyState,
  StatusBadge,
} from '@/components/admin';

export default function AdminSyncRunDetailPage() {
  const params = useParams();
  const syncRunId = params.id as string;

  const [data, setData] = useState<SyncRunDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSyncRunDetail = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await getSyncRunDetail(syncRunId);

      if (!response.success || !response.data) {
        throw new Error(
          response.error?.message || 'Failed to fetch sync run details'
        );
      }

      setData(response.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Failed to load sync run details'
      );
    } finally {
      setLoading(false);
    }
  }, [syncRunId]);

  useEffect(() => {
    fetchSyncRunDetail();
  }, [fetchSyncRunDetail]);

  if (loading) {
    return <LoadingState message="Loading sync run details..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchSyncRunDetail} />;
  }

  if (!data) {
    return <EmptyState message="Sync run not found" icon="🔄" />;
  }

  const { sync_run, items } = data;
  const duration = sync_run.duration_ms
    ? (sync_run.duration_ms / 1000).toFixed(2)
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
          <Link href="/admin/syncs" className="hover:text-blue-600">
            Sync Runs
          </Link>
          <span>→</span>
          <span className="capitalize">{sync_run.provider}</span>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900 capitalize">
              {sync_run.provider} Sync Run
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              {new Date(sync_run.started_at).toLocaleString()}
            </p>
          </div>
          <StatusBadge status={sync_run.status} />
        </div>
      </div>

      {/* Sync Run Summary */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Sync Run Summary
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <div className="text-sm text-gray-500">User</div>
            <div className="mt-1">
              {sync_run.user_email ? (
                <Link
                  href={`/admin/users/${sync_run.user_id}`}
                  className="text-blue-600 hover:text-blue-800 font-medium"
                >
                  {sync_run.user_email}
                </Link>
              ) : (
                <span className="text-gray-900">{sync_run.user_id}</span>
              )}
            </div>
          </div>

          <div>
            <div className="text-sm text-gray-500">Trigger Type</div>
            <div className="mt-1 text-gray-900 capitalize">
              {sync_run.trigger_type.replace('_', ' ')}
            </div>
          </div>

          {sync_run.triggered_by_admin_email && (
            <div>
              <div className="text-sm text-gray-500">Triggered By</div>
              <div className="mt-1 text-gray-900">
                {sync_run.triggered_by_admin_email}
              </div>
            </div>
          )}

          <div>
            <div className="text-sm text-gray-500">Started</div>
            <div className="mt-1 text-gray-900">
              {new Date(sync_run.started_at).toLocaleString()}
            </div>
          </div>

          {sync_run.completed_at && (
            <div>
              <div className="text-sm text-gray-500">Completed</div>
              <div className="mt-1 text-gray-900">
                {new Date(sync_run.completed_at).toLocaleString()}
              </div>
            </div>
          )}

          {duration && (
            <div>
              <div className="text-sm text-gray-500">Duration</div>
              <div className="mt-1 text-gray-900">{duration}s</div>
            </div>
          )}

          <div>
            <div className="text-sm text-gray-500">Records Attempted</div>
            <div className="mt-1 text-gray-900">
              {sync_run.records_attempted}
            </div>
          </div>

          <div>
            <div className="text-sm text-gray-500">Records Succeeded</div>
            <div className="mt-1 text-green-600 font-medium">
              {sync_run.records_succeeded}
            </div>
          </div>

          {sync_run.records_failed > 0 && (
            <div>
              <div className="text-sm text-gray-500">Records Failed</div>
              <div className="mt-1 text-red-600 font-medium">
                {sync_run.records_failed}
              </div>
            </div>
          )}
        </div>

        {/* Error Details */}
        {sync_run.error_message && (
          <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-lg">
            <div className="flex items-start gap-3">
              <span className="text-red-600 text-xl">⚠</span>
              <div className="flex-1">
                {sync_run.error_code && (
                  <div className="text-xs font-mono text-red-700 mb-1">
                    {sync_run.error_code}
                  </div>
                )}
                <div className="text-sm text-red-800">
                  {sync_run.error_message}
                </div>
                {sync_run.error_details && (
                  <details className="mt-2">
                    <summary className="text-xs text-red-600 cursor-pointer hover:text-red-800">
                      View error details
                    </summary>
                    <pre className="mt-2 text-xs bg-red-100 p-2 rounded overflow-x-auto">
                      {JSON.stringify(sync_run.error_details, null, 2)}
                    </pre>
                  </details>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Granular Sync Items */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Data Type Breakdown
        </h2>

        {items.length === 0 ? (
          <EmptyState message="No sync items available" icon="📊" />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Data Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Fetched
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Inserted
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Updated
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Skipped
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Duration
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">
                      {item.data_type}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-600">
                      {item.records_fetched}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-green-600">
                      {item.records_inserted}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-blue-600">
                      {item.records_updated}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-500">
                      {item.records_skipped}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-600">
                      {item.duration_ms
                        ? `${(item.duration_ms / 1000).toFixed(2)}s`
                        : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-gray-50">
                <tr>
                  <td className="px-4 py-3 text-sm font-semibold text-gray-900">
                    Total
                  </td>
                  <td></td>
                  <td className="px-4 py-3 text-sm text-right font-semibold text-gray-900">
                    {items.reduce((sum, item) => sum + item.records_fetched, 0)}
                  </td>
                  <td className="px-4 py-3 text-sm text-right font-semibold text-green-600">
                    {items.reduce((sum, item) => sum + item.records_inserted, 0)}
                  </td>
                  <td className="px-4 py-3 text-sm text-right font-semibold text-blue-600">
                    {items.reduce((sum, item) => sum + item.records_updated, 0)}
                  </td>
                  <td className="px-4 py-3 text-sm text-right font-semibold text-gray-500">
                    {items.reduce((sum, item) => sum + item.records_skipped, 0)}
                  </td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {/* Item Errors */}
        {items.some((item) => item.error_message) && (
          <div className="mt-6 space-y-3">
            <h3 className="text-sm font-semibold text-gray-900">
              Item-Level Errors
            </h3>
            {items
              .filter((item) => item.error_message)
              .map((item) => (
                <div
                  key={item.id}
                  className="p-3 bg-red-50 border border-red-200 rounded"
                >
                  <div className="text-sm font-medium text-red-900">
                    {item.data_type}
                  </div>
                  <div className="text-xs text-red-700 mt-1">
                    {item.error_message}
                  </div>
                  {item.error_details && (
                    <details className="mt-2">
                      <summary className="text-xs text-red-600 cursor-pointer">
                        Details
                      </summary>
                      <pre className="mt-1 text-xs bg-red-100 p-2 rounded overflow-x-auto">
                        {JSON.stringify(item.error_details, null, 2)}
                      </pre>
                    </details>
                  )}
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
