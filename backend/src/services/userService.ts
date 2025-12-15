import pool from '../config/database';

/**
 * User Service
 * Handles user account operations including OAuth authentication
 */

export interface User {
  id: string;
  email: string;
  name: string | null;
  email_verified: boolean;
  oauth_provider: string | null;
  oauth_id: string | null;
  oauth_email: string | null;
  picture_url: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface OAuthUserData {
  oauthProvider: string;
  oauthId: string;
  email: string;
  name: string;
  pictureUrl?: string;
  emailVerified: boolean;
}

/**
 * Find user by OAuth provider and ID
 * @param provider - OAuth provider name ('google', 'apple')
 * @param oauthId - Provider's user ID
 * @returns User if found, null otherwise
 */
export async function findUserByOAuth(provider: string, oauthId: string): Promise<User | null> {
  const result = await pool.query(
    `SELECT id, email, name, email_verified, oauth_provider, oauth_id, oauth_email, picture_url, created_at, updated_at
     FROM users
     WHERE oauth_provider = $1 AND oauth_id = $2`,
    [provider, oauthId]
  );

  return result.rows[0] || null;
}

/**
 * Find user by email (case-insensitive)
 * @param email - User's email address
 * @returns User if found, null otherwise
 */
export async function findUserByEmail(email: string): Promise<User | null> {
  const result = await pool.query(
    `SELECT id, email, name, email_verified, oauth_provider, oauth_id, oauth_email, picture_url, created_at, updated_at
     FROM users
     WHERE LOWER(email) = LOWER($1)`,
    [email]
  );

  return result.rows[0] || null;
}

/**
 * Create a new OAuth user account
 * @param data - OAuth user data
 * @returns Created user
 */
export async function createOAuthUser(data: OAuthUserData): Promise<User> {
  const result = await pool.query(
    `INSERT INTO users (
      email,
      name,
      email_verified,
      oauth_provider,
      oauth_id,
      oauth_email,
      picture_url,
      password_hash
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, NULL)
    RETURNING id, email, name, email_verified, oauth_provider, oauth_id, oauth_email, picture_url, created_at, updated_at`,
    [
      data.email,
      data.name,
      data.emailVerified,
      data.oauthProvider,
      data.oauthId,
      data.email,
      data.pictureUrl || null,
    ]
  );

  return result.rows[0];
}

/**
 * Link OAuth provider to existing user account
 * @param userId - User's ID
 * @param provider - OAuth provider name
 * @param oauthId - Provider's user ID
 * @param pictureUrl - Profile picture URL
 * @returns Updated user
 */
export async function linkOAuthToExistingUser(
  userId: string,
  provider: string,
  oauthId: string,
  pictureUrl?: string
): Promise<User> {
  const result = await pool.query(
    `UPDATE users
     SET oauth_provider = $2,
         oauth_id = $3,
         oauth_email = email,
         picture_url = COALESCE($4, picture_url),
         email_verified = true,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, email, name, email_verified, oauth_provider, oauth_id, oauth_email, picture_url, created_at, updated_at`,
    [userId, provider, oauthId, pictureUrl || null]
  );

  if (result.rows.length === 0) {
    throw new Error('User not found');
  }

  return result.rows[0];
}

/**
 * Find or create OAuth user account
 * Handles both new user creation and account linking
 *
 * @param data - OAuth user data
 * @returns User account
 */
export async function findOrCreateOAuthUser(data: OAuthUserData): Promise<User> {
  // First, check if user already exists with this OAuth provider
  const existingOAuthUser = await findUserByOAuth(data.oauthProvider, data.oauthId);
  if (existingOAuthUser) {
    // Update picture if provided
    if (data.pictureUrl && existingOAuthUser.picture_url !== data.pictureUrl) {
      await pool.query(
        'UPDATE users SET picture_url = $1, updated_at = NOW() WHERE id = $2',
        [data.pictureUrl, existingOAuthUser.id]
      );
      existingOAuthUser.picture_url = data.pictureUrl;
    }
    return existingOAuthUser;
  }

  // Check if user exists with same email
  const existingEmailUser = await findUserByEmail(data.email);

  if (existingEmailUser) {
    // Only auto-link if the email is verified on the existing account
    // This prevents OAuth hijacking of unverified accounts
    if (existingEmailUser.email_verified) {
      // Link OAuth to existing verified account
      return await linkOAuthToExistingUser(
        existingEmailUser.id,
        data.oauthProvider,
        data.oauthId,
        data.pictureUrl
      );
    } else {
      // Don't auto-link unverified accounts for security
      throw new Error(
        'An account with this email already exists but is not verified. ' +
        'Please verify your email or login with your password.'
      );
    }
  }

  // Create new OAuth user
  return await createOAuthUser(data);
}

/**
 * Update user's profile picture
 * @param userId - User's ID
 * @param pictureUrl - New picture URL
 */
export async function updateUserPicture(userId: string, pictureUrl: string): Promise<void> {
  await pool.query(
    'UPDATE users SET picture_url = $1, updated_at = NOW() WHERE id = $2',
    [pictureUrl, userId]
  );
}
