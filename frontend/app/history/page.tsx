'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Button from '@/components/Button';
import Card, { CardBody } from '@/components/Card';
import { useAuth } from '@/hooks/useAuth';
import { getAuthToken } from '@/lib/auth';

interface Upload {
  id: string;
  filename: string;
  file_size: number;
  device_type: string;
  status: string;
  records_processed: number;
  created_at: string;
  processing_completed_at: string | null;
  error_message: string | null;
  source_name: string | null;
}

const deviceNames: Record<string, { name: string; icon: string }> = {
  apple: { name: 'Apple Health', icon: '🍎' },
  garmin: { name: 'Garmin', icon: '🏃' },
  samsung: { name: 'Samsung Health', icon: '📱' },
  healthconnect: { name: 'Health Connect', icon: '💚' },
  xiaomi: { name: 'Xiaomi Mi Fitness', icon: '⌚' },
  polar: { name: 'Polar', icon: '❄️' },
  suunto: { name: 'Suunto', icon: '🧭' },
};

export default function HistoryPage() {
  const { loading: authLoading } = useAuth(true);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const token = getAuthToken();
        if (!token) {
          setError('Authentication required');
          setLoading(false);
          return;
        }

        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
        const response = await fetch(`${apiUrl}/api/v1/upload/history?limit=50`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (!response.ok) {
          throw new Error('Failed to fetch upload history');
        }

        const data = await response.json();
        setUploads(data.data.uploads);
      } catch (err) {
        console.error('Error fetching history:', err);
        setError(err instanceof Error ? err.message : 'Failed to load upload history');
      } finally {
        setLoading(false);
      }
    };

    if (!authLoading) {
      fetchHistory();
    }
  }, [authLoading]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[var(--ivory)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full border-4 border-[var(--columbia-blue)] border-t-transparent animate-spin" />
          <p className="text-[var(--ink-secondary)]">Loading upload history...</p>
        </div>
      </div>
    );
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <span className="px-2 py-1 text-xs rounded-full bg-[var(--success-light)] text-[var(--success)]">
            Completed
          </span>
        );
      case 'processing':
        return (
          <span className="px-2 py-1 text-xs rounded-full bg-[var(--columbia-blue-light)] text-[var(--columbia-blue)]">
            Processing
          </span>
        );
      case 'failed':
        return (
          <span className="px-2 py-1 text-xs rounded-full bg-[var(--error-light)] text-[var(--error)]">
            Failed
          </span>
        );
      default:
        return (
          <span className="px-2 py-1 text-xs rounded-full bg-gray-100 text-gray-600">
            {status}
          </span>
        );
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  };

  return (
    <main className="min-h-screen bg-[var(--ivory)]">
      {/* Subtle Background */}
      <div className="fixed inset-0 pointer-events-none gradient-mesh" />

      {/* Navigation */}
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

          <div className="hidden sm:flex items-center gap-3">
            <Link href="/devices">
              <Button variant="ghost" size="sm">Devices</Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="ghost" size="sm">Dashboard</Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <h1 className="font-display text-2xl sm:text-3xl text-[var(--ink)] mb-2">Upload History</h1>
          <p className="text-[var(--ink-secondary)] text-sm sm:text-base">
            View all your previous health data uploads and their processing status
          </p>
        </div>

        {error && (
          <Card className="mb-6 border-[var(--error)]/20 bg-[var(--error-light)]">
            <CardBody>
              <p className="text-[var(--error)]">{error}</p>
            </CardBody>
          </Card>
        )}

        {uploads.length === 0 && !error && (
          <Card>
            <CardBody className="text-center py-12">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[var(--parchment)] flex items-center justify-center">
                <svg className="w-8 h-8 text-[var(--ink-tertiary)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <h3 className="font-display text-lg text-[var(--ink)] mb-2">No uploads yet</h3>
              <p className="text-[var(--ink-secondary)] mb-4">Start uploading your health data to see your history here</p>
              <Link href="/devices">
                <Button>Upload Data</Button>
              </Link>
            </CardBody>
          </Card>
        )}

        {uploads.length > 0 && (
          <div className="space-y-4">
            {uploads.map((upload) => {
              const device = deviceNames[upload.device_type] || { name: upload.device_type, icon: '📱' };

              return (
                <Card key={upload.id} className="hover:shadow-[var(--shadow-lg)] transition-shadow">
                  <CardBody className="p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
                      <div className="flex items-start gap-3 sm:gap-4 flex-1">
                        <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg bg-[var(--parchment)] flex items-center justify-center text-xl sm:text-2xl flex-shrink-0">
                          {device.icon}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <h3 className="font-display text-sm sm:text-base text-[var(--ink)] truncate">{upload.filename}</h3>
                            {getStatusBadge(upload.status)}
                          </div>

                          <div className="flex flex-wrap items-center gap-x-2 sm:gap-x-4 gap-y-1 text-xs sm:text-sm text-[var(--ink-secondary)] mb-2">
                            <span>{device.name}</span>
                            <span className="hidden sm:inline">•</span>
                            <span>{formatFileSize(upload.file_size)}</span>
                            <span className="hidden sm:inline">•</span>
                            <span>{formatDate(upload.created_at)}</span>
                          </div>

                          {upload.status === 'completed' && (
                            <p className="text-xs sm:text-sm text-[var(--success)]">
                              {upload.records_processed?.toLocaleString() || 0} records processed
                            </p>
                          )}

                          {upload.status === 'failed' && upload.error_message && (
                            <p className="text-xs sm:text-sm text-[var(--error)]">{upload.error_message}</p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 sm:self-start">
                        {upload.status === 'completed' && (
                          <Link href={`/confirmation?uploadId=${upload.id}&device=${upload.device_type}&filename=${upload.filename}`} className="w-full sm:w-auto">
                            <Button variant="ghost" size="sm" className="w-full sm:w-auto">View Details</Button>
                          </Link>
                        )}
                      </div>
                    </div>
                  </CardBody>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
