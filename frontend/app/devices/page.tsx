'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import Button from '@/components/Button';
import Card, { CardBody } from '@/components/Card';
import MobileNav from '@/components/MobileNav';
import { getAuthToken, redirectToLogin, isAuthenticated, removeAuthToken } from '@/lib/auth';

interface Device {
  id: string;
  name: string;
  logo: string;
  description: string;
  methods: {
    oauth?: boolean;
    manual?: {
      enabled: boolean;
      format: string;
    };
  };
  accent?: 'blue' | 'burgundy';
  terraProvider?: string; // Terra resource name (e.g., 'GARMIN') — uses Terra auth instead of direct OAuth
}

// Device list - alphabetically sorted, Terra-backed providers have terraProvider set
const devices: Device[] = [
  {
    id: 'apple',
    name: 'Apple Health',
    logo: '/logos/applehealth-logo.webp',
    description: 'iPhone Health app',
    methods: { manual: { enabled: true, format: 'ZIP export' } },
    accent: 'burgundy'
  },
  {
    id: 'fitbit',
    name: 'Fitbit',
    logo: '/logos/fitbit-logo.jpg',
    description: 'Trackers, Sense, Versa, Charge',
    methods: {
      oauth: true,
      manual: { enabled: true, format: 'ZIP/JSON export' }
    },
    accent: 'blue'
  },
  {
    id: 'garmin',
    name: 'Garmin',
    logo: '/logos/garmin-logo.png',
    description: 'Fitness trackers & smartwatches',
    methods: {
      oauth: true,
      manual: { enabled: true, format: '.FIT files' }
    },
    accent: 'burgundy',
    terraProvider: 'GARMIN'
  },
  {
    id: 'googlefit',
    name: 'Google Fit',
    logo: '/logos/googlefit-logo.png',
    description: 'Android ecosystem',
    methods: { oauth: true },
    accent: 'blue'
  },
  {
    id: 'healthconnect',
    name: 'Health Connect',
    logo: '/logos/googlefit-logo.png',
    description: 'Android health data platform',
    methods: { manual: { enabled: true, format: 'JSON export' } },
    accent: 'blue'
  },
  {
    id: 'oura',
    name: 'Oura Ring',
    logo: '/logos/oura-logo.png',
    description: 'Gen 2, Gen 3, Horizon',
    methods: {
      oauth: true,
      manual: { enabled: true, format: 'CSV export' }
    },
    accent: 'burgundy'
  },
  {
    id: 'polar',
    name: 'Polar',
    logo: '/logos/garmin-logo.png',
    description: 'Vantage, Grit X, Ignite',
    methods: {
      oauth: true,
      manual: { enabled: true, format: 'CSV/TCX export' }
    },
    accent: 'burgundy',
    terraProvider: 'POLAR'
  },
  {
    id: 'samsung',
    name: 'Samsung Health',
    logo: '/logos/samsung-logo.webp',
    description: 'Samsung Galaxy devices',
    methods: {
      oauth: true,
      manual: { enabled: true, format: 'CSV export' }
    },
    accent: 'burgundy',
    terraProvider: 'SAMSUNG'
  },
  {
    id: 'suunto',
    name: 'Suunto',
    logo: '/logos/garmin-logo.png',
    description: 'Suunto watches & GPS devices',
    methods: {
      oauth: true,
      manual: { enabled: true, format: 'CSV/GPX export' }
    },
    accent: 'blue',
    terraProvider: 'SUUNTO'
  },
  {
    id: 'whoop',
    name: 'WHOOP',
    logo: '/logos/whoop-logo.png',
    description: 'WHOOP 4.0, 3.0',
    methods: {
      oauth: true,
      manual: { enabled: true, format: 'CSV export' }
    },
    accent: 'burgundy'
  },
  {
    id: 'withings',
    name: 'Withings',
    logo: '/logos/garmin-logo.png',
    description: 'ScanWatch, Body+, Sleep Analyzer',
    methods: { oauth: true },
    accent: 'blue',
    terraProvider: 'WITHINGS'
  },
  {
    id: 'xiaomi',
    name: 'Xiaomi Mi Fitness',
    logo: '/logos/garmin-logo.png',
    description: 'Mi Band & smartwatches',
    methods: {
      oauth: true,
      manual: { enabled: true, format: 'JSON/CSV' }
    },
    accent: 'blue',
    terraProvider: 'XIAOMI'
  },
];

