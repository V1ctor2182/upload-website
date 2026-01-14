'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import Button from '@/components/Button';
import Card, { CardBody } from '@/components/Card';
import { getAuthToken } from '@/lib/auth';

const deviceNames: Record<string, { name: string; icon: string }> = {
  apple: { name: 'Apple Health', icon: '🍎' },
  garmin: { name: 'Garmin', icon: '🏃' },
  samsung: { name: 'Samsung Health', icon: '📱' },
  healthconnect: { name: 'Health Connect', icon: '💚' },
  xiaomi: { name: 'Xiaomi Mi Fitness', icon: '⌚' },
  polar: { name: 'Polar', icon: '❄️' },
  suunto: { name: 'Suunto', icon: '🧭' },
};

interface UploadStats {
  totalRecords: number;
  breakdown: Array<{ category: string; count: number }>;
  dateRange: {
    start: string | null;
    end: string | null;
  };
}

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const deviceId = searchParams.get('device') || 'apple';
  const filename = searchParams.get('filename') || 'export.zip';
  const uploadId = searchParams.get('uploadId');
  const device = deviceNames[deviceId] || { name: 'Device', icon: '📱' };

  const [stats, setStats] = useState<UploadStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchStats = async () => {
      if (!uploadId) {
        setError('No upload ID provided');
        setLoading(false);
        return;
      }

      try {
        const token = getAuthToken();
        if (!token) {
          setError('Authentication required');
          setLoading(false);
          return;
        }

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
        const response = await fetch(`${apiUrl}/api/v1/upload/${uploadId}/stats`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error('Failed to fetch upload statistics');
        }

        const data = await response.json();
        setStats({
          totalRecords: data.data.total_records,
          breakdown: data.data.breakdown,
          dateRange: {
            start: data.data.date_range.start,
            end: data.data.date_range.end,
          },
        });
      } catch (err) {
        console.error('Error fetching stats:', err);
        setError(err instanceof Error ? err.message : 'Failed to load statistics');
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [uploadId]);

  // Show loading state
  if (loading) {
    return (
      <main className="min-h-screen bg-[var(--ivory)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full border-4 border-[var(--columbia-blue)] border-t-transparent animate-spin" />
          <p className="text-[var(--ink-secondary)]">Loading upload statistics...</p>
        </div>
      </main>
    );
  }

  // Show error state
  if (error || !stats) {
    return (
      <main className="min-h-screen bg-[var(--ivory)]">
        <div className="fixed inset-0 pointer-events-none gradient-mesh" />
        <nav className="relative z-10 border-b border-[var(--border-light)] bg-white/90 backdrop-blur-sm">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between">
            <Link href="/" className="flex items-center gap-2 sm:gap-3 group">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg overflow-hidden shadow-[var(--shadow-md)]">
                <Image src="/logos/sea-logo.jpg" alt="SEA Lab" width={40} height={40} className="object-cover w-full h-full" />
              </div>
              <div className="flex flex-col">
                <span className="font-display text-base sm:text-lg text-[var(--ink)] leading-tight">SEA Lab</span>
                <span className="text-[10px] sm:text-[11px] text-[var(--ink-tertiary)] tracking-wide">Columbia University</span>
              </div>
            </Link>
          </div>
        </nav>
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12 text-center">
          <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-[var(--error-light)] flex items-center justify-center">
            <svg className="w-8 h-8 text-[var(--error)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="font-display text-2xl text-[var(--ink)] mb-3">Unable to Load Statistics</h1>
          <p className="text-[var(--ink-secondary)] mb-6">{error || 'Upload statistics not available'}</p>
          <Link href="/devices"><Button>Back to Devices</Button></Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--ivory)]">
      {/* Subtle Background */}
      <div className="fixed inset-0 pointer-events-none gradient-mesh" />

      {/* Navigation */}
      <nav className="relative z-10 border-b border-[var(--border-light)] bg-white/90 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between">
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
        </div>
      </nav>

      {/* Content */}
      <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Success Header */}
        <div className="text-center mb-8 sm:mb-10">
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-5 sm:mb-6">
            {/* Success circle */}
            <div className="absolute inset-0 rounded-full bg-[var(--success)] shadow-[var(--shadow-lg)]" />
            <div className="absolute inset-0 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 sm:w-10 sm:h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>
          </div>

          <h1 className="font-display text-2xl sm:text-3xl md:text-4xl text-[var(--ink)] mb-2 sm:mb-3 animate-fade-in-up">
            Upload <span className="text-[var(--success)]">Successful!</span>
          </h1>
          <p className="text-[var(--ink-secondary)] text-base sm:text-lg animate-fade-in-up delay-100">
            Your {device.name} data has been processed and is ready
          </p>
        </div>

        {/* Upload Summary */}
        <Card className="mb-6">
          <CardBody className="p-6">
            <h2 className="font-display text-xl text-[var(--ink)] mb-5">Upload Summary</h2>

            <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 mb-5 sm:mb-6">
              <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--parchment)]">
                <div className="w-10 h-10 rounded-lg bg-[var(--burgundy-pale)] flex items-center justify-center">
                  <span className="text-lg">{device.icon}</span>
                </div>
                <div>
                  <p className="text-[var(--ink-tertiary)] text-xs">Device</p>
                  <p className="font-display text-[var(--ink)] text-sm">{device.name}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--parchment)]">
                <div className="w-10 h-10 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center">
                  <svg className="w-5 h-5 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <p className="text-[var(--ink-tertiary)] text-xs">File</p>
                  <p className="font-display text-[var(--ink)] text-sm truncate max-w-[180px]">{filename}</p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--parchment)]">
                <div className="w-10 h-10 rounded-lg bg-[var(--gold-pale)] flex items-center justify-center">
                  <svg className="w-5 h-5 text-[var(--gold)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div>
                  <p className="text-[var(--ink-tertiary)] text-xs">Date Range</p>
                  <p className="font-display text-[var(--ink)] text-sm">
                    {stats.dateRange.start && stats.dateRange.end
                      ? `${stats.dateRange.start} to ${stats.dateRange.end}`
                      : 'Not available'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--parchment)]">
                <div className="w-10 h-10 rounded-lg bg-[var(--success-light)] flex items-center justify-center">
                  <svg className="w-5 h-5 text-[var(--success)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                  </svg>
                </div>
                <div>
                  <p className="text-[var(--ink-tertiary)] text-xs">Total Records</p>
                  <p className="font-display text-[var(--ink)] text-sm">
                    {stats.totalRecords.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

            {/* Data Breakdown */}
            <div className="pt-5 border-t border-[var(--border-light)]">
              <h3 className="font-display text-[var(--ink)] text-sm mb-3">Data Categories</h3>
              <div className="space-y-2">
                {stats.breakdown.filter(item => item.count > 0).map((item, i) => (
                  <div key={item.category} className="flex items-center justify-between py-1">
                    <div className="flex items-center gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full ${
                        i % 2 === 0 ? 'bg-[var(--burgundy)]' : 'bg-[var(--columbia-blue)]'
                      }`} />
                      <span className="text-[var(--ink-secondary)] text-sm">{item.category}</span>
                    </div>
                    <span className="font-display text-[var(--ink)] text-sm">
                      {item.count.toLocaleString()} records
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Next Steps */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-5 sm:mb-6">
          <Card hover accent="blue">
            <CardBody className="p-5">
              <div className="w-12 h-12 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h3 className="font-display text-lg text-[var(--ink)] mb-1.5">View Dashboard</h3>
              <p className="text-[var(--ink-tertiary)] text-sm mb-4">
                Explore visualizations of your health data with interactive charts
              </p>
              <Link href="/dashboard">
                <Button variant="secondary" className="w-full">
                  Go to Dashboard
                </Button>
              </Link>
            </CardBody>
          </Card>

          <Card hover accent="gold">
            <CardBody className="p-5">
              <div className="w-12 h-12 rounded-lg bg-[var(--gold-pale)] flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-[var(--gold)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="font-display text-lg text-[var(--ink)] mb-1.5">View Upload History</h3>
              <p className="text-[var(--ink-tertiary)] text-sm mb-4">
                See all your previous uploads and processing status
              </p>
              <Link href="/history">
                <Button variant="outline" className="w-full">
                  View History
                </Button>
              </Link>
            </CardBody>
          </Card>

          <Card hover accent="burgundy">
            <CardBody className="p-5">
              <div className="w-12 h-12 rounded-lg bg-[var(--burgundy-pale)] flex items-center justify-center mb-4">
                <svg className="w-6 h-6 text-[var(--burgundy)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              </div>
              <h3 className="font-display text-lg text-[var(--ink)] mb-1.5">Add More Devices</h3>
              <p className="text-[var(--ink-tertiary)] text-sm mb-4">
                Connect additional wearables to get a complete picture
              </p>
              <Link href="/devices">
                <Button variant="outline" className="w-full">
                  Add Another Device
                </Button>
              </Link>
            </CardBody>
          </Card>
        </div>

        {/* What's Next Info */}
        <Card className="border-[var(--columbia-blue)]/20 bg-[var(--columbia-blue)]/5">
          <CardBody className="p-5">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center flex-shrink-0">
                <svg className="w-4 h-4 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <h3 className="font-display text-[var(--ink)] mb-2 text-sm">What Happens Next?</h3>
                <ul className="space-y-1.5 text-[var(--ink-secondary)] text-sm">
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-[var(--columbia-blue)]" />
                    Your data is now stored securely following IRB protocols
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-[var(--columbia-blue)]" />
                    Original file kept for 90 days for re-processing if needed
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-[var(--columbia-blue)]" />
                    Export your data as CSV anytime from the dashboard
                  </li>
                  <li className="flex items-center gap-2">
                    <div className="w-1 h-1 rounded-full bg-[var(--columbia-blue)]" />
                    Upload new data anytime to keep your records current
                  </li>
                </ul>
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Footer Link */}
        <div className="mt-8 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[var(--ink-tertiary)] hover:text-[var(--columbia-blue)] transition-colors group text-sm"
          >
            <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Home
          </Link>
        </div>
      </div>
    </main>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--ivory)] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-[var(--columbia-blue)] border-t-transparent animate-spin" />
      </div>
    }>
      <ConfirmationContent />
    </Suspense>
  );
}
