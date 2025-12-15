'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { setAuthToken } from '@/lib/auth';
import Card, { CardBody } from '@/components/Card';

/**
 * OAuth Callback Page
 * Handles the redirect from OAuth providers (Google, Apple)
 * Extracts token from URL and stores it, then redirects to dashboard
 */

function CallbackContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleCallback = async () => {
      try {
        // Get token and returnUrl from query parameters
        const token = searchParams.get('token');
        const returnUrl = searchParams.get('returnUrl');
        const errorParam = searchParams.get('error');

        // Handle OAuth errors
        if (errorParam) {
          let errorMessage = 'Authentication failed';
          switch (errorParam) {
            case 'oauth_denied':
              errorMessage = 'You denied access. Please try again.';
              break;
            case 'oauth_failed':
              errorMessage = 'OAuth authentication failed. Please try again.';
              break;
            case 'invalid_callback':
              errorMessage = 'Invalid OAuth callback. Please try again.';
              break;
            default:
              errorMessage = decodeURIComponent(errorParam);
          }
          setError(errorMessage);

          // Redirect to login after 3 seconds
          setTimeout(() => {
            router.push('/auth/login');
          }, 3000);
          return;
        }

        // Validate token
        if (!token) {
          setError('No authentication token received');
          setTimeout(() => {
            router.push('/auth/login');
          }, 3000);
          return;
        }

        // Store token
        setAuthToken(token);

        // Redirect to return URL or dashboard
        const destination = returnUrl || '/dashboard';
        router.push(destination);
      } catch (err) {
        console.error('Callback error:', err);
        setError('An unexpected error occurred');
        setTimeout(() => {
          router.push('/auth/login');
        }, 3000);
      }
    };

    handleCallback();
  }, [searchParams, router]);

  if (error) {
    return (
      <main className="min-h-screen bg-[var(--ivory)] flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardBody className="p-8 text-center">
            {/* Error Icon */}
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 flex items-center justify-center">
              <svg className="w-8 h-8 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>

            {/* Error Message */}
            <h1 className="font-display text-2xl text-[var(--ink)] mb-2">
              Authentication Failed
            </h1>
            <p className="text-[var(--ink-secondary)] mb-4">
              {error}
            </p>
            <p className="text-sm text-[var(--ink-tertiary)]">
              Redirecting to login...
            </p>
          </CardBody>
        </Card>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--ivory)] flex items-center justify-center p-4">
      <Card className="max-w-md w-full">
        <CardBody className="p-8 text-center">
          {/* Loading Spinner */}
          <div className="w-16 h-16 mx-auto mb-4">
            <div className="w-full h-full border-4 border-[var(--columbia-blue)] border-t-transparent rounded-full animate-spin" />
          </div>

          {/* Loading Message */}
          <h1 className="font-display text-2xl text-[var(--ink)] mb-2">
            Signing you in...
          </h1>
          <p className="text-[var(--ink-secondary)]">
            Please wait while we complete your authentication
          </p>
        </CardBody>
      </Card>
    </main>
  );
}

export default function CallbackPage() {
  return (
    <Suspense fallback={
      <main className="min-h-screen bg-[var(--ivory)] flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardBody className="p-8 text-center">
            <div className="w-16 h-16 mx-auto mb-4">
              <div className="w-full h-full border-4 border-[var(--columbia-blue)] border-t-transparent rounded-full animate-spin" />
            </div>
            <h1 className="font-display text-2xl text-[var(--ink)] mb-2">
              Loading...
            </h1>
          </CardBody>
        </Card>
      </main>
    }>
      <CallbackContent />
    </Suspense>
  );
}
