'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Button from '@/components/Button';
import Card, { CardBody, CardHeader } from '@/components/Card';
import HeartRateChart from '@/components/HeartRateChart';
import MobileNav from '@/components/MobileNav';
import { getAuthToken } from '@/lib/auth';

interface DataSummary {
  counts: {
    steps_count: number;
    heart_rate_count: number;
    hrv_count: number;
    sleep_count: number;
    workouts_count: number;
  };
  date_range: {
    earliest_date: string | null;
    latest_date: string | null;
  };
  recent_averages: {
    avg_daily_steps: number | null;
    avg_heart_rate: number | null;
    avg_sleep_hours: number | null;
  };
  alltime_averages: {
    avg_daily_steps: number | null;
    avg_heart_rate: number | null;
    avg_sleep_hours: number | null;
  };
}

interface ConnectedDevice {
  id: string;
  type: string;
  connection_method: string;
  connection_status: string;
  last_sync_at: string | null;
  created_at: string;
}

interface HeartRateData {
  timestamp: string;
  value: number;
  resting_hr: number | null;
  source: string;
}

interface SleepData {
  start_time: string;
  end_time: string;
  duration_minutes: number;
  deep_minutes: number;
  light_minutes: number;
  rem_minutes: number;
  awake_minutes: number;
  efficiency_percent: number;
  sleep_score: number;
  source: string;
}

interface StepsData {
  date: string;
  count: number;
  source: string;
}

const deviceLogos: Record<string, string> = {
  fitbit: '/logos/fitbit-logo.jpg',
  oura: '/logos/oura-logo.png',
  whoop: '/logos/whoop-logo.png',
  googlefit: '/logos/googlefit-logo.png',
  apple: '/logos/applehealth-logo.webp',
  garmin: '/logos/garmin-logo.png',
  samsung: '/logos/samsung-logo.webp',
  polar: '/logos/polar-logo.png',
};

