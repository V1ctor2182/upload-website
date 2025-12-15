import axios from 'axios';
import crypto from 'crypto';

/**
 * Google OAuth Authentication Provider
 * Implements OAuth 2.0 for user authentication (not device data sync)
 *
 * This provider is separate from googlefit.ts which handles health data OAuth
 */

// Environment variables
const GOOGLE_AUTH_CLIENT_ID = process.env.GOOGLE_AUTH_CLIENT_ID!;
const GOOGLE_AUTH_CLIENT_SECRET = process.env.GOOGLE_AUTH_CLIENT_SECRET!;
const GOOGLE_AUTH_REDIRECT_URI = process.env.GOOGLE_AUTH_REDIRECT_URI!;

// Google OAuth endpoints
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo';

// OAuth scopes for user authentication
const SCOPES = [
  'openid',
  'email',
  'profile',
].join(' ');

// In-memory store for OAuth state validation (expires in 10 minutes)
const stateStore = new Map<string, { expires: number; returnUrl?: string }>();

// Clean up expired states every minute
setInterval(() => {
  const now = Date.now();
  for (const [state, data] of stateStore.entries()) {
    if (data.expires < now) {
      stateStore.delete(state);
    }
  }
}, 60 * 1000);

export interface GoogleUserInfo {
  id: string;              // Google user ID
  email: string;           // User's email address
  verified_email: boolean; // Whether email is verified by Google
  name: string;            // Full name
  given_name?: string;     // First name
  family_name?: string;    // Last name
  picture?: string;        // Profile picture URL
  locale?: string;         // User's locale
}

/**
 * Generate OAuth authorization URL
 * @param returnUrl - Optional URL to return to after auth
 * @returns Authorization URL to redirect user to
 */
export function generateAuthUrl(returnUrl?: string): string {
  // Generate cryptographically secure state parameter
  const state = crypto.randomBytes(32).toString('hex');
  const expires = Date.now() + 10 * 60 * 1000; // 10 minutes

  stateStore.set(state, { expires, returnUrl });

  const params = new URLSearchParams({
    client_id: GOOGLE_AUTH_CLIENT_ID,
    redirect_uri: GOOGLE_AUTH_REDIRECT_URI,
    response_type: 'code',
    scope: SCOPES,
    state,
    access_type: 'online', // We don't need offline access for auth
    prompt: 'select_account', // Always show account selector
  });

  return `${AUTH_URL}?${params.toString()}`;
}

/**
 * Validate state parameter from callback
 * @param state - State parameter from OAuth callback
 * @returns State data if valid
 * @throws Error if state is invalid or expired
 */
export function validateState(state: string): { returnUrl?: string } {
  const stateData = stateStore.get(state);

  if (!stateData) {
    throw new Error('Invalid OAuth state parameter');
  }

  if (stateData.expires < Date.now()) {
    stateStore.delete(state);
    throw new Error('OAuth state has expired');
  }

  // Clean up used state
  stateStore.delete(state);

  return { returnUrl: stateData.returnUrl };
}

/**
 * Exchange authorization code for access token
 * @param code - Authorization code from OAuth callback
 * @returns Access token
 */
export async function exchangeCodeForToken(code: string): Promise<string> {
  try {
    const response = await axios.post(
      TOKEN_URL,
      {
        code,
        client_id: GOOGLE_AUTH_CLIENT_ID,
        client_secret: GOOGLE_AUTH_CLIENT_SECRET,
        redirect_uri: GOOGLE_AUTH_REDIRECT_URI,
        grant_type: 'authorization_code',
      },
      {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    return response.data.access_token;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('Google token exchange error:', error.response?.data);
      throw new Error(`Failed to exchange code for token: ${error.response?.data?.error_description || error.message}`);
    }
    throw error;
  }
}

/**
 * Fetch user information from Google
 * @param accessToken - Google OAuth access token
 * @returns User information
 */
export async function getUserInfo(accessToken: string): Promise<GoogleUserInfo> {
  try {
    const response = await axios.get(USERINFO_URL, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    const data = response.data;

    // Validate required fields
    if (!data.id || !data.email) {
      throw new Error('Invalid user info response from Google');
    }

    return {
      id: data.id,
      email: data.email,
      verified_email: data.verified_email ?? false,
      name: data.name || data.email.split('@')[0],
      given_name: data.given_name,
      family_name: data.family_name,
      picture: data.picture,
      locale: data.locale,
    };
  } catch (error) {
    if (axios.isAxiosError(error)) {
      console.error('Google userinfo error:', error.response?.data);
      throw new Error(`Failed to fetch user info: ${error.response?.data?.error_description || error.message}`);
    }
    throw error;
  }
}

export const googleAuthProvider = {
  generateAuthUrl,
  validateState,
  exchangeCodeForToken,
  getUserInfo,
};
