'use client';

import { useEffect, useState } from 'react';
import { getSyncSettings, updateSyncSettings } from '@/lib/adminApi';
import { LoadingState, ErrorState } from '@/components/admin';

interface SyncSettings {
  frequency: {
    interval_hours: number;
    cron: string;
  };
  enabled: boolean;
  delay_between_sources_ms: number;
}

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState<SyncSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [intervalHours, setIntervalHours] = useState(6);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await getSyncSettings();

      if (!response.success || !response.data) {
        throw new Error(response.error?.message || 'Failed to fetch settings');
      }

      setSettings(response.data);
      setIntervalHours(response.data.frequency?.interval_hours || 6);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load settings');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const response = await updateSyncSettings(intervalHours);

      if (!response.success) {
        throw new Error(response.error?.message || 'Failed to update settings');
      }

      setSuccess('Settings updated successfully! The sync schedule has been updated.');

      // Refresh settings to show updated values
      await fetchSettings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState message="Loading settings..." />;
  }

  if (error && !settings) {
    return <ErrorState message={error} onRetry={fetchSettings} />;
  }

  const frequencyOptions = [
    { value: 1, label: 'Every hour' },
    { value: 2, label: 'Every 2 hours' },
    { value: 3, label: 'Every 3 hours' },
    { value: 4, label: 'Every 4 hours' },
    { value: 6, label: 'Every 6 hours (recommended)' },
    { value: 8, label: 'Every 8 hours' },
    { value: 12, label: 'Every 12 hours' },
    { value: 24, label: 'Once a day' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">
          Configure system-wide settings for data synchronization
        </p>
      </div>

      {/* Sync Settings */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">
          Data Sync Configuration
        </h2>

        <div className="space-y-6">
          {/* Sync Frequency */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Sync Frequency
            </label>
            <select
              value={intervalHours}
              onChange={(e) => setIntervalHours(parseInt(e.target.value))}
              className="w-full max-w-md px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              disabled={saving}
            >
              {frequencyOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">
              How often the system should automatically sync data from connected OAuth sources
            </p>
          </div>

          {/* Current Schedule Info */}
          {settings && settings.frequency && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h3 className="text-sm font-medium text-blue-900 mb-2">Current Schedule</h3>
              <div className="text-sm text-blue-700 space-y-1">
                <p>
                  <span className="font-medium">Interval:</span>{' '}
                  Every {settings.frequency.interval_hours} hour{settings.frequency.interval_hours !== 1 ? 's' : ''}
                </p>
                <p>
                  <span className="font-medium">Cron Expression:</span>{' '}
                  <code className="bg-blue-100 px-1 py-0.5 rounded">{settings.frequency.cron}</code>
                </p>
              </div>
            </div>
          )}

          {/* Success Message */}
          {success && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4">
              <p className="text-sm text-green-700">{success}</p>
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Save Button */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              onClick={fetchSettings}
              disabled={saving}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {/* Info Section */}
      <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
        <h3 className="text-sm font-medium text-gray-900 mb-2">About Sync Frequency</h3>
        <div className="text-sm text-gray-600 space-y-2">
          <p>
            The sync frequency determines how often the system automatically pulls new data from connected
            OAuth providers (Fitbit, Oura, WHOOP, Google Fit).
          </p>
          <p>
            <strong>Recommended:</strong> Every 6 hours balances data freshness with API rate limits and
            system resources.
          </p>
          <p>
            <strong>Note:</strong> Changes to the sync frequency take effect immediately and will reschedule
            all automatic syncs.
          </p>
        </div>
      </div>
    </div>
  );
}
