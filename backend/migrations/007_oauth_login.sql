-- Migration: Add OAuth Login Support
-- Description: Add columns to support Google and Apple OAuth authentication
-- Date: 2025-12-15

-- Add OAuth columns to users table
ALTER TABLE users
ADD COLUMN IF NOT EXISTS oauth_provider VARCHAR(50),     -- 'google', 'apple', or NULL for email/password users
ADD COLUMN IF NOT EXISTS oauth_id VARCHAR(255),          -- Provider's unique user ID
ADD COLUMN IF NOT EXISTS oauth_email VARCHAR(255),       -- Email from OAuth provider
ADD COLUMN IF NOT EXISTS picture_url TEXT;               -- Profile picture URL from OAuth provider

-- Make password_hash nullable for OAuth-only users
ALTER TABLE users
ALTER COLUMN password_hash DROP NOT NULL;

-- Create index for OAuth lookups
CREATE INDEX IF NOT EXISTS idx_users_oauth ON users(oauth_provider, oauth_id);

-- Create index for picture URLs (for future profile features)
CREATE INDEX IF NOT EXISTS idx_users_picture ON users(picture_url) WHERE picture_url IS NOT NULL;

-- Add constraint to ensure OAuth users have oauth_id
ALTER TABLE users
ADD CONSTRAINT chk_oauth_id CHECK (
  (oauth_provider IS NULL AND oauth_id IS NULL) OR
  (oauth_provider IS NOT NULL AND oauth_id IS NOT NULL)
);

-- Add comment explaining the OAuth fields
COMMENT ON COLUMN users.oauth_provider IS 'OAuth provider name (google, apple) or NULL for email/password accounts';
COMMENT ON COLUMN users.oauth_id IS 'Unique user ID from OAuth provider';
COMMENT ON COLUMN users.oauth_email IS 'Original email address from OAuth provider (may differ from primary email)';
COMMENT ON COLUMN users.picture_url IS 'Profile picture URL from OAuth provider or user upload';
