# Quick Start Guide

Get Milestones 3 & 4 running in 5 minutes!

## Prerequisites

- Node.js 18+
- PostgreSQL 14+

## Step 1: Install PostgreSQL (if not installed)

### macOS - Postgres.app (Easiest)
1. Download from https://postgresapp.com/
2. Install and open Postgres.app
3. Click "Initialize"

### macOS - Homebrew
```bash
brew install postgresql@14
brew services start postgresql@14
```

**Verify installation:**
```bash
psql --version
```

## Step 2: Setup Database

```bash
cd backend

# Run automated setup script
./scripts/setup-database.sh
```

This script will:
- Create `wearable_data` database
- Run migrations
- Verify all tables are created

## Step 3: Create Test User & JWT Token

**Create test user:**
```bash
psql -d wearable_data -f scripts/create-test-user.sql
```

**Copy the user ID from the output**, then generate JWT:
```bash
node scripts/generate-jwt.js <paste-user-id-here>
```

**Save the token** - you'll need it for testing!

## Step 4: Start Backend Server

```bash
npm run dev
```

Expected output:
```
Server running on port 3001
Environment: development
CORS origin: http://localhost:3000
```

## Step 5: Test Upload API

**Open a new terminal** and run:
```bash
cd backend
./scripts/test-upload.sh <your-jwt-token>
```

This will:
1. Test health endpoint
2. Test authentication
3. Upload sample Xiaomi data
4. Monitor processing status
5. Verify data in database

## Step 6: Verify Data

```bash
psql -d wearable_data
```

```sql
-- Check uploaded data
SELECT * FROM steps ORDER BY created_at DESC LIMIT 5;
SELECT * FROM heart_rate ORDER BY created_at DESC LIMIT 5;
SELECT * FROM sleep_sessions ORDER BY created_at DESC LIMIT 5;

-- Check upload status
SELECT filename, status, records_processed
FROM raw_uploads
ORDER BY created_at DESC;
```

## Testing OAuth APIs (Milestone 3)

OAuth testing requires API credentials from providers. If you have them:

1. Add credentials to [backend/.env](backend/.env)
2. Test authorization:
```bash
curl -H "Authorization: Bearer <your-jwt>" \
  http://localhost:3001/api/v1/oauth/fitbit/authorize
```

## Common Issues

### `psql: command not found`
PostgreSQL not installed. See Step 1.

### `database "wearable_data" does not exist`
Run: `createdb wearable_data`

### `Authentication failed`
- Regenerate JWT token with correct user ID
- Ensure JWT_SECRET in .env matches the one used to generate token

### `Server not responding`
Check if server is running: `curl http://localhost:3001/health`

## Next Steps

- **Milestone 5:** Data Query APIs
- **Milestone 6:** Dashboard UI
- **Milestone 7:** User Authentication

For detailed testing instructions, see [TESTING.md](TESTING.md)
