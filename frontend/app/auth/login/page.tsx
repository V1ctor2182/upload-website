'use client';

import { Suspense, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Button from '@/components/Button';
import Input from '@/components/Input';
import Card, { CardBody } from '@/components/Card';
import { setAuthToken } from '@/lib/auth';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; general?: string }>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: { email?: string; password?: string; general?: string } = {};

    if (!email) newErrors.email = 'Email is required';
    if (!password) newErrors.password = 'Password is required';

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setIsLoading(true);
    setErrors({});

    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
      const response = await fetch(`${apiUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (!response.ok) {
        setErrors({ general: data.error?.message || 'Login failed' });
        setIsLoading(false);
        return;
      }

      // Store the token
      setAuthToken(data.data.token);

      // Redirect to return URL or dashboard
      const returnUrl = searchParams.get('returnUrl') || '/dashboard';
      router.push(returnUrl);
    } catch (error) {
      console.error('Login error:', error);
      setErrors({ general: 'Network error. Please try again.' });
      setIsLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const returnUrl = searchParams.get('returnUrl') || '/dashboard';
    window.location.href = `${apiUrl}/api/v1/auth/google/authorize?returnUrl=${encodeURIComponent(returnUrl)}`;
  };

  const handleAppleLogin = () => {
    // Apple OAuth will be implemented in a future update
    setErrors({ general: 'Apple Sign In is coming soon!' });
  };

  return (
    <main className="min-h-screen bg-[var(--ivory)] flex items-center justify-center py-8 sm:py-12 px-4 sm:px-6">
      {/* Subtle Background */}
      <div className="fixed inset-0 pointer-events-none gradient-mesh" />

      <div className="relative z-10 w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-6 sm:mb-8">
          <Link href="/" className="inline-flex flex-col items-center gap-2 sm:gap-3 group">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg bg-[var(--columbia-blue)] flex items-center justify-center shadow-[var(--shadow-lg)] group-hover:shadow-[var(--shadow-xl)] transition-shadow">
              <span className="text-white font-display text-xl sm:text-2xl">S</span>
            </div>
            <div className="flex flex-col items-center">
              <span className="font-display text-lg sm:text-xl text-[var(--ink)]">SEA Lab</span>
              <span className="text-xs text-[var(--ink-tertiary)]">Columbia University</span>
            </div>
          </Link>
        </div>

        <Card>
          <CardBody className="p-5 sm:p-8">
            <div className="text-center mb-6 sm:mb-8">
              <h1 className="font-display text-xl sm:text-2xl text-[var(--ink)] mb-2">Welcome Back</h1>
              <p className="text-[var(--ink-tertiary)] text-sm">Sign in to your account</p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                type="email"
                label="Email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                error={errors.email}
              />

              <Input
                type="password"
                label="Password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                error={errors.password}
              />

              <div className="flex items-center justify-between text-sm">
                <label className="flex items-center cursor-pointer group">
                  <input
                    type="checkbox"
                    className="w-4 h-4 rounded border-[var(--border-medium)] bg-white text-[var(--columbia-blue)] focus:ring-[var(--columbia-blue)] focus:ring-offset-[var(--ivory)]"
                  />
                  <span className="ml-2 text-[var(--ink-secondary)] group-hover:text-[var(--ink)] transition-colors">Remember me</span>
                </label>
                <Link href="/auth/forgot-password" className="text-[var(--columbia-blue)] hover:text-[var(--columbia-blue-light)] transition-colors font-medium">
                  Forgot password?
                </Link>
              </div>

              {errors.general && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm text-red-800 flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {errors.general}
                  </p>
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" disabled={isLoading}>
                {isLoading ? 'Signing In...' : 'Sign In'}
              </Button>
            </form>

            <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[var(--border-light)]"></div>
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-4 bg-white text-[var(--ink-tertiary)]">Or continue with</span>
                </div>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <Button variant="outline" className="w-full" onClick={handleGoogleLogin}>
                  <svg className="w-4 h-4 mr-2" viewBox="0 0 24 24">
                    <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="currentColor" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="currentColor" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="currentColor" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  Google
                </Button>
                <Button variant="outline" className="w-full" onClick={handleAppleLogin}>
                  <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"/>
                  </svg>
                  Apple
                </Button>
              </div>
            </div>

            <p className="mt-6 text-center text-sm text-[var(--ink-tertiary)]">
              Don&apos;t have an account?{' '}
              <Link href="/auth/register" className="text-[var(--columbia-blue)] hover:text-[var(--columbia-blue-light)] font-medium transition-colors">
                Sign up
              </Link>
            </p>
          </CardBody>
        </Card>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[var(--ivory)] flex items-center justify-center">
        <div className="w-10 h-10 rounded-full border-2 border-[var(--columbia-blue)] border-t-transparent animate-spin" />
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}
