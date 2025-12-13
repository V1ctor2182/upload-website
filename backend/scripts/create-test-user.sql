-- Create a test user for development
-- Password hash is for: "testpassword123" (don't use in production!)

INSERT INTO users (email, password_hash, name, email_verified)
VALUES (
  'test@example.com',
  '$2a$10$dummyhashfordevonlydonotuseinproduction',
  'Test User',
  true
)
ON CONFLICT (email) DO UPDATE
SET name = EXCLUDED.name
RETURNING id, email, name, email_verified, created_at;
