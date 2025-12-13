'use client';

import { useState, useCallback, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import Button from '@/components/Button';
import Card, { CardBody, CardHeader } from '@/components/Card';
import { useAuth } from '@/hooks/useAuth';
import { getAuthToken } from '@/lib/auth';

const deviceInstructions: Record<string, { name: string; logo: string; steps: string[] }> = {
  apple: {
    name: 'Apple Health',
    logo: '/logos/applehealth-logo.webp',
    steps: [
      'Open the Health app on your iPhone',
      'Tap your profile picture in the top right',
      'Scroll down and tap "Export All Health Data"',
      'Wait for the export to complete (may take 1-5 minutes)',
      'Save the export.zip file and upload it below',
    ],
  },
  garmin: {
    name: 'Garmin',
    logo: '/logos/garmin-logo.png',
    steps: [
      'Log into Garmin Connect (web or app)',
      'Navigate to Activities',
      'Select the activity you want to export',
      'Click the gear icon → Export Original',
      'Download the .FIT file and upload it below',
    ],
  },
  samsung: {
    name: 'Samsung Health',
    logo: '/logos/samsung-logo.webp',
    steps: [
      'Open Samsung Health app',
      'Tap Profile → Settings (gear icon)',
      'Scroll to "Download personal data"',
      'Tap "Request download" and wait for email',
      'Download the ZIP file from email and upload below',
    ],
  },
  healthconnect: {
    name: 'Health Connect',
    logo: '/logos/googlefit-logo.png',
    steps: [
      'Open Settings on your Android device',
      'Navigate to Security & privacy → Health Connect',
      'Tap "Data and access" → "Export data"',
      'Select data types and tap "Export"',
      'Upload the exported file below',
    ],
  },
  xiaomi: {
    name: 'Xiaomi Mi Fitness',
    logo: '/logos/garmin-logo.png',
    steps: [
      'Open Mi Fitness app',
      'Tap Profile → Settings',
      'Scroll to "Data privacy"',
      'Tap "Export health data"',
      'Choose JSON format and upload below',
    ],
  },
  polar: {
    name: 'Polar',
    logo: '/logos/polar-logo.png',
    steps: [
      'Log into Polar Flow web',
      'Go to your activity diary',
      'Select the session to export',
      'Click Export → TCX or CSV',
      'Upload the file below',
    ],
  },
  suunto: {
    name: 'Suunto',
    logo: '/logos/polar-logo.png',
    steps: [
      'Open Suunto app or web',
      'Navigate to your exercise',
      'Select Export option',
      'Choose GPX or CSV format',
      'Upload the file below',
    ],
  },
};

function UploadContent() {
  const { user, loading: authLoading } = useAuth(true); // Require authentication
  const searchParams = useSearchParams();
  const deviceId = searchParams.get('device') || 'apple';
  const device = deviceInstructions[deviceId] || deviceInstructions.apple;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  // Helper function for file validation
  const validateFile = (file: File): string | null => {
    const maxSize = 100 * 1024 * 1024;
    const allowedTypes = ['.zip', '.fit', '.csv', '.xml', '.tcx', '.gpx', '.json'];
    const fileExt = '.' + file.name.split('.').pop()?.toLowerCase();

    if (file.size > maxSize) {
      return 'File size exceeds 100MB limit';
    }

    if (!allowedTypes.includes(fileExt)) {
      return `Invalid file type. Allowed: ${allowedTypes.join(', ')}`;
    }

    return null;
  };

  // All hooks must be called before any conditional returns
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    setError('');

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      const validationError = validateFile(droppedFile);
      if (validationError) {
        setError(validationError);
        // Clear input so same file can be selected again after fixing the error
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        return;
      }
      setFile(droppedFile);
    }
  }, []);

  // Show loading while checking authentication
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[var(--ivory)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full border-4 border-[var(--columbia-blue)] border-t-transparent animate-spin" />
          <p className="text-[var(--ink-secondary)]">Verifying authentication...</p>
        </div>
      </div>
    );
  }

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const validationError = validateFile(selectedFile);
      if (validationError) {
        setError(validationError);
        // Clear input so same file can be selected again after fixing the error
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleRemoveFile = () => {
    setFile(null);
    setError('');
    // Clear the file input so the same file can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsUploading(true);
    setUploadProgress(0);
    setError('');

    try {
      const token = getAuthToken();
      if (!token) {
        setError('Authentication required. Please log in.');
        setIsUploading(false);
        return;
      }

      // Create FormData
      const formData = new FormData();
      formData.append('file', file);
      formData.append('device_type', deviceId);

      // Upload to backend
      const xhr = new XMLHttpRequest();

      // Track upload progress
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const percentComplete = (e.loaded / e.total) * 100;
          setUploadProgress(Math.round(percentComplete));
        }
      });

      // Handle completion
      xhr.addEventListener('load', () => {
        if (xhr.status === 200 || xhr.status === 201 || xhr.status === 202) {
          const response = JSON.parse(xhr.responseText);
          setUploadProgress(100);
          setIsUploading(false);

          // Redirect to confirmation
          setTimeout(() => {
            window.location.href = `/confirmation?device=${deviceId}&filename=${file.name}&uploadId=${response.data?.upload_id || ''}`;
          }, 500);
        } else {
          const errorData = JSON.parse(xhr.responseText);
          setError(errorData.error?.message || 'Upload failed. Please try again.');
          setIsUploading(false);
          // Clear the file input so user can retry with the same file
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }
        }
      });

      // Handle errors
      xhr.addEventListener('error', () => {
        setError('Network error. Please check your connection and try again.');
        setIsUploading(false);
        // Clear the file input so user can retry with the same file
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      });

      xhr.addEventListener('abort', () => {
        setError('Upload cancelled.');
        setIsUploading(false);
        // Clear the file input so user can retry with the same file
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      });

      // Send request
      xhr.open('POST', 'http://localhost:3001/api/v1/upload');
      xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.send(formData);
    } catch (err) {
      console.error('Upload error:', err);
      setError('An unexpected error occurred. Please try again.');
      setIsUploading(false);
      // Clear the file input so user can retry with the same file
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  return (
    <main className="min-h-screen bg-[var(--ivory)]">
      {/* Subtle Background */}
      <div className="fixed inset-0 pointer-events-none gradient-mesh" />

      {/* Navigation */}
      <nav className="relative z-10 border-b border-[var(--border-light)] bg-white/90 backdrop-blur-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-lg overflow-hidden shadow-[var(--shadow-md)] group-hover:shadow-[var(--shadow-lg)] transition-shadow">
              <Image
                src="/logos/sea-logo.jpg"
                alt="SEA Lab"
                width={40}
                height={40}
                className="object-cover w-full h-full"
              />
            </div>
            <div className="flex flex-col">
              <span className="font-display text-lg text-[var(--ink)] leading-tight">SEA Lab</span>
              <span className="text-[11px] text-[var(--ink-tertiary)] tracking-wide">Columbia University</span>
            </div>
          </Link>
        </div>
      </nav>

      {/* Content */}
      <div className="relative z-10 max-w-5xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/devices"
            className="inline-flex items-center gap-2 text-[var(--ink-tertiary)] hover:text-[var(--columbia-blue)] transition-colors mb-5 group text-sm"
          >
            <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Devices
          </Link>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-lg bg-[var(--linen)] flex items-center justify-center overflow-hidden p-2">
              <Image
                src={device.logo}
                alt={device.name}
                width={56}
                height={56}
                className="object-contain w-full h-full"
              />
            </div>
            <div>
              <h1 className="font-display text-2xl md:text-3xl text-[var(--ink)]">
                Upload {device.name} Data
              </h1>
              <p className="text-[var(--ink-tertiary)] text-sm mt-0.5">
                Follow the instructions to export and upload your health data
              </p>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Instructions */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[var(--burgundy-pale)] flex items-center justify-center">
                  <svg className="w-4 h-4 text-[var(--burgundy)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                  </svg>
                </div>
                <h2 className="font-display text-lg text-[var(--ink)]">Export Instructions</h2>
              </div>
            </CardHeader>
            <CardBody className="p-5">
              <ol className="space-y-3">
                {device.steps.map((step, index) => (
                  <li key={index} className="flex gap-3">
                    <span className="flex-shrink-0 w-6 h-6 rounded-full bg-[var(--columbia-blue)] text-white flex items-center justify-center text-xs font-semibold">
                      {index + 1}
                    </span>
                    <span className="text-[var(--ink-secondary)] text-sm pt-0.5">{step}</span>
                  </li>
                ))}
              </ol>

              <div className="mt-5 p-3 rounded-lg bg-[var(--gold-pale)] border border-[var(--gold)]/20">
                <div className="flex items-start gap-2">
                  <span className="text-base">💡</span>
                  <p className="text-[var(--ink-secondary)] text-sm">
                    <span className="text-[var(--gold)] font-semibold">Tip:</span> Exports can be large (50MB+) and may take several minutes. Keep the app open until complete.
                  </p>
                </div>
              </div>
            </CardBody>
          </Card>

          {/* Upload Area */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center">
                  <svg className="w-4 h-4 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                  </svg>
                </div>
                <h2 className="font-display text-lg text-[var(--ink)]">Upload File</h2>
              </div>
            </CardHeader>
            <CardBody className="p-5">
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`
                  relative border-2 border-dashed rounded-lg p-8 text-center transition-all duration-200
                  ${isDragging
                    ? 'border-[var(--columbia-blue)] bg-[var(--columbia-blue)]/5'
                    : 'border-[var(--border-medium)] hover:border-[var(--border-dark)] bg-[var(--parchment)]/50'
                  }
                `}
              >
                {!file ? (
                  <>
                    <div className="w-16 h-16 mx-auto mb-4 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center">
                      <svg className="w-8 h-8 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                      </svg>
                    </div>
                    <p className="font-display text-[var(--ink)] mb-1">
                      Drag and drop your file here
                    </p>
                    <p className="text-[var(--ink-tertiary)] text-sm mb-4">or</p>
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={handleFileSelect}
                      accept=".zip,.fit,.csv,.xml,.tcx,.gpx,.json"
                      className="hidden"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      Browse Files
                    </Button>
                    <p className="text-xs text-[var(--ink-muted)] mt-4">
                      ZIP, FIT, CSV, XML, TCX, GPX, JSON (Max 100MB)
                    </p>
                  </>
                ) : (
                  <>
                    <div className="w-16 h-16 mx-auto mb-4 rounded-lg bg-[var(--success-light)] flex items-center justify-center">
                      <svg className="w-8 h-8 text-[var(--success)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <p className="font-display text-[var(--ink)] mb-0.5">{file.name}</p>
                    <p className="text-[var(--ink-tertiary)] text-sm mb-3">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleRemoveFile}
                      disabled={isUploading}
                    >
                      Remove File
                    </Button>
                  </>
                )}
              </div>

              {error && (
                <div className="mt-4 p-3 rounded-lg bg-[var(--error-light)] border border-[var(--error)]/20 text-[var(--error)] text-sm flex items-center gap-2">
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {error}
                </div>
              )}

              {isUploading && (
                <div className="mt-5">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-[var(--ink-secondary)]">Uploading...</span>
                    <span className="text-[var(--columbia-blue)] font-semibold">{uploadProgress}%</span>
                  </div>
                  <div className="h-1.5 bg-[var(--stone)] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--columbia-blue)] rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <Button
                className="w-full mt-5"
                size="lg"
                onClick={handleUpload}
                disabled={!file || isUploading}
              >
                {isUploading ? 'Processing...' : 'Upload & Process'}
              </Button>
            </CardBody>
          </Card>
        </div>

        {/* Trust Badges */}
        <div className="mt-8 grid md:grid-cols-3 gap-4">
          {[
            { icon: '🔐', title: 'Encrypted', desc: 'AES-256 during transfer and at rest' },
            { icon: '⚡', title: 'Fast', desc: 'Processing in under 1 minute' },
            { icon: '📋', title: 'IRB Approved', desc: 'Columbia University protocols' },
          ].map((item) => (
            <div
              key={item.title}
              className="flex items-center gap-3 p-4 rounded-lg border border-[var(--border-light)] bg-white"
            >
              <span className="text-xl">{item.icon}</span>
              <div>
                <h3 className="font-display text-[var(--ink)] text-sm">{item.title}</h3>
                <p className="text-[var(--ink-tertiary)] text-xs">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

export default function UploadPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--ivory)] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-[var(--columbia-blue)] border-t-transparent animate-spin" />
      </div>
    }>
      <UploadContent />
    </Suspense>
  );
}
