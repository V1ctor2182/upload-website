'use client';

import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import Button from '@/components/Button';
import Card, { CardBody } from '@/components/Card';
import { getAuthToken, redirectToLogin, isAuthenticated, removeAuthToken } from '@/lib/auth';

const oauthDevices = [
  { id: 'fitbit', name: 'Fitbit', logo: '/logos/fitbit-logo.jpg', desc: 'Trackers, Sense, Versa, Charge' },
  { id: 'oura', name: 'Oura Ring', logo: '/logos/oura-logo.png', desc: 'Gen 2, Gen 3, Horizon' },
  { id: 'whoop', name: 'WHOOP', logo: '/logos/whoop-logo.png', desc: 'WHOOP 4.0, 3.0' },
  { id: 'googlefit', name: 'Google Fit', logo: '/logos/googlefit-logo.png', desc: 'Android ecosystem' },
];

const uploadDevices = [
  { id: 'apple', name: 'Apple Health', logo: '/logos/applehealth-logo.webp', format: 'ZIP export', accent: 'burgundy' },
  { id: 'healthconnect', name: 'Health Connect', logo: '/logos/googlefit-logo.png', format: 'JSON export', accent: 'blue' },
  { id: 'garmin', name: 'Garmin', logo: '/logos/garmin-logo.png', format: '.FIT files', accent: 'burgundy' },
  { id: 'samsung', name: 'Samsung Health', logo: '/logos/samsung-logo.webp', format: 'CSV export', accent: 'blue' },
  { id: 'xiaomi', name: 'Xiaomi Mi Fitness', logo: '/logos/garmin-logo.png', format: 'JSON/CSV', accent: 'burgundy' },
  { id: 'polar', name: 'Polar', logo: '/logos/polar-logo.png', format: 'TCX/CSV', accent: 'blue' },
  { id: 'suunto', name: 'Suunto', logo: '/logos/polar-logo.png', format: 'GPX/CSV', accent: 'burgundy' },
];

