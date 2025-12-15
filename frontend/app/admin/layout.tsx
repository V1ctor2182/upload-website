'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import { checkAdminAccess } from '@/lib/adminApi';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const verifyAdminAccess = async () => {
      // Check if user is logged in
      const token = localStorage.getItem('auth_token');
      if (!token) {
        router.push('/auth/login?redirect=/admin');
        return;
      }

      // Check if user has admin access
      const hasAccess = await checkAdminAccess();
      if (!hasAccess) {
        // Non-admin user, redirect to dashboard
        router.push('/dashboard');
        return;
      }

      setIsAdmin(true);
      setChecking(false);
    };

    verifyAdminAccess();
  }, [router]);

  if (checking) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
          <p className="text-gray-600">Verifying admin access...</p>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return null; // Will redirect
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 fixed h-full overflow-y-auto">
        <div className="p-6 border-b border-gray-200">
          <h1 className="text-xl font-semibold text-gray-900">Admin Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">SEA Lab Platform</p>
        </div>

        <nav className="px-3 py-4">
          <div className="space-y-1">
            <NavLink href="/admin/overview" icon="📊">
              Overview
            </NavLink>
            <NavLink href="/admin/users" icon="👥">
              Users
            </NavLink>
            <NavLink href="/admin/sources" icon="🔌">
              Data Sources
            </NavLink>
            <NavLink href="/admin/syncs" icon="🔄">
              Sync Runs
            </NavLink>
            <NavLink href="/admin/errors" icon="⚠️">
              Errors
            </NavLink>
          </div>

          <div className="border-t border-gray-200 my-4"></div>

          <div className="space-y-1">
            <NavLink href="/admin/settings" icon="⚙️">
              Settings
            </NavLink>
            <NavLink href="/dashboard" icon="←">
              Back to Dashboard
            </NavLink>
          </div>
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 ml-64">
        <div className="max-w-7xl mx-auto py-6 px-8">
          {children}
        </div>
      </main>
    </div>
  );
}

function NavLink({
  href,
  icon,
  children,
}: {
  href: string;
  icon: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isActive = pathname === href || pathname?.startsWith(href + '/');

  return (
    <Link
      href={href}
      className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
        isActive
          ? 'bg-blue-50 text-blue-700'
          : 'text-gray-700 hover:bg-gray-100'
      }`}
    >
      <span>{icon}</span>
      <span>{children}</span>
    </Link>
  );
}