export default function DashboardPage() {
  const [summary, setSummary] = useState<DataSummary | null>(null);
  const [devices, setDevices] = useState<ConnectedDevice[]>([]);
  const [heartRateData, setHeartRateData] = useState<HeartRateData[]>([]);
  const [sleepData, setSleepData] = useState<SleepData[]>([]);
  const [stepsData, setStepsData] = useState<StepsData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      const token = getAuthToken();
      if (!token) {
        setError('Please sign in to view your dashboard');
        setLoading(false);
        return;
      }

      const headers = {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/json',
      };

      // Fetch all data in parallel
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const [summaryRes, devicesRes, heartRateRes, sleepRes, stepsRes] = await Promise.all([
        fetch(`${apiUrl}/api/v1/data/summary`, { headers }),
        fetch(`${apiUrl}/api/v1/devices`, { headers }),
        fetch(`${apiUrl}/api/v1/data/heart-rate?limit=50`, { headers }),
        fetch(`${apiUrl}/api/v1/data/sleep?limit=7`, { headers }),
        fetch(`${apiUrl}/api/v1/data/steps?limit=30`, { headers }),
      ]);

      const summaryData = await summaryRes.json();
      const devicesData = await devicesRes.json();
      const heartRateDataRes = await heartRateRes.json();
      const sleepDataRes = await sleepRes.json();
      const stepsDataRes = await stepsRes.json();

      if (summaryData.success) {
        setSummary(summaryData.data);
      }
      if (devicesData.success) {
        setDevices(devicesData.data);
      }
      if (heartRateDataRes.success) {
        setHeartRateData(heartRateDataRes.data);
      }
      if (sleepDataRes.success) {
        setSleepData(sleepDataRes.data);
      }
      if (stepsDataRes.success) {
        setStepsData(stepsDataRes.data);
      }

      setLoading(false);
    } catch (err) {
      console.error('Error loading dashboard data:', err);
      setError('Failed to load dashboard data');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadDashboardData();
  }, [loadDashboardData]);

  const handleExportCSV = () => {
    try {
      // Combine all data into a CSV format
      const csvData: string[] = [];

      // Add header
      csvData.push('Data Type,Timestamp/Date,Value,Unit,Source,Additional Info');

      // Add heart rate data
      heartRateData.forEach(hr => {
        const additionalInfo = hr.resting_hr ? `Resting: ${hr.resting_hr} bpm` : '';
        csvData.push(`Heart Rate,${hr.timestamp},${hr.value},bpm,${hr.source},${additionalInfo}`);
      });

      // Add steps data
      stepsData.forEach(step => {
        csvData.push(`Steps,${step.date},${step.count},steps,${step.source},`);
      });

      // Add sleep data
      sleepData.forEach(sleep => {
        const additionalInfo = `Duration: ${sleep.duration_minutes}min | Deep: ${sleep.deep_minutes}min | REM: ${sleep.rem_minutes}min | Light: ${sleep.light_minutes}min | Awake: ${sleep.awake_minutes}min | Efficiency: ${sleep.efficiency_percent}% | Score: ${sleep.sleep_score || 'N/A'}`;
        csvData.push(`Sleep,${sleep.start_time},${sleep.duration_minutes},minutes,${sleep.source},"${additionalInfo}"`);
      });

      // Create CSV string
      const csvString = csvData.join('\n');

      // Create blob and download
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);

      link.setAttribute('href', url);
      link.setAttribute('download', `health-data-export-${new Date().toISOString().split('T')[0]}.csv`);
      link.style.visibility = 'hidden';

      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      alert(`Successfully exported ${csvData.length - 1} records to CSV!`);
    } catch (error) {
      console.error('Export error:', error);
      alert('Failed to export data. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--ivory)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full border-4 border-[var(--columbia-blue)] border-t-transparent animate-spin" />
          <p className="text-[var(--ink-secondary)]">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--ivory)]">
      {/* Subtle Background */}
      <div className="fixed inset-0 pointer-events-none gradient-mesh" />

      {/* Navigation */}
      <nav className="relative z-10 border-b border-[var(--border-light)] bg-white/90 backdrop-blur-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 sm:gap-3 group">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg overflow-hidden shadow-[var(--shadow-md)] group-hover:shadow-[var(--shadow-lg)] transition-shadow">
              <Image
                src="/logos/sea-logo.jpg"
                alt="SEA Lab"
                width={40}
                height={40}
                className="object-cover w-full h-full"
              />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-base sm:text-lg text-[var(--ink)] leading-tight">SEA Lab</span>
              <span className="text-[10px] sm:text-[11px] text-[var(--ink-tertiary)] tracking-wide">Columbia University</span>
            </div>
          </Link>
          {/* Desktop Nav */}
          <div className="hidden lg:flex items-center gap-6">
            <Link href="/dashboard" className="text-[var(--columbia-blue)] font-medium text-sm">
              Dashboard
            </Link>
            <Link href="/history" className="text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)] transition-colors font-medium text-sm">
              History
            </Link>
            <Link href="/devices" className="text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)] transition-colors font-medium text-sm">
              Devices
            </Link>
            <Link href="/upload" className="text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)] transition-colors font-medium text-sm">
              Upload
            </Link>
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--columbia-blue)]/10 border border-[var(--columbia-blue)]/20">
              <div className="w-6 h-6 rounded-full bg-[var(--columbia-blue)] flex items-center justify-center">
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <span className="text-[var(--ink-secondary)] text-xs font-medium">Logged In</span>
            </div>
            <Button size="sm" variant="outline" onClick={() => {
              localStorage.removeItem('auth_token');
              window.location.href = '/auth/login';
            }}>
              Sign Out
            </Button>
          </div>
          {/* Mobile Nav */}
          <MobileNav
            isLoggedIn={true}
            onSignOut={() => {
              localStorage.removeItem('auth_token');
              window.location.href = '/auth/login';
            }}
            currentPath="/dashboard"
          />
        </div>
      </nav>

      {/* Main Content */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
            <h1 className="font-display text-2xl sm:text-3xl text-[var(--ink)]">
              Your Health <span className="text-[var(--columbia-blue)]">Dashboard</span>
            </h1>
            <Button variant="outline" onClick={handleExportCSV} className="w-full sm:w-auto">
              <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Export Data
            </Button>
          </div>
          <p className="text-[var(--ink-secondary)] text-sm sm:text-base">
            View your health metrics and connected devices
          </p>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-[var(--error-light)] border border-[var(--error)]/20 text-[var(--error)] flex items-center gap-3">
            <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {error}
          </div>
        )}

        {/* Connected Devices */}
        <section className="mb-8">
          <h2 className="font-display text-xl text-[var(--ink)] mb-4">Connected Devices</h2>
          {devices.length === 0 ? (
            <Card className="border-dashed">
              <CardBody className="p-8 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[var(--linen)] flex items-center justify-center">
                  <svg className="w-8 h-8 text-[var(--ink-tertiary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                  </svg>
                </div>
                <h3 className="font-display text-lg text-[var(--ink)] mb-2">No devices connected</h3>
                <p className="text-[var(--ink-tertiary)] mb-5">Connect your first device to start tracking your health data</p>
                <Link href="/devices">
                  <Button>Connect a Device</Button>
                </Link>
              </CardBody>
            </Card>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {devices.map((device) => {
                const logo = deviceLogos[device.type.toLowerCase()] || '/logos/garmin-logo.png';
                const isConnected = device.connection_status === 'connected';

                return (
                  <Card key={device.id} hover className="group">
                    <CardBody className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="w-12 h-12 rounded-lg bg-[var(--linen)] flex items-center justify-center overflow-hidden p-2 group-hover:scale-105 transition-transform duration-200">
                          <Image
                            src={logo}
                            alt={device.type}
                            width={48}
                            height={48}
                            className="object-contain w-full h-full"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="font-display text-[var(--ink)] capitalize mb-0.5">{device.type}</h3>
                          <div className="flex items-center gap-1.5 mb-1">
                            <div className={`w-1.5 h-1.5 rounded-full ${isConnected ? 'bg-[var(--success)]' : 'bg-[var(--error)]'}`} />
                            <span className={`text-xs font-medium ${isConnected ? 'text-[var(--success)]' : 'text-[var(--error)]'}`}>
                              {isConnected ? 'Active' : 'Inactive'}
                            </span>
                          </div>
                          {device.last_sync_at && (
                            <p className="text-xs text-[var(--ink-tertiary)]">
                              Last sync: {new Date(device.last_sync_at).toLocaleDateString()}
                            </p>
                          )}
                        </div>
                      </div>
                    </CardBody>
                  </Card>
                );
              })}
            </div>
          )}
        </section>

        {/* Data Summary Cards */}
        {summary && (
          <section className="mb-8">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-xl text-[var(--ink)]">Health Overview</h2>
              {summary.date_range.earliest_date && summary.date_range.latest_date && (
                <div className="flex items-center gap-2 text-sm text-[var(--ink-secondary)]">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span className="font-medium">
                    {new Date(summary.date_range.earliest_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                    {' → '}
                    {new Date(summary.date_range.latest_date).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                  </span>
                </div>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Steps */}
              <Card hover accent="blue">
                <CardBody className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center">
                      <svg className="w-5 h-5 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-baseline gap-2 mb-1">
                        <h3 className="font-display text-2xl text-[var(--ink)]">
                          {summary.recent_averages.avg_daily_steps?.toLocaleString() || '—'}
                        </h3>
                        <span className="text-xs text-[var(--ink-tertiary)] font-medium">30d</span>
                      </div>
                      <p className="text-sm text-[var(--ink-secondary)]">Steps per day</p>
                    </div>
                    <div className="pt-2 border-t border-[var(--border-light)]">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--ink-tertiary)]">All-time avg</span>
                        <span className="font-medium text-[var(--ink-secondary)]">
                          {summary.alltime_averages.avg_daily_steps?.toLocaleString() || '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs mt-1">
                        <span className="text-[var(--ink-tertiary)]">Total records</span>
                        <span className="font-medium text-[var(--ink-secondary)]">
                          {summary.counts.steps_count?.toLocaleString() || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>

              {/* Heart Rate */}
              <Card hover accent="burgundy">
                <CardBody className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--burgundy-pale)] flex items-center justify-center">
                      <svg className="w-5 h-5 text-[var(--burgundy)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                      </svg>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-baseline gap-2 mb-1">
                        <h3 className="font-display text-2xl text-[var(--ink)]">
                          {summary.recent_averages.avg_heart_rate || '—'}
                        </h3>
                        <span className="text-xs text-[var(--ink-tertiary)] font-medium">
                          {summary.recent_averages.avg_heart_rate ? 'bpm · 30d' : '30d'}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--ink-secondary)]">Average heart rate</p>
                    </div>
                    <div className="pt-2 border-t border-[var(--border-light)]">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--ink-tertiary)]">All-time avg</span>
                        <span className="font-medium text-[var(--ink-secondary)]">
                          {summary.alltime_averages.avg_heart_rate ? `${summary.alltime_averages.avg_heart_rate} bpm` : '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs mt-1">
                        <span className="text-[var(--ink-tertiary)]">Total records</span>
                        <span className="font-medium text-[var(--ink-secondary)]">
                          {summary.counts.heart_rate_count?.toLocaleString() || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>

              {/* Sleep */}
              <Card hover accent="blue">
                <CardBody className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center">
                      <svg className="w-5 h-5 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                      </svg>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="flex items-baseline gap-2 mb-1">
                        <h3 className="font-display text-2xl text-[var(--ink)]">
                          {summary.recent_averages.avg_sleep_hours || '—'}
                        </h3>
                        <span className="text-xs text-[var(--ink-tertiary)] font-medium">
                          {summary.recent_averages.avg_sleep_hours ? 'hrs · 30d' : '30d'}
                        </span>
                      </div>
                      <p className="text-sm text-[var(--ink-secondary)]">Sleep per night</p>
                    </div>
                    <div className="pt-2 border-t border-[var(--border-light)]">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--ink-tertiary)]">All-time avg</span>
                        <span className="font-medium text-[var(--ink-secondary)]">
                          {summary.alltime_averages.avg_sleep_hours ? `${summary.alltime_averages.avg_sleep_hours} hrs` : '—'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs mt-1">
                        <span className="text-[var(--ink-tertiary)]">Total sessions</span>
                        <span className="font-medium text-[var(--ink-secondary)]">
                          {summary.counts.sleep_count?.toLocaleString() || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </CardBody>
              </Card>

              {/* Workouts */}
              <Card hover accent="burgundy">
                <CardBody className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-lg bg-[var(--burgundy-pale)] flex items-center justify-center">
                      <svg className="w-5 h-5 text-[var(--burgundy)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                    </div>
                    <span className="text-xs text-[var(--ink-tertiary)] font-medium">All time</span>
                  </div>
                  <h3 className="font-display text-2xl text-[var(--ink)] mb-1">
                    {summary.counts.workouts_count?.toLocaleString() || 0}
                  </h3>
                  <p className="text-sm text-[var(--ink-secondary)]">Workouts tracked</p>
                  <p className="text-xs text-[var(--ink-tertiary)] mt-2">
                    {summary.counts.hrv_count?.toLocaleString() || 0} HRV records
                  </p>
                </CardBody>
              </Card>
            </div>
          </section>
        )}

        {/* Heart Rate Visualization */}
        {heartRateData.length > 0 && (
          <section className="mb-8">
            <h2 className="font-display text-xl text-[var(--ink)] mb-4">Recent Heart Rate</h2>
            <Card>
              <CardBody className="p-6">
                <HeartRateChart data={heartRateData} />
              </CardBody>
            </Card>
          </section>
        )}

        {/* Sleep & Steps Grid */}
        <div className="grid gap-6 lg:grid-cols-2 mb-8">
          {/* Sleep Summary */}
          {sleepData.length > 0 && (
            <Card>
              <CardHeader>
                <h2 className="font-display text-lg text-[var(--ink)]">Recent Sleep</h2>
              </CardHeader>
              <CardBody className="p-5">
                <div className="space-y-3">
                  {sleepData.slice(0, 5).map((sleep, index) => (
                    <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-[var(--parchment)] hover:bg-[var(--linen)] transition-colors">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-[var(--ink)]">
                          {new Date(sleep.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </p>
                        <p className="text-xs text-[var(--ink-tertiary)]">
                          {sleep.deep_minutes}m deep · {sleep.rem_minutes}m REM · {sleep.light_minutes}m light
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-display text-[var(--columbia-blue)]">
                          {(sleep.duration_minutes / 60).toFixed(1)}h
                        </p>
                        {sleep.sleep_score && (
                          <p className="text-xs text-[var(--ink-tertiary)]">{sleep.sleep_score}% score</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardBody>
            </Card>
          )}

          {/* Steps Summary */}
          {stepsData.length > 0 && (
            <Card>
              <CardHeader>
                <h2 className="font-display text-lg text-[var(--ink)]">Recent Activity</h2>
              </CardHeader>
              <CardBody className="p-5">
                <div className="space-y-3">
                  {stepsData.slice(0, 5).map((step, index) => {
                    const goalSteps = 10000;
                    const percentage = Math.min((step.count / goalSteps) * 100, 100);

                    return (
                      <div key={index} className="p-3 rounded-lg bg-[var(--parchment)] hover:bg-[var(--linen)] transition-colors">
                        <div className="flex items-center justify-between mb-2">
                          <p className="text-sm font-medium text-[var(--ink)]">
                            {new Date(step.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                          </p>
                          <p className="text-lg font-display text-[var(--burgundy)]">
                            {step.count.toLocaleString()}
                          </p>
                        </div>
                        <div className="h-1.5 bg-[var(--stone)] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[var(--burgundy)] rounded-full transition-all duration-300"
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardBody>
            </Card>
          )}
        </div>

        {/* No Data State */}
        {!summary && devices.length === 0 && (
          <Card className="border-dashed">
            <CardBody className="p-12 text-center">
              <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-[var(--linen)] flex items-center justify-center">
                <svg className="w-10 h-10 text-[var(--ink-tertiary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h2 className="font-display text-2xl text-[var(--ink)] mb-3">No health data yet</h2>
              <p className="text-[var(--ink-secondary)] mb-6 max-w-md mx-auto">
                Connect a device or upload your health data to see your personalized dashboard
              </p>
              <div className="flex gap-3 justify-center">
                <Link href="/devices">
                  <Button>Connect Device</Button>
                </Link>
                <Link href="/upload">
                  <Button variant="outline">Upload Data</Button>
                </Link>
              </div>
            </CardBody>
          </Card>
        )}
      </div>
    </main>
  );
}
