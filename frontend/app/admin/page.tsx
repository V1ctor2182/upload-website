'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Admin Root Page
 * Redirects to /admin/overview
 */
export default function AdminPage() {
  const router = useRouter();

  useEffect(() => {
    router.push('/admin/overview');
  }, [router]);

  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-gray-500">Redirecting to overview...</div>
    </div>
  );
}
