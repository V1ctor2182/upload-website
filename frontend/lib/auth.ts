/**
 * Authentication utility functions for the frontend
 */

export interface User {
  userId: string;
  email: string;
}

/**
 * Get the authentication token from localStorage
 */
export function getAuthToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('auth_token');
}

/**
 * Set the authentication token in localStorage
 */
export function setAuthToken(token: string): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem('auth_token', token);
}

/**
 * Remove the authentication token from localStorage
 */
export function removeAuthToken(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('auth_token');
}

/**
 * Check if the user is authenticated
 */
export function isAuthenticated(): boolean {
  return getAuthToken() !== null;
}

/**
 * Decode JWT token to get user info (without verification - server verifies)
 */
export function decodeToken(token: string): User | null {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error('Error decoding token:', error);
    return null;
  }
}

/**
 * Get the current user from the token
 */
export function getCurrentUser(): User | null {
  const token = getAuthToken();
  if (!token) return null;
  return decodeToken(token);
}

/**
 * Redirect to login page with return URL
 */
export function redirectToLogin(returnUrl?: string): void {
  if (typeof window === 'undefined') return;
  const url = returnUrl || window.location.pathname;
  window.location.href = `/auth/login?returnUrl=${encodeURIComponent(url)}`;
}

/**
 * Create authorization headers for API requests
 */
export function getAuthHeaders(): HeadersInit {
  const token = getAuthToken();
  if (!token) return {};

  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}
