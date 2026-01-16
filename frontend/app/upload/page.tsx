'use client';

import { useState, useCallback, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import Button from '@/components/Button';
import Card, { CardBody, CardHeader } from '@/components/Card';
import { useAuth } from '@/hooks/useAuth';
import { getAuthToken } from '@/lib/auth';

interface DeviceInstructions {
  name: string;
  logo: string;
  steps: string[];
  dataTypes: string[];
  fileFormats: string[];
  estimatedTime: string;
  notes?: string[];
  troubleshooting?: string[];
}

const deviceInstructions: Record<string, DeviceInstructions> = {
  apple: {
    name: 'Apple Health',
    logo: '/logos/applehealth-logo.webp',
    steps: [
      'Open the Health app on your iPhone (red heart icon)',
      'Tap your profile picture or initials in the top-right corner',
      'Scroll down to the bottom of the page',
      'Tap "Export All Health Data" (blue text)',
      'Confirm by tapping "Export" in the popup dialog',
      'Wait for the export to complete — this may take 1-10 minutes depending on data size',
      'When prompted, choose how to save: AirDrop to your Mac, save to Files, or email to yourself',
      'Transfer the export.zip file to your computer if needed',
      'Upload the export.zip file using the upload area below',
    ],
    dataTypes: ['Steps', 'Heart Rate', 'Sleep', 'Workouts', 'HRV', 'Blood Oxygen', 'Respiratory Rate'],
    fileFormats: ['ZIP (containing XML files)'],
    estimatedTime: '1-10 minutes for export',
    notes: [
      'The export includes ALL your health data — this cannot be filtered',
      'File size varies: typically 10MB-500MB depending on how long you\'ve used Apple Health',
      'Data from Apple Watch, iPhone sensors, and connected apps are all included',
      'Make sure you have enough storage space on your device before exporting',
    ],
    troubleshooting: [
      'If export seems stuck, try closing and reopening the Health app',
      'For very large exports (500MB+), use AirDrop or save to Files instead of email',
      'Ensure your iPhone has at least 1GB of free space',
    ],
  },
  garmin: {
    name: 'Garmin',
    logo: '/logos/garmin-logo.png',
    steps: [
      'Go to connect.garmin.com and log in with your Garmin account',
      'Click on "Activities" in the left sidebar',
      'Find and click on the activity you want to export',
      'Click the gear icon (⚙️) in the top-right corner of the activity',
      'Select "Export Original" to download the .FIT file',
      'For bulk export: Go to Account Settings → Download Your Data',
      'Request a full data export and wait for the email (can take 24-48 hours)',
      'Download the ZIP file from the email link',
      'Upload the .FIT or ZIP file below',
    ],
    dataTypes: ['Activities/Workouts', 'Heart Rate', 'Steps', 'Sleep', 'Stress', 'Body Battery'],
    fileFormats: ['FIT (single activity)', 'ZIP (bulk export)'],
    estimatedTime: 'Instant for single activities, 24-48 hours for bulk export',
    notes: [
      'Single activity exports are instant downloads',
      'Bulk export includes all historical data from your Garmin account',
      'FIT files contain the most detailed data including GPS tracks',
      'You can also export as TCX or GPX, but FIT is recommended for best data quality',
    ],
    troubleshooting: [
      'If "Export Original" is grayed out, the activity may have been manually entered',
      'For bulk export, check your spam folder if you don\'t receive the email',
      'Garmin Connect Mobile app doesn\'t support full data export — use the website',
    ],
  },
  samsung: {
    name: 'Samsung Health',
    logo: '/logos/samsung-logo.webp',
    steps: [
      'Open Samsung Health app on your phone',
      'Tap the hamburger menu (☰) or your profile icon',
      'Go to Settings (gear icon)',
      'Scroll down to "Download personal data"',
      'Tap "Download personal data"',
      'Select all data types you want to export',
      'Tap "Download" and verify with your Samsung account password',
      'Samsung will prepare your data — this can take several hours',
      'You\'ll receive an email when your data is ready (check spam folder)',
      'Click the download link in the email (valid for 2 weeks)',
      'Extract and upload the ZIP file below',
    ],
    dataTypes: ['Steps', 'Heart Rate', 'Sleep', 'Workouts', 'Stress', 'Blood Oxygen'],
    fileFormats: ['ZIP (containing JSON/CSV files)'],
    estimatedTime: '1-24 hours for data preparation',
    notes: [
      'Export link in email is only valid for 2 weeks',
      'You need a Samsung account linked to Samsung Health',
      'Data from Galaxy Watch and phone sensors are included',
      'Some older data may not be available if it was stored only on device',
    ],
    troubleshooting: [
      'If you don\'t see "Download personal data", update Samsung Health to latest version',
      'Check spam/junk folder for the download email',
      'If download link expired, you need to request a new export',
      'Galaxy Watch data syncs to Samsung Health automatically',
    ],
  },
  healthconnect: {
    name: 'Health Connect',
    logo: '/logos/googlefit-logo.png',
    steps: [
      'Open Settings app on your Android device (Android 14+)',
      'Search for "Health Connect" or navigate to: Privacy → Health Connect',
      'Alternatively, download "Health Connect by Google" from Play Store if not pre-installed',
      'Open Health Connect and tap "Data and access"',
      'Tap "Export all data" at the bottom',
      'Select which data categories to include (or select all)',
      'Choose a save location (Downloads folder recommended)',
      'Tap "Export" and wait for completion',
      'Find the exported ZIP file in your Downloads folder',
      'Transfer to computer if needed and upload below',
    ],
    dataTypes: ['Steps', 'Heart Rate', 'Sleep', 'Exercise', 'HRV', 'Blood Oxygen', 'Nutrition'],
    fileFormats: ['ZIP (containing JSON files)'],
    estimatedTime: '1-5 minutes',
    notes: [
      'Health Connect aggregates data from multiple apps (Fitbit, Samsung Health, etc.)',
      'Available on Android 14+ (or via Play Store on Android 13)',
      'Export includes data from all connected apps',
      'This is the recommended way to export health data from Android devices',
    ],
    troubleshooting: [
      'If you can\'t find Health Connect, download it from Play Store',
      'Make sure your health apps are connected to Health Connect first',
      'If export fails, try exporting smaller date ranges',
      'Some manufacturers hide Health Connect in different settings locations',
    ],
  },
  xiaomi: {
    name: 'Xiaomi Mi Fitness',
    logo: '/logos/garmin-logo.png',
    steps: [
      'Open Mi Fitness app (formerly Zepp Life/Mi Fit)',
      'Tap "Profile" tab at the bottom',
      'Tap the Settings gear icon in top-right',
      'Scroll down to "Account and Security" section',
      'Tap "Personal data export" or "Export health data"',
      'Select all data types to include',
      'Choose JSON format for best compatibility',
      'Confirm and wait for the export to complete',
      'Save the JSON file to your phone',
      'Transfer to computer and upload below',
    ],
    dataTypes: ['Steps', 'Heart Rate', 'Sleep', 'Workouts', 'Weight', 'SpO2'],
    fileFormats: ['JSON'],
    estimatedTime: '1-5 minutes',
    notes: [
      'App name has changed over time: Mi Fit → Zepp Life → Mi Fitness',
      'Data from Mi Band, Mi Watch, and smart scales included',
      'JSON format preserves the most detailed data',
      'Some features may vary by region and app version',
    ],
    troubleshooting: [
      'If you can\'t find export option, update the app to latest version',
      'Try both "Mi Fitness" and "Zepp Life" apps if one doesn\'t work',
      'Data export may require account verification',
      'Chinese version may have different menu locations',
    ],
  },
  polar: {
    name: 'Polar',
    logo: '/logos/polar-logo.png',
    steps: [
      'Go to flow.polar.com and log in with your Polar account',
      'Click on "Diary" in the top navigation',
      'Navigate to the training session you want to export',
      'Click on the session to open details',
      'Look for the "Export" button (usually top-right)',
      'Choose export format: TCX recommended for workouts',
      'For bulk export: Go to Account Settings → Export your data',
      'Request a full export and wait for email notification',
      'Download and upload the file below',
    ],
    dataTypes: ['Workouts', 'Heart Rate', 'GPS tracks', 'Sleep (select devices)', 'Recovery'],
    fileFormats: ['TCX', 'CSV', 'GPX'],
    estimatedTime: 'Instant for single sessions',
    notes: [
      'TCX format includes heart rate and GPS data',
      'CSV format is good for spreadsheet analysis',
      'GPX format is GPS-only, useful for route sharing',
      'Sleep data only available from Polar watches with sleep tracking',
    ],
    troubleshooting: [
      'Some older Polar devices may not support all export formats',
      'If export button is missing, try the desktop version of Polar Flow',
      'Bulk export may take several hours to prepare',
    ],
  },
  suunto: {
    name: 'Suunto',
    logo: '/logos/polar-logo.png',
    steps: [
      'Go to suuntoapp.com and log in with your Suunto account',
      'Navigate to your training diary or specific exercise',
      'Click on the exercise you want to export',
      'Click the three-dot menu (⋮) or "More options"',
      'Select "Export" from the dropdown',
      'Choose your preferred format: FIT, GPX, or CSV',
      'For complete data: Go to Settings → Privacy → Request your data',
      'Wait for email with download link (can take up to 30 days)',
      'Download and upload the file below',
    ],
    dataTypes: ['Workouts', 'Heart Rate', 'GPS tracks', 'Sleep', 'Recovery', 'Training Load'],
    fileFormats: ['FIT', 'GPX', 'CSV', 'ZIP (bulk export)'],
    estimatedTime: 'Instant for single activities, up to 30 days for bulk export',
    notes: [
      'FIT format preserves the most workout detail',
      'GPX is useful for sharing routes on other platforms',
      'The Suunto app on mobile also supports individual exports',
      'Older Movescount data may need to be migrated to Suunto app first',
    ],
    troubleshooting: [
      'If you have old Movescount data, migrate it to Suunto app first',
      'Export options vary by device model',
      'For GDPR data request, check spam folder for the email',
      'Mobile app export may have fewer format options than web',
    ],
  },
};

function UploadContent() {
  const { loading: authLoading } = useAuth(true); // Require authentication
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
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      xhr.open('POST', `${apiUrl}/api/v1/upload`);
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
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        {/* Header */}
        <div className="mb-6 sm:mb-8">
          <Link
            href="/devices"
            className="inline-flex items-center gap-2 text-[var(--ink-tertiary)] hover:text-[var(--columbia-blue)] transition-colors mb-4 sm:mb-5 group text-sm"
          >
            <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Devices
          </Link>

          <div className="flex items-center gap-3 sm:gap-4">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-[var(--linen)] flex items-center justify-center overflow-hidden p-1.5 sm:p-2 flex-shrink-0">
              <Image
                src={device.logo}
                alt={device.name}
                width={56}
                height={56}
                className="object-contain w-full h-full"
              />
            </div>
            <div>
              <h1 className="font-display text-xl sm:text-2xl md:text-3xl text-[var(--ink)]">
                Upload {device.name} Data
              </h1>
              <p className="text-[var(--ink-tertiary)] text-xs sm:text-sm mt-0.5">
                Follow the instructions to export and upload your health data
              </p>
            </div>
          </div>
        </div>

        {/* Quick Info Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
          <div className="bg-white rounded-lg border border-[var(--border-light)] p-3 text-center">
            <div className="text-lg mb-1">⏱️</div>
            <div className="text-xs text-[var(--ink-tertiary)]">Export Time</div>
            <div className="text-sm font-medium text-[var(--ink)]">{device.estimatedTime.split(' ')[0]}</div>
          </div>
          <div className="bg-white rounded-lg border border-[var(--border-light)] p-3 text-center">
            <div className="text-lg mb-1">📁</div>
            <div className="text-xs text-[var(--ink-tertiary)]">File Type</div>
            <div className="text-sm font-medium text-[var(--ink)]">{device.fileFormats[0].split(' ')[0]}</div>
          </div>
          <div className="bg-white rounded-lg border border-[var(--border-light)] p-3 text-center">
            <div className="text-lg mb-1">📊</div>
            <div className="text-xs text-[var(--ink-tertiary)]">Data Types</div>
            <div className="text-sm font-medium text-[var(--ink)]">{device.dataTypes.length} types</div>
          </div>
          <div className="bg-white rounded-lg border border-[var(--border-light)] p-3 text-center">
            <div className="text-lg mb-1">✅</div>
            <div className="text-xs text-[var(--ink-tertiary)]">Steps</div>
            <div className="text-sm font-medium text-[var(--ink)]">{device.steps.length} easy steps</div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Instructions */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[var(--burgundy-pale)] flex items-center justify-center">
                    <svg className="w-4 h-4 text-[var(--burgundy)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="font-display text-lg text-[var(--ink)]">How to Export Your Data</h2>
                    <p className="text-xs text-[var(--ink-tertiary)]">Follow these steps on your device</p>
                  </div>
                </div>
              </CardHeader>
              <CardBody className="p-5">
                <ol className="space-y-4">
                  {device.steps.map((step, index) => (
                    <li key={index} className="flex gap-3">
                      <span className="flex-shrink-0 w-7 h-7 rounded-full bg-[var(--columbia-blue)] text-white flex items-center justify-center text-sm font-semibold shadow-sm">
                        {index + 1}
                      </span>
                      <div className="pt-0.5">
                        <span className="text-[var(--ink)] text-sm leading-relaxed">{step}</span>
                      </div>
                    </li>
                  ))}
                </ol>

                {/* Estimated Time */}
                <div className="mt-5 p-3 rounded-lg bg-[var(--columbia-blue)]/5 border border-[var(--columbia-blue)]/20">
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <p className="text-[var(--ink-secondary)] text-sm">
                      <span className="font-medium text-[var(--columbia-blue)]">Estimated time:</span> {device.estimatedTime}
                    </p>
                  </div>
                </div>
              </CardBody>
            </Card>

            {/* What Data We'll Collect */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[var(--success-light)] flex items-center justify-center">
                    <svg className="w-4 h-4 text-[var(--success)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h2 className="font-display text-lg text-[var(--ink)]">Data We&apos;ll Collect</h2>
                </div>
              </CardHeader>
              <CardBody className="p-5">
                <div className="flex flex-wrap gap-2">
                  {device.dataTypes.map((dataType, index) => (
                    <span
                      key={index}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[var(--parchment)] text-[var(--ink-secondary)] text-sm border border-[var(--border-light)]"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--columbia-blue)]" />
                      {dataType}
                    </span>
                  ))}
                </div>
                <p className="text-xs text-[var(--ink-tertiary)] mt-3">
                  Your data is encrypted and stored securely. Only the research team can access it.
                </p>
              </CardBody>
            </Card>

            {/* Important Notes */}
            {device.notes && device.notes.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[var(--gold-pale)] flex items-center justify-center">
                      <svg className="w-4 h-4 text-[var(--gold)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <h2 className="font-display text-lg text-[var(--ink)]">Good to Know</h2>
                  </div>
                </CardHeader>
                <CardBody className="p-5">
                  <ul className="space-y-3">
                    {device.notes.map((note, index) => (
                      <li key={index} className="flex gap-3">
                        <span className="flex-shrink-0 w-5 h-5 rounded-full bg-[var(--gold-pale)] flex items-center justify-center text-[var(--gold)] text-xs">
                          !
                        </span>
                        <span className="text-[var(--ink-secondary)] text-sm">{note}</span>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}

            {/* Troubleshooting */}
            {device.troubleshooting && device.troubleshooting.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[var(--error-light)] flex items-center justify-center">
                      <svg className="w-4 h-4 text-[var(--error)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l-12.728 12.728m0-12.728l12.728 12.728" />
                      </svg>
                    </div>
                    <h2 className="font-display text-lg text-[var(--ink)]">Having Trouble?</h2>
                  </div>
                </CardHeader>
                <CardBody className="p-5">
                  <ul className="space-y-3">
                    {device.troubleshooting.map((tip, index) => (
                      <li key={index} className="flex gap-3">
                        <svg className="w-4 h-4 text-[var(--columbia-blue)] flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                        <span className="text-[var(--ink-secondary)] text-sm">{tip}</span>
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            )}
          </div>

          {/* Upload Area - Sticky on desktop */}
          <div className="lg:sticky lg:top-6 lg:self-start">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center">
                    <svg className="w-4 h-4 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="font-display text-lg text-[var(--ink)]">Upload Your File</h2>
                    <p className="text-xs text-[var(--ink-tertiary)]">Once you have the exported file ready</p>
                  </div>
                </div>
              </CardHeader>
              <CardBody className="p-5">
                {/* Accepted file formats info */}
                <div className="mb-4 p-3 rounded-lg bg-[var(--parchment)] border border-[var(--border-light)]">
                  <p className="text-xs text-[var(--ink-secondary)] mb-2 font-medium">Accepted file formats for {device.name}:</p>
                  <div className="flex flex-wrap gap-1.5">
                    {device.fileFormats.map((format, index) => (
                      <span key={index} className="px-2 py-0.5 rounded bg-white text-xs text-[var(--ink-secondary)] border border-[var(--border-light)]">
                        {format}
                      </span>
                    ))}
                  </div>
                </div>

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
                      <p className="text-[var(--ink-tertiary)] text-sm mb-4">or click to browse</p>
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
                        Choose File
                      </Button>
                      <p className="text-xs text-[var(--ink-muted)] mt-4">
                        Maximum file size: 100MB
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
