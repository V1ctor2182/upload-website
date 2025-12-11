'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Button from '@/components/Button';
import Card, { CardBody } from '@/components/Card';
import Container from '@/components/Container';

export default function ConfirmationPage() {
  const searchParams = useSearchParams();
  const device = searchParams.get('device') || 'device';
  const filename = searchParams.get('filename') || 'export.zip';
  const deviceName = device.charAt(0).toUpperCase() + device.slice(1);

  // Mock data - in real app this would come from API
  const mockData = {
    totalRecords: 15420,
    breakdown: {
      'Heart Rate': 8640,
      'Sleep Sessions': 30,
      'Steps': 720,
      'Workouts': 15,
      'HRV': 15,
    },
    dateRange: {
      start: '2024-11-10',
      end: '2025-12-10',
    },
  };

  return (
    <main className="min-h-screen bg-gradient-to-b from-green-50 to-white py-12">
      <Container maxWidth="lg">
        {/* Success Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-green-100 rounded-full mb-4">
            <svg
              className="w-10 h-10 text-green-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-2">
            Upload Successful!
          </h1>
          <p className="text-xl text-gray-600">
            Your {deviceName} data has been processed and is ready to view
          </p>
        </div>

        {/* Upload Summary */}
        <Card className="mb-8">
          <CardBody className="p-8">
            <h2 className="text-2xl font-semibold mb-6">Upload Summary</h2>

            <div className="grid md:grid-cols-2 gap-6 mb-6">
              <div>
                <p className="text-sm text-gray-600 mb-1">Device</p>
                <p className="text-lg font-semibold">{deviceName}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">File</p>
                <p className="text-lg font-semibold">{filename}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Date Range</p>
                <p className="text-lg font-semibold">
                  {mockData.dateRange.start} to {mockData.dateRange.end}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600 mb-1">Total Records</p>
                <p className="text-lg font-semibold">
                  {mockData.totalRecords.toLocaleString()}
                </p>
              </div>
            </div>

            {/* Data Breakdown */}
            <div className="border-t border-gray-200 pt-6">
              <h3 className="font-semibold mb-4">Data Categories</h3>
              <div className="space-y-3">
                {Object.entries(mockData.breakdown).map(([category, count]) => (
                  <div key={category} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-2 h-2 bg-blue-600 rounded-full"></div>
                      <span className="text-gray-700">{category}</span>
                    </div>
                    <span className="font-semibold text-gray-900">
                      {count.toLocaleString()} records
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </CardBody>
        </Card>

        {/* Next Steps */}
        <div className="grid md:grid-cols-2 gap-6 mb-8">
          <Card>
            <CardBody className="p-6">
              <div className="text-4xl mb-3">📊</div>
              <h3 className="text-xl font-semibold mb-2">View Your Dashboard</h3>
              <p className="text-gray-600 mb-4">
                See visualizations of your health data with charts and insights
              </p>
              <Link href="/dashboard">
                <Button className="w-full">Go to Dashboard</Button>
              </Link>
            </CardBody>
          </Card>

          <Card>
            <CardBody className="p-6">
              <div className="text-4xl mb-3">➕</div>
              <h3 className="text-xl font-semibold mb-2">Add More Devices</h3>
              <p className="text-gray-600 mb-4">
                Connect additional wearables to get a complete picture of your health
              </p>
              <Link href="/devices">
                <Button variant="outline" className="w-full">
                  Add Another Device
                </Button>
              </Link>
            </CardBody>
          </Card>
        </div>

        {/* Additional Information */}
        <div className="bg-blue-50 rounded-lg p-6">
          <h3 className="font-semibold text-lg mb-3">What Happens Next?</h3>
          <ul className="space-y-2 text-gray-700">
            <li className="flex gap-2">
              <span className="text-blue-600">•</span>
              <span>Your data is now stored securely in our database</span>
            </li>
            <li className="flex gap-2">
              <span className="text-blue-600">•</span>
              <span>The original file is kept for 90 days for re-processing if needed</span>
            </li>
            <li className="flex gap-2">
              <span className="text-blue-600">•</span>
              <span>You can export your data as CSV anytime from the dashboard</span>
            </li>
            <li className="flex gap-2">
              <span className="text-blue-600">•</span>
              <span>Upload new data anytime to keep your records up to date</span>
            </li>
          </ul>
        </div>

        {/* Footer Actions */}
        <div className="mt-8 text-center">
          <Link href="/" className="text-blue-600 hover:underline">
            ← Back to Home
          </Link>
        </div>
      </Container>
    </main>
  );
}