function DevicesContent() {
  const searchParams = useSearchParams();
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [connectedDevices, setConnectedDevices] = useState<Set<string>>(new Set());
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [connectingDevice, setConnectingDevice] = useState<string | null>(null);

  // Withings maps to 'polar' in the database, so check both
  const isDeviceConnected = (deviceId: string) => {
    if (deviceId === 'withings') return connectedDevices.has('polar');
    return connectedDevices.has(deviceId);
  };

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
          const deviceTypes = new Set<string>(data.data.map((d: { type: string }) => d.type));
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
      const deviceName = devices.find(d => d.id === connected)?.name || connected;
      setSuccessMessage(`${deviceName} connected successfully! Your data will sync in the background.`);
      setConnectedDevices(prev => new Set([...prev, connected]));

      setTimeout(() => setSuccessMessage(null), 10000);
      window.history.replaceState({}, '', '/devices');
    } else if (status === 'error') {
      const device = searchParams.get('device') || searchParams.get('connected');
      const deviceName = devices.find(d => d.id === device)?.name || device;
      setErrorMessage(`Failed to connect ${deviceName}. Please try again.`);

      setTimeout(() => setErrorMessage(null), 10000);
      window.history.replaceState({}, '', '/devices');
    }
  }, [searchParams]);

  // Handle OAuth connection
  const handleOAuthConnect = async (deviceId: string) => {
    const token = getAuthToken();

    if (!token) {
      redirectToLogin(`/devices?connect=${deviceId}`);
      return;
    }

    const device = devices.find(d => d.id === deviceId);
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

    if (device?.terraProvider) {
      // Terra-backed provider: get direct OAuth URL via our backend
      setConnectingDevice(deviceId);
      try {
        const response = await fetch(`${apiUrl}/api/v1/oauth/terra/auth/${device.terraProvider}`, {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await response.json();
        if (data.success && data.auth_url) {
          window.location.href = data.auth_url;
        } else {
          setErrorMessage(data.error?.message || `Failed to connect ${device.name}. Please try again.`);
          setConnectingDevice(null);
        }
      } catch (error) {
        console.error(`Error connecting ${device.name} via Terra:`, error);
        setErrorMessage(`Failed to connect ${device.name}. Please try again.`);
        setConnectingDevice(null);
      }
    } else {
      // Direct OAuth flow for providers with their own OAuth (Fitbit, Oura, WHOOP, Google Fit)
      window.location.href = `${apiUrl}/api/v1/oauth/${deviceId}/authorize?token=${token}`;
    }
  };

  const filteredDevices = devices.filter((device) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      device.name.toLowerCase().includes(q) ||
      device.description.toLowerCase().includes(q) ||
      device.id.toLowerCase().includes(q)
    );
  });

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
          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-3">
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
          {/* Mobile Nav */}
          <MobileNav isLoggedIn={isLoggedIn} onSignOut={handleSignOut} currentPath="/devices" />
        </div>
      </nav>

      {/* Content */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {/* Header */}
        <div className="text-center mb-8 sm:mb-10">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-[var(--ink-tertiary)] hover:text-[var(--columbia-blue)] transition-colors mb-4 sm:mb-6 group text-sm"
          >
            <svg className="w-4 h-4 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Home
          </Link>
          <h1 className="font-display text-2xl sm:text-3xl md:text-4xl text-[var(--ink)] mb-2 sm:mb-3">
            Connect Your <span className="text-[var(--columbia-blue)]">Devices</span>
          </h1>
          <p className="text-[var(--ink-secondary)] text-base sm:text-lg max-w-xl mx-auto px-2">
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

        {/* Search */}
        <div className="relative mb-6">
          <svg
            className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ink-muted)] pointer-events-none"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="Search devices..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 min-h-[44px] bg-white border border-[var(--border-medium)] rounded-lg text-[var(--ink)] text-sm placeholder:text-[var(--ink-muted)] hover:border-[var(--border-dark)] focus:border-[var(--columbia-blue)] focus:ring-2 focus:ring-[var(--columbia-blue)] focus:ring-offset-2 focus:ring-offset-[var(--ivory)] focus:outline-none transition-all duration-200"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] hover:text-[var(--ink-secondary)] transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* All Devices Grid */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 mb-8">
          {filteredDevices.map((device) => (
            <Card
              key={device.id}
              hover
              accent={device.accent || 'blue'}
              className="group"
            >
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
                    <h3 className="font-display text-base text-[var(--ink)] mb-0.5">{device.name}</h3>
                    <p className="text-[var(--ink-tertiary)] text-xs mb-2.5">
                      {device.description}
                      {device.methods.manual && (
                        <span className={`block font-medium mt-0.5 ${device.accent === 'burgundy' ? 'text-[var(--burgundy)]' : 'text-[var(--columbia-blue)]'}`}>
                          {device.methods.manual.format}
                        </span>
                      )}
                    </p>

                    {/* Action Buttons */}
                    {device.methods.oauth && device.methods.manual ? (
                      // Device with both OAuth and Manual options
                      <div className="flex gap-2">
                        {isDeviceConnected(device.id) ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1 cursor-default"
                            disabled
                          >
                            <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                            Connected
                          </Button>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="flex-1"
                            onClick={() => handleOAuthConnect(device.id)}
                            disabled={connectingDevice === device.id}
                          >
                            {connectingDevice === device.id ? (
                              <><span className="w-3.5 h-3.5 mr-1.5 border-2 border-white/30 border-t-white rounded-full animate-spin inline-block" />Connecting...</>
                            ) : 'Connect'}
                          </Button>
                        )}
                        <Link href={`/upload?device=${device.id}`} className="flex-1">
                          <Button variant="outline" size="sm" className="w-full">
                            Upload
                          </Button>
                        </Link>
                      </div>
                    ) : device.methods.oauth ? (
                      // OAuth only
                      isDeviceConnected(device.id) ? (
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full cursor-default"
                          disabled
                        >
                          <svg className="w-3.5 h-3.5 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                          disabled={connectingDevice === device.id}
                        >
                          {connectingDevice === device.id ? (
                            <><span className="w-3.5 h-3.5 mr-1.5 border-2 border-white/30 border-t-white rounded-full animate-spin inline-block" />Connecting...</>
                          ) : 'Connect'}
                        </Button>
                      )
                    ) : (
                      // Manual upload only
                      <Link href={`/upload?device=${device.id}`}>
                        <Button variant="outline" size="sm" className="w-full">
                          Upload
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </CardBody>
            </Card>
          ))}
          {searchQuery.trim() && filteredDevices.length === 0 && (
            <div className="col-span-full text-center py-12">
              <svg className="w-10 h-10 text-[var(--ink-muted)] mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <p className="text-[var(--ink-secondary)] font-medium mb-1">No devices found</p>
              <p className="text-[var(--ink-tertiary)] text-sm">Try a different search term</p>
            </div>
          )}
        </div>

        {/* Info Cards */}
        <div className="grid gap-4 sm:grid-cols-2 mb-8">
          <Card className="border-[var(--columbia-blue)]/20 bg-[var(--columbia-blue)]/5">
            <CardBody className="p-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-[var(--columbia-blue)]/10 flex items-center justify-center flex-shrink-0">
                  <svg className="w-4 h-4 text-[var(--columbia-blue)]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                  </svg>
                </div>
                <div>
                  <h3 className="font-display text-[var(--ink)] mb-1 text-sm">OAuth Connect</h3>
                  <p className="text-[var(--ink-tertiary)] text-sm">
                    One-time authorization. We&apos;ll automatically sync your data daily.
                  </p>
                </div>
              </div>
            </CardBody>
          </Card>
          <Card className="border-[var(--burgundy)]/20 bg-[var(--burgundy-pale)]">
            <CardBody className="p-4">
              <div className="flex items-start gap-3">
                <span className="text-xl">📦</span>
                <div>
                  <h3 className="font-display text-[var(--ink)] mb-1 text-sm">Manual Upload</h3>
                  <p className="text-[var(--ink-tertiary)] text-sm">
                    Export data from your app and upload it here. Supports ZIP, FIT, CSV, JSON, and more.
                  </p>
                </div>
              </div>
            </CardBody>
          </Card>
        </div>

        {/* Help CTA */}
        <Card className="mt-8 sm:mt-10 overflow-hidden">
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-[var(--burgundy-pale)] via-transparent to-[var(--columbia-blue)]/5" />
            <CardBody className="relative p-6 sm:p-8 text-center">
              <h2 className="font-display text-lg sm:text-xl text-[var(--ink)] mb-2">Need Help?</h2>
              <p className="text-[var(--ink-tertiary)] mb-4 sm:mb-5 text-sm">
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

export default function DevicesPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--ivory)] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-[var(--columbia-blue)] border-t-transparent animate-spin" />
      </div>
    }>
      <DevicesContent />
    </Suspense>
  );
}
