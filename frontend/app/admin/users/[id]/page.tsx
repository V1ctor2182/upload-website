'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { getUserDetail, triggerUserSync, exportUserData, deleteUser } from '@/lib/adminApi';
import type { UserDetail, DataSource, SyncRun } from '@/types/admin';
import Link from 'next/link';
import {
  LoadingState,
  ErrorState,
  EmptyState,
  StatusBadge,
  StatCard,
  ConfirmDialog,
} from '@/components/admin';

export default function AdminUserDetailPage() {
  const params = useParams();
  const router = useRouter();
  const userId = params.id as string;

  const [data, setData] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const fetchUserDetail = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const response = await getUserDetail(userId);

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch user details');
      }

      setData(response.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user details');
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchUserDetail();
  }, [fetchUserDetail]);

  const handleTriggerSync = async (provider: string) => {
    const providerDisplay = provider === 'all' ? 'all providers' : provider;

    if (!confirm(`Trigger manual sync for ${providerDisplay}?`)) {
      return;
    }

    try {
      setSyncing(true);
      setSyncMessage('');

      const response = await triggerUserSync(userId, provider);

      if (!response.success) {
        throw new Error(response.error?.message || 'Sync failed');
      }

      setSyncMessage(`✓ Sync initiated successfully for ${providerDisplay}`);

      // Refresh user details after a short delay
      setTimeout(() => {
        fetchUserDetail();
      }, 2000);
    } catch (err) {
      setSyncMessage(`✗ Failed to trigger sync: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setSyncing(false);

      // Clear message after 5 seconds
      setTimeout(() => setSyncMessage(''), 5000);
    }
  };

  const handleExport = async (format: 'json' | 'csv') => {
    try {
      await exportUserData(userId, format, 'all');
      setSyncMessage(`✓ Export initiated. Download should start automatically.`);
      setTimeout(() => setSyncMessage(''), 5000);
    } catch (err) {
      setSyncMessage(`✗ Export failed: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setTimeout(() => setSyncMessage(''), 5000);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      const response = await deleteUser(userId);

      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to delete user');
      }

      // Redirect to users list after successful deletion
      router.push('/admin/users?deleted=true');
    } catch (err) {
      alert(`Failed to delete user: ${err instanceof Error ? err.message : 'Unknown error'}`);
      setDeleting(false);
      setShowDeleteDialog(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading user details..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchUserDetail} />;
  }

  if (!data) {
    return <EmptyState message="User not found" icon="👤" />;
  }

  const { user, data_sources, recent_syncs, recent_errors, stats } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-sm text-gray-500 mb-2">
          <Link href="/admin/users" className="hover:text-blue-600">
            Users
          </Link>
          <span>→</span>
          <span>{user.email}</span>
        </div>
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{user.email}</h1>
            {user.name && <p className="text-sm text-gray-500 mt-1">{user.name}</p>}
            <p className="text-xs text-gray-400 mt-1">User ID: {user.id}</p>
          </div>
          <div className="flex gap-2">
            <div className="relative">
              <button
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
                onClick={(e) => {
                  const menu = e.currentTarget.nextElementSibling as HTMLElement;
                  menu.classList.toggle('hidden');
                }}
              >
                Export Data ⬇
              </button>
              <div className="hidden absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 z-10">
                <button
                  onClick={() => {
                    handleExport('json');
                    const menu = document.querySelector('.absolute.right-0') as HTMLElement;
                    menu?.classList.add('hidden');
                  }}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-t-lg"
                >
                  Export as JSON
                </button>
                <button
                  onClick={() => {
                    handleExport('csv');
                    const menu = document.querySelector('.absolute.right-0') as HTMLElement;
                    menu?.classList.add('hidden');
                  }}
                  className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded-b-lg"
                >
                  Export as CSV
                </button>
              </div>
            </div>
            <button
              onClick={() => setShowDeleteDialog(true)}
              className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
            >
              Delete User
            </button>
          </div>
        </div>
      </div>

      {/* Sync Message */}
      {syncMessage && (
        <div
          className={`p-4 rounded-lg ${syncMessage.startsWith('✓')
              ? 'bg-green-50 text-green-800 border border-green-200'
              : 'bg-red-50 text-red-800 border border-red-200'
            }`}
        >
          {syncMessage}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard
          label="Total Syncs"
          value={stats.total_syncs}
          subtext="All time"
        />
        <StatCard
          label="Successful"
          value={stats.successful_syncs}
          subtext={`${stats.total_syncs > 0 ? ((stats.successful_syncs / stats.total_syncs) * 100).toFixed(1) : '0.0'}% rate`}
        />
        <StatCard
          label="Failed"
          value={stats.failed_syncs}
          subtext="Sync failures"
          danger={stats.failed_syncs > 0}
        />
        <StatCard
          label="Data Points"
          value={stats.total_data_points}
          subtext="Total records"
        />
      </div>

      {/* Connected Sources */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Connected Sources</h2>
          <button
            onClick={() => handleTriggerSync('all')}
            disabled={syncing || data_sources.length === 0}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {syncing ? 'Syncing...' : 'Sync All'}
          </button>
        </div>

        {data_sources.length === 0 ? (
          <EmptyState message="No data sources connected" icon="🔌" />
        ) : (
          <div className="space-y-3">
            {data_sources.map((source) => (
              <DataSourceCard
                key={source.id}
                source={source}
                onSync={() => handleTriggerSync(source.type)}
                syncing={syncing}
              />
            ))}
          </div>
        )}
      </div>

      {/* Recent Syncs */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Syncs</h2>

        {recent_syncs.length === 0 ? (
          <EmptyState message="No sync history available" icon="🔄" />
        ) : (
          <div className="space-y-2">
            {recent_syncs.map((sync) => (
              <SyncRunRow key={sync.id} sync={sync} />
            ))}
          </div>
        )}
      </div>

      {/* Recent Errors */}
      {recent_errors.length > 0 && (
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Recent Errors</h2>
          <div className="space-y-2">
            {recent_errors.map((error) => (
              <ErrorRow key={error.id} error={error} />
            ))}
          </div>
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        title="Delete User"
        message={`Are you sure you want to delete ${user.email}? This will permanently delete all of their health data and cannot be undone.`}
        confirmLabel={deleting ? 'Deleting...' : 'Delete User'}
        cancelLabel="Cancel"
        onConfirm={handleDelete}
        onCancel={() => setShowDeleteDialog(false)}
        danger={true}
      />
    </div>
  );
}

function DataSourceCard({
  source,
  onSync,
  syncing,
}: {
  source: DataSource;
  onSync: () => void;
  syncing: boolean;
}) {
  return (
    <div className="flex items-center justify-between border border-gray-200 rounded-lg p-4 hover:bg-gray-50 transition-colors">
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <div className="font-medium capitalize">{source.type}</div>
          <StatusBadge status={source.connection_status} />
        </div>
        <div className="text-sm text-gray-500 mt-1">{source.device_name}</div>
        <div className="text-xs text-gray-400 mt-1">
          Last sync:{' '}
          {source.last_sync_at
            ? new Date(source.last_sync_at).toLocaleString()
            : 'Never'}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button
          onClick={onSync}
          disabled={syncing || source.connection_status !== 'connected'}
          className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          Sync
        </button>
      </div>
    </div>
  );
}

function SyncRunRow({ sync }: { sync: SyncRun }) {
  return (
    <div className="flex items-center justify-between border-b border-gray-100 pb-2 hover:bg-gray-50 px-2 py-1 rounded">
      <div className="flex-1">
        <div className="flex items-center gap-2">
          <span className="font-medium capitalize">{sync.provider}</span>
          <StatusBadge status={sync.status} />
        </div>
        <div className="text-sm text-gray-500">
          {new Date(sync.started_at).toLocaleString()}
        </div>
      </div>
      <div className="flex items-center gap-3 text-sm text-gray-500">
        {sync.duration_ms && (
          <span>{(sync.duration_ms / 1000).toFixed(1)}s</span>
        )}
        {sync.records_succeeded > 0 && (
          <span>{sync.records_succeeded} records</span>
        )}
      </div>
    </div>
  );
}

function ErrorRow({ error }: { error: SyncRun }) {
  return (
    <div className="border border-red-200 bg-red-50 rounded-lg p-3">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-medium capitalize text-red-900">
              {error.provider}
            </span>
            <StatusBadge status={error.status} />
            {error.error_code && (
              <span className="text-xs px-2 py-1 bg-red-100 text-red-700 rounded font-mono">
                {error.error_code}
              </span>
            )}
          </div>
          <div className="text-sm text-red-700 mt-1">
            {error.error_message || 'Unknown error'}
          </div>
          <div className="text-xs text-red-600 mt-1">
            {new Date(error.started_at).toLocaleString()}
          </div>
        </div>
      </div>
    </div>
  );
}
