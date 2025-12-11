'use client';

import { useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Button from '@/components/Button';
import Card, { CardBody, CardHeader } from '@/components/Card';
import Container from '@/components/Container';

const deviceInstructions: Record<string, string[]> = {
  apple: [
    'Open the Health app on your iPhone',
    'Tap your profile picture in the top right',
    'Scroll down and tap "Export All Health Data"',
    'Wait for the export to complete (may take 1-5 minutes)',
    'Save the export.zip file and upload it below',
  ],
  garmin: [
    'Log into Garmin Connect (web or app)',
    'Navigate to Activities',
    'Select the activity you want to export',
    'Click the gear icon → Export Original',
    'Download the .FIT file and upload it below',
  ],
  samsung: [
    'Open Samsung Health app',
    'Tap Profile → Settings (gear icon)',
    'Scroll to "Download personal data"',
    'Tap "Request download" and wait for email',
    'Download the ZIP file from email and upload below',
  ],
  healthconnect: [
    'Open Settings on your Android device',
    'Navigate to Security & privacy → Health Connect',
    'Tap "Data and access" → "Export data"',
    'Select data types and tap "Export"',
    'Upload the exported file below',
  ],
  xiaomi: [
    'Open Mi Fitness app',
    'Tap Profile → Settings',
    'Scroll to "Data privacy"',
    'Tap "Export health data"',
    'Choose JSON format and upload below',
  ],
};

export default function UploadPage() {
  const searchParams = useSearchParams();
  const deviceId = searchParams.get('device') || '';
  const deviceName = deviceId.charAt(0).toUpperCase() + deviceId.slice(1);

  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const validateFile = (file: File): string | null => {
    const maxSize = 100 * 1024 * 1024; // 100MB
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

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    setError('');

    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      const validationError = validateFile(droppedFile);
      if (validationError) {
        setError(validationError);
        return;
      }
      setFile(droppedFile);
    }
  }, []);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      const validationError = validateFile(selectedFile);
      if (validationError) {
        setError(validationError);
        return;
      }
      setFile(selectedFile);
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setIsUploading(true);
    setUploadProgress(0);

    // Simulate upload progress
    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          return 100;
        }
        return prev + 10;
      });
    }, 200);

    // TODO: Implement actual upload logic
    setTimeout(() => {
      clearInterval(interval);
      setUploadProgress(100);
      setIsUploading(false);
      // Redirect to confirmation page
      window.location.href = `/confirmation?device=${deviceId}&filename=${file.name}`;
    }, 2500);
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50 to-white py-12">
      <Container maxWidth="lg">
        <div className="mb-8">
          <Link href="/devices" className="inline-block mb-4 text-blue-600 hover:underline">
            ← Back to Devices
          </Link>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Upload {deviceName} Data
          </h1>
          <p className="text-gray-600">
            Follow the instructions below to export and upload your health data
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          {/* Instructions */}
          <Card>
            <CardHeader>
              <h2 className="text-xl font-semibold">Export Instructions</h2>
            </CardHeader>
            <CardBody>
              {deviceInstructions[deviceId] ? (
                <ol className="space-y-3">
                  {deviceInstructions[deviceId].map((instruction, index) => (
                    <li key={index} className="flex gap-3">
                      <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm font-semibold">
                        {index + 1}
                      </span>
                      <span className="text-gray-700">{instruction}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-gray-600">
                  Generic export instructions for {deviceName}. Please refer to your device's
                  documentation for specific steps.
                </p>
              )}

              <div className="mt-6 p-4 bg-yellow-50 rounded-lg">
                <p className="text-sm text-gray-700">
                  <strong>Note:</strong> Exports can be large (50MB+) and may take several minutes.
                  Keep the app open until the export completes.
                </p>
              </div>
            </CardBody>
          </Card>

          {/* Upload Area */}
          <Card>
            <CardHeader>
              <h2 className="text-xl font-semibold">Upload File</h2>
            </CardHeader>
            <CardBody>
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
                  isDragging
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-300 hover:border-gray-400'
                }`}
              >
                {!file ? (
                  <>
                    <div className="text-5xl mb-4">📁</div>
                    <p className="text-lg font-medium text-gray-900 mb-2">
                      Drag and drop your file here
                    </p>
                    <p className="text-sm text-gray-600 mb-4">or</p>
                    <label className="inline-block">
                      <input
                        type="file"
                        onChange={handleFileSelect}
                        accept=".zip,.fit,.csv,.xml,.tcx,.gpx,.json"
                        className="hidden"
                      />
                      <Button variant="outline">Browse Files</Button>
                    </label>
                    <p className="text-xs text-gray-500 mt-4">
                      Supported: ZIP, FIT, CSV, XML, TCX, GPX (Max 100MB)
                    </p>
                  </>
                ) : (
                  <>
                    <div className="text-5xl mb-4">✅</div>
                    <p className="text-lg font-medium text-gray-900 mb-1">{file.name}</p>
                    <p className="text-sm text-gray-600 mb-4">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setFile(null)}
                      disabled={isUploading}
                    >
                      Remove File
                    </Button>
                  </>
                )}
              </div>

              {error && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                  {error}
                </div>
              )}

              {isUploading && (
                <div className="mt-6">
                  <div className="flex justify-between text-sm mb-2">
                    <span className="text-gray-700">Uploading...</span>
                    <span className="text-gray-900 font-medium">{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                      style={{ width: `${uploadProgress}%` }}
                    ></div>
                  </div>
                </div>
              )}

              <Button
                className="w-full mt-6"
                size="lg"
                onClick={handleUpload}
                disabled={!file || isUploading}
              >
                {isUploading ? 'Uploading...' : 'Upload & Process'}
              </Button>
            </CardBody>
          </Card>
        </div>

        {/* Additional Info */}
        <div className="mt-8 grid md:grid-cols-3 gap-6">
          <div className="p-6 bg-white rounded-lg border border-gray-200">
            <div className="text-3xl mb-2">🔒</div>
            <h3 className="font-semibold mb-1">Secure</h3>
            <p className="text-sm text-gray-600">
              Files are encrypted during upload and at rest
            </p>
          </div>
          <div className="p-6 bg-white rounded-lg border border-gray-200">
            <div className="text-3xl mb-2">⚡</div>
            <h3 className="font-semibold mb-1">Fast Processing</h3>
            <p className="text-sm text-gray-600">
              Most files process in under 1 minute
            </p>
          </div>
          <div className="p-6 bg-white rounded-lg border border-gray-200">
            <div className="text-3xl mb-2">💾</div>
            <h3 className="font-semibold mb-1">Kept Safe</h3>
            <p className="text-sm text-gray-600">
              Original files stored for 90 days for re-processing
            </p>
          </div>
        </div>
      </Container>
    </main>
  );
}
