import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { isAuthenticated, getCurrentUser, redirectToLogin, User } from '@/lib/auth';

/**
 * Hook to check authentication status and redirect if not authenticated
 * @param requireAuth - If true, redirects to login if not authenticated
 */
export function useAuth(requireAuth = false) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = () => {
      const authenticated = isAuthenticated();

      if (!authenticated && requireAuth) {
        redirectToLogin();
        return;
      }

      if (authenticated) {
        const currentUser = getCurrentUser();
        setUser(currentUser);
      }

      setLoading(false);
    };

    checkAuth();
  }, [requireAuth]);

  return { user, loading, isAuthenticated: user !== null };
}