export default function DevicesPage() {
  const searchParams = useSearchParams();
  const [selectedTab, setSelectedTab] = useState<'oauth' | 'upload'>('oauth');
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [connectedDevices, setConnectedDevices] = useState<Set<string>>(new Set());
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    setIsLoggedIn(isAuthenticated());
  }, []);

  const handleSignOut = () => {
    removeAuthToken();
    setIsLoggedIn(false);
    window.location.href = '/';
  };

  // Fetch connected devices
  useEffect(() => {
    const fetchConnectedDevices = async () => {
      const token = getAuthToken();
      if (!token) {
        return;
      }

      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
        const response = await fetch(`${apiUrl}/api/v1/devices`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          const deviceTypes = new Set(data.data.map((d: { type: string }) => d.type));
          setConnectedDevices(deviceTypes);
        }
      } catch (error) {
        console.error('Error fetching connected devices:', error);
      }
    };

    fetchConnectedDevices();
  }, []);

  // Check for OAuth callback success/error
  useEffect(() => {
    const connected = searchParams.get('connected');
    const status = searchParams.get('status');

    if (connected && status === 'success') {
      const deviceName = oauthDevices.find(d => d.id === connected)?.name || connected;
      setSuccessMessage(`${deviceName} connected successfully! Your data will sync in the background.`);

      // Add to connected devices
      setConnectedDevices(prev => new Set([...prev, connected]));

      // Clear the message after 10 seconds
      setTimeout(() => setSuccessMessage(null), 10000);

      // Clean up URL
      window.history.replaceState({}, '', '/devices');
    } else if (status === 'error') {
      const device = searchParams.get('device');
      const deviceName = oauthDevices.find(d => d.id === device)?.name || device;
      setErrorMessage(`Failed to connect ${deviceName}. Please try again.`);

      setTimeout(() => setErrorMessage(null), 10000);
      window.history.replaceState({}, '', '/devices');
    }
  }, [searchParams]);

  // Handle OAuth connection
  const handleOAuthConnect = (deviceId: string) => {
    const token = getAuthToken();

    if (!token) {
      // Redirect to login with return URL
      redirectToLogin(`/devices?connect=${deviceId}`);
      return;
    }

    // Initiate OAuth flow with token as query parameter
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    // eslint-disable-next-line react-hooks/immutability
    window.location.href = `${apiUrl}/api/v1/oauth/${deviceId}/authorize?token=${token}`;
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
          <div className="flex items-center gap-3">
            <Link href="/history">
              <Button variant="ghost" size="sm">History</Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="ghost" size="sm">Dashboard</Button>
            </Link>
            {isLoggedIn ? (
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--columbia-blue)]/10 border border-[var(--columbia-blue)]/20">
                  <div className="w-6 h-6 rounded-full bg-[var(--columbia-blue)] flex items-center justify-center">
                    <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                  <span className="text-[var(--ink-secondary)] text-xs font-medium">Logged In</span>
                </div>
                <Button size="sm" variant="outline" onClick={handleSignOut}>
                  Sign Out
                </Button>
              </div>
            ) : (
              <>
                <Link href="/auth/login" className="text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)] transition-colors font-medium text-sm">
                  Sign In
                </Link>
                <Link href="/auth/register">
                  <Button size="sm">Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Content */}
      <div className="relative z-10 max-w-5xl mx-auto px-6 py-12">
        {/* Header */}
        <div className="text-center mb-10">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[var(--ink-tertiary)] hover:text-[var(--columbia-blue)] transition-colors mb-6 group text-sm"
          >
            <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Home
          </Link>
          <h1 className="font-display text-3xl md:text-4xl text-[var(--ink)] mb-3">
            Connect Your <span className="text-[var(--columbia-blue)]">Devices</span>
          </h1>
          <p className="text-[var(--ink-secondary)] text-lg max-w-xl mx-auto">
            Choose your wearable platform to start contributing health data
          </p>
        </div>

        {/* Success/Error Messages */}
        {successMessage && (
          <div className="mb-6 p-4 rounded-lg bg-[var(--success-light)] border border-[var(--success)]/20 flex items-center gap-3">
            <svg className="w-5 h-5 text-[var(--success)] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-[var(--success)] flex-1">{successMessage}</p>
            <button
              onClick={() => setSuccessMessage(null)}
              className="text-[var(--success)] hover:text-[var(--success-dark)] transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mb-6 p-4 rounded-lg bg-[var(--error-light)] border border-[var(--error)]/20 flex items-center gap-3">
            <svg className="w-5 h-5 text-[var(--error)] flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-[var(--error)] flex-1">{errorMessage}</p>
            <button
              onClick={() => setErrorMessage(null)}
              className="text-[var(--error)] hover:text-[var(--error-dark)] transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex justify-center mb-10">
          <div className="inline-flex rounded-lg p-1 bg-white border border-[var(--border-light)] shadow-[var(--shadow-sm)]">
            <button
              onClick={() => setSelectedTab('oauth')}
              className={`px-5 py-2.5 rounded-md font-semibold text-sm transition-all duration-200 ${
                selectedTab === 'oauth'
                  ? 'bg-[var(--columbia-blue)] text-white shadow-[var(--shadow-sm)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)]'
              }`}
            >
              <span className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                OAuth Connect
              </span>
            </button>
            <button
              onClick={() => setSelectedTab('upload')}
              className={`px-5 py-2.5 rounded-md font-semibold text-sm transition-all duration-200 ${
                selectedTab === 'upload'
                  ? 'bg-[var(--burgundy)] text-white shadow-[var(--shadow-sm)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--columbia-blue)]'
              }`}
            >
              <span className="flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                </svg>
                Manual Upload
              </span>
            </button>
          </div>
        </div>

        {/* OAuth Devices */}
        {selectedTab === 'oauth' && (
          <div className="animate-fade-in">
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 rounded-full bg-[var(--columbia-blue)]" />
                <h2 className="font-display text-xl text-[var(--ink)]">Automatic Sync</h2>
              </div>
              <p className="text-[var(--ink-tertiary)] text-sm ml-4">
                Connect once and your data syncs automatically every day
              </p>
            </div>

            <div className="grid md:grid-cols-2 gap-5 mb-8">
              {oauthDevices.map((device) => (
                <Card key={device.id} hover accent="blue" className="group">
                  <CardBody className="p-5">
                    <div className="flex items-start gap-4">
                      <div className="w-14 h-14 rounded-lg bg-[var(--linen)] flex items-center justify-center group-hover:scale-105 transition-transform duration-200 overflow-hidden p-2">
                        <Image
                          src={device.logo}
                          alt={device.name}
                          width={56}
                          height={56}
                          className="object-contain w-full h-full"
                        />
                      </div>
                      <div className="flex-1">
                        <h3 className="font-display text-lg text-[var(--ink)] mb-0.5">{device.name}</h3>
                        <p className="text-[var(--ink-tertiary)] text-sm mb-3">{device.desc}</p>
                        {connectedDevices.has(device.id) ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full cursor-default"
                            disabled
                          >
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            Connected
                          </Button>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="w-full"
                            onClick={() => handleOAuthConnect(device.id)}
                          >
                            Connect with {device.name}
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardBody>
                </Card>
              ))}
            </div>

            <Card className="border-[var(--columbia-blue)]/20 bg-[var(--columbia-blue)]/5">
              <CardBody className="p-5">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="font-display text-[var(--ink)] mb-2 text-sm">How OAuth Works</h3>
                    <ol className="space-y-1.5 text-[var(--ink-secondary)] text-sm">
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[var(--columbia-blue)]/10 text-[var(--columbia-blue)] text-xs flex items-center justify-center font-semibold">1</span>
                        Click &quot;Connect&quot; on your device
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[var(--columbia-blue)]/10 text-[var(--columbia-blue)] text-xs flex items-center justify-center font-semibold">2</span>
                        Authorize access on the device&apos;s website
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[var(--columbia-blue)]/10 text-[var(--columbia-blue)] text-xs flex items-center justify-center font-semibold">3</span>
                        We fetch your last 30 days of data automatically
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-[var(--columbia-blue)]/10 text-[var(--columbia-blue)] text-xs flex items-center justify-center font-semibold">4</span>
                        New data syncs daily without any action needed
                      </li>
                    </ol>
                  </div>
                </div>
              </CardBody>
            </Card>
          </div>
        )}

        {/* Manual Upload Devices */}
        {selectedTab === 'upload' && (
          <div className="animate-fade-in">
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 rounded-full bg-[var(--burgundy)]" />
                <h2 className="font-display text-xl text-[var(--ink)]">Manual Data Upload</h2>
              </div>
              <p className="text-[var(--ink-tertiary)] text-sm ml-4">
                Export data from your app and upload it here
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4 mb-8">
              {uploadDevices.map((device) => (
                <Card key={device.id} hover accent={device.accent === 'burgundy' ? 'burgundy' : 'blue'} className="group">
                  <CardBody className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-12 h-12 rounded-lg bg-[var(--linen)] flex items-center justify-center group-hover:scale-105 transition-transform duration-200 overflow-hidden p-2">
                        <Image
                          src={device.logo}
                          alt={device.name}
                          width={48}
                          height={48}
                          className="object-contain w-full h-full"
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-display text-[var(--ink)] mb-0.5">{device.name}</h3>
                        <p className={`text-xs mb-2.5 font-medium ${device.accent === 'burgundy' ? 'text-[var(--burgundy)]' : 'text-[var(--columbia-blue)]'}`}>
                          {device.format}
                        </p>
                        <Link href={`/upload?device=${device.id}`}>
                          <Button variant="outline" size="sm" className="w-full">
                            Upload
                          </Button>
                        </Link>
                      </div>
                    </div>
                  </CardBody>
                </Card>
              ))}
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <Card className="border-[var(--burgundy)]/20 bg-[var(--burgundy-pale)]">
                <CardBody className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="text-xl">📋</span>
                    <div>
                      <h3 className="font-display text-[var(--ink)] mb-1 text-sm">Export Instructions</h3>
                      <p className="text-[var(--ink-tertiary)] text-sm">
                        Each device has a different export process. We&apos;ll guide you through it after selecting your device.
                      </p>
                    </div>
                  </div>
                </CardBody>
              </Card>
              <Card className="border-[var(--columbia-blue)]/20 bg-[var(--columbia-blue)]/5">
                <CardBody className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="text-xl">📦</span>
                    <div>
                      <h3 className="font-display text-[var(--ink)] mb-1 text-sm">Supported Formats</h3>
                      <p className="text-[var(--ink-tertiary)] text-sm">
                        ZIP, FIT, CSV, XML, TCX, GPX, JSON. Max file size: 100MB.
                      </p>
                    </div>
                  </div>
                </CardBody>
              </Card>
            </div>
          </div>
        )}

        {/* Help CTA */}
        <Card className="mt-10 overflow-hidden">
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-[var(--burgundy-pale)] via-transparent to-[var(--columbia-blue)]/5" />
            <CardBody className="relative p-8 text-center">
              <h2 className="font-display text-xl text-[var(--ink)] mb-2">Need Help?</h2>
              <p className="text-[var(--ink-tertiary)] mb-5 text-sm">
                Check our documentation for detailed export instructions
              </p>
              <Button variant="outline">View Documentation</Button>
            </CardBody>
          </div>
        </Card>
      </div>
    </main>
  );
}
