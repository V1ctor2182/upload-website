'use client';

import { useState } from 'react';
import Link from 'next/link';
import Button from '@/components/Button';
import Card, { CardBody, CardHeader } from '@/components/Card';
import Container from '@/components/Container';

const oauthDevices = [
  { id: 'fitbit', name: 'Fitbit', icon: '⌚', color: 'bg-teal-100' },
  { id: 'oura', name: 'Oura Ring', icon: '💍', color: 'bg-purple-100' },
  { id: 'whoop', name: 'WHOOP', icon: '⌚', color: 'bg-red-100' },
  { id: 'googlefit', name: 'Google Fit', icon: '📱', color: 'bg-green-100' },
];

const uploadDevices = [
  { id: 'apple', name: 'Apple Health', icon: '🍎', format: 'ZIP (XML)' },
  { id: 'healthconnect', name: 'Health Connect', icon: '🤖', format: 'ZIP (JSON)' },
  { id: 'garmin', name: 'Garmin', icon: '⌚', format: '.FIT files' },
  { id: 'samsung', name: 'Samsung Health', icon: '📱', format: 'ZIP (CSV)' },
  { id: 'xiaomi', name: 'Xiaomi Mi Fitness', icon: '⌚', format: 'JSON/CSV' },
  { id: 'polar', name: 'Polar', icon: '⌚', format: 'TCX/CSV' },
  { id: 'suunto', name: 'Suunto', icon: '⌚', format: 'GPX/CSV' },
];

export default function DevicesPage() {
  const [selectedTab, setSelectedTab] = useState<'oauth' | 'upload'>('oauth');

  return (
    <main className="min-h-screen bg-gradient-to-b from-blue-50 to-white py-12">
      <Container>
        {/* Header */}
        <div className="text-center mb-12">
          <Link href="/" className="inline-block mb-6 text-blue-600 hover:underline">
            ← Back to Home
          </Link>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">
            Connect Your Devices
          </h1>
          <p className="text-xl text-gray-600 max-w-2xl mx-auto">
            Choose your wearable device or health platform to start collecting data
          </p>
        </div>

        {/* Tabs */}
        <div className="flex justify-center mb-8">
          <div className="inline-flex rounded-lg border border-gray-200 p-1 bg-white">
            <button
              onClick={() => setSelectedTab('oauth')}
              className={`px-6 py-2 rounded-md transition-colors ${
                selectedTab === 'oauth'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              OAuth Connect
            </button>
            <button
              onClick={() => setSelectedTab('upload')}
              className={`px-6 py-2 rounded-md transition-colors ${
                selectedTab === 'upload'
                  ? 'bg-blue-600 text-white'
                  : 'text-gray-600 hover:bg-gray-100'
              }`}
            >
              Manual Upload
            </button>
          </div>
        </div>

        {/* OAuth Devices */}
        {selectedTab === 'oauth' && (
          <div>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Automatic Sync (OAuth)
              </h2>
              <p className="text-gray-600">
                Connect once and your data will sync automatically
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
              {oauthDevices.map((device) => (
                <Card key={device.id} hover className="cursor-pointer">
                  <CardHeader className={`${device.color} border-b-0`}>
                    <div className="text-5xl text-center">{device.icon}</div>
                  </CardHeader>
                  <CardBody className="text-center">
                    <h3 className="font-semibold text-lg mb-2">{device.name}</h3>
                    <p className="text-sm text-gray-600 mb-4">OAuth 2.0</p>
                    <Button className="w-full">Connect</Button>
                  </CardBody>
                </Card>
              ))}
            </div>

            <div className="mt-8 p-6 bg-blue-50 rounded-lg">
              <h3 className="font-semibold text-lg mb-2">How OAuth Works</h3>
              <ol className="list-decimal list-inside space-y-2 text-gray-700">
                <li>Click "Connect" on your device</li>
                <li>You'll be redirected to authorize access</li>
                <li>We'll automatically fetch your last 30 days of data</li>
                <li>Data will sync continuously</li>
              </ol>
            </div>
          </div>
        )}

        {/* Manual Upload Devices */}
        {selectedTab === 'upload' && (
          <div>
            <div className="mb-6">
              <h2 className="text-2xl font-bold text-gray-900 mb-2">
                Manual Data Upload
              </h2>
              <p className="text-gray-600">
                Export your data from the app and upload it here
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {uploadDevices.map((device) => (
                <Card key={device.id} hover>
                  <CardBody>
                    <div className="flex items-start gap-4">
                      <div className="text-4xl">{device.icon}</div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-lg mb-1">{device.name}</h3>
                        <p className="text-sm text-gray-600 mb-3">{device.format}</p>
                        <Link href={`/upload?device=${device.id}`}>
                          <Button variant="outline" size="sm" className="w-full">
                            Upload Data
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              ))}
            </div>

            <div className="mt-8 grid md:grid-cols-2 gap-6">
              <div className="p-6 bg-green-50 rounded-lg">
                <h3 className="font-semibold text-lg mb-2">Export Instructions</h3>
                <p className="text-gray-700 text-sm">
                  Each device has a different export process. After selecting a device,
                  we'll provide step-by-step instructions on how to export your data.
                </p>
              </div>
              <div className="p-6 bg-yellow-50 rounded-lg">
                <h3 className="font-semibold text-lg mb-2">File Formats</h3>
                <p className="text-gray-700 text-sm">
                  We support ZIP, FIT, CSV, XML, TCX, and GPX files. File size limit is 100MB.
                  Processing typically takes less than 1 minute.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Call to Action */}
        <div className="mt-12 text-center p-8 bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg text-white">
          <h2 className="text-2xl font-bold mb-2">Need Help?</h2>
          <p className="mb-4">
            Check our documentation for detailed export instructions for each device
          </p>
          <Button className="bg-white text-blue-600 hover:bg-gray-100">
            View Documentation
          </Button>
        </div>
      </Container>
    </main>
  );
}
