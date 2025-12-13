# Testing Guide: Milestones 3 & 4

**Date:** December 10, 2025
**Milestones:** OAuth APIs (M3) + Manual Upload Support (M4)

---

## Prerequisites

### 1. Install PostgreSQL 14+

**macOS (Homebrew):**
```bash
brew install postgresql@14
brew services start postgresql@14
```

**macOS (Postgres.app - Recommended):**
1. Download from https://postgresapp.com/
2. Install and open Postgres.app
3. Click "Initialize" to create a new server

**Verify Installation:**
```bash
psql --version
# Should output: psql (PostgreSQL) 14.x
```

### 2. Install Dependencies

```bash
cd backend
npm install
```

---

## Step 1: Database Setup

### Create Database

**Option A: Using psql command line**
```bash
# Create database
createdb wearable_data

# Verify it was created
psql -l | grep wearable_data
```

**Option B: Using psql interactive**
```bash
psql postgres

# Inside psql:
CREATE DATABASE wearable_data;
\l  -- List databases to verify
\q  -- Quit
```

### Run Migration

```bash
cd /Users/victor/work/research/upload-webstie

# Run the schema migration
psql -U $(whoami) -d wearable_data -f backend/migrations/001_init_schema.sql
```

**Expected Output:**
```
CREATE EXTENSION
CREATE EXTENSION
CREATE TABLE
CREATE INDEX
CREATE TABLE
CREATE INDEX
...
CREATE TRIGGER
```

### Verify Tables Were Created

```bash
psql -d wearable_data -c "\dt"
```

**Expected Output:**
```
             List of relations
 Schema |      Name       | Type  |  Owner
--------+-----------------+-------+---------
 public | data_sources    | table | victor
 public | heart_rate      | table | victor
 public | hrv             | table | victor
 public | raw_uploads     | table | victor
 public | sleep_sessions  | table | victor
 public | steps           | table | victor
 public | users           | table | victor
 public | workouts        | table | victor
```

---

## Step 2: Configure Environment Variables

### Create .env file

```bash
cd backend
cp .env.example .env
```

### Edit .env file

**Minimum configuration for testing:**
```bash
# Database (update with your PostgreSQL credentials)
DB_HOST=localhost
DB_PORT=5432
DB_NAME=wearable_data
DB_USER=your_postgres_username
DB_PASSWORD=your_postgres_password

# JWT (use any secret for testing)
JWT_SECRET=test-secret-key-for-development-only
JWT_EXPIRES_IN=7d

# CORS
CORS_ORIGIN=http://localhost:3000

# Token Encryption (must be exactly 32 characters)
ENCRYPTION_KEY=12345678901234567890123456789012

# OAuth Providers (optional - only needed for OAuth testing)
FITBIT_CLIENT_ID=your_fitbit_client_id
FITBIT_CLIENT_SECRET=your_fitbit_client_secret
FITBIT_REDIRECT_URI=http://localhost:3001/api/v1/oauth/fitbit/callback

# Oura (optional)
OURA_CLIENT_ID=your_oura_client_id
OURA_CLIENT_SECRET=your_oura_client_secret
OURA_REDIRECT_URI=http://localhost:3001/api/v1/oauth/oura/callback

# WHOOP (optional)
WHOOP_CLIENT_ID=your_whoop_client_id
WHOOP_CLIENT_SECRET=your_whoop_client_secret
WHOOP_REDIRECT_URI=http://localhost:3001/api/v1/oauth/whoop/callback

# Google Fit (optional)
GOOGLE_FIT_CLIENT_ID=your_client_id.apps.googleusercontent.com
GOOGLE_FIT_CLIENT_SECRET=your_google_fit_client_secret
GOOGLE_FIT_REDIRECT_URI=http://localhost:3001/api/v1/oauth/googlefit/callback

# File Upload
MAX_FILE_SIZE=104857600
UPLOAD_DIR=./uploads
```

**Quick setup (just for testing uploads):**
```bash
echo 'NODE_ENV=development
PORT=3001
DB_HOST=localhost
DB_PORT=5432
DB_NAME=wearable_data
DB_USER='$(whoami)'
DB_PASSWORD=
JWT_SECRET=test-jwt-secret-key-change-in-production
JWT_EXPIRES_IN=7d
CORS_ORIGIN=http://localhost:3000
ENCRYPTION_KEY=12345678901234567890123456789012
MAX_FILE_SIZE=104857600
UPLOAD_DIR=./uploads' > .env
```

---

## Step 3: Start Backend Server

```bash
cd backend
npm run dev
```

**Expected Output:**
```
Server running on port 3001
Environment: development
CORS origin: http://localhost:3000
```

**Verify server is running:**
```bash
curl http://localhost:3001/health
```

**Expected Response:**
```json
{
  "status": "ok",
  "timestamp": "2025-12-10T...",
  "service": "wearable-data-api"
}
```

---

## Testing Milestone 3: OAuth APIs

### ⚠️ Current Limitation

Milestone 3 OAuth endpoints require JWT authentication, but **Milestone 7** (User Authentication) hasn't been implemented yet. We have two options:

### Option A: Create Mock User & JWT (Recommended)

**1. Create a test user in database:**
```bash
psql -d wearable_data
```

```sql
-- Inside psql:
INSERT INTO users (email, password_hash, name, email_verified)
VALUES (
  'test@example.com',
  '$2a$10$dummyhash',  -- Dummy password hash
  'Test User',
  true
)
RETURNING id;
```

**Copy the returned UUID**, then generate a JWT:

**2. Generate JWT Token:**

Create a file `backend/scripts/generate-jwt.js`:
```javascript
const jwt = require('jsonwebtoken');

const userId = 'PASTE_USER_ID_HERE'; // Replace with UUID from above
const secret = 'test-jwt-secret-key-change-in-production';

const token = jwt.sign({ userId }, secret, { expiresIn: '7d' });

console.log('JWT Token:');
console.log(token);
```

Run it:
```bash
cd backend
node scripts/generate-jwt.js
```

Copy the token output.

### Option B: Skip OAuth Testing (Test Upload Only)

You can skip OAuth testing for now and test Milestone 4 (uploads) which doesn't require OAuth credentials.

---

### Testing OAuth Flows (If you have credentials)

**1. Test Fitbit Authorization:**
```bash
# Replace YOUR_JWT_TOKEN with token from above
curl -i http://localhost:3001/api/v1/oauth/fitbit/authorize \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

**Expected:** Redirect (302) to Fitbit authorization page.

**2. Test Device List:**
```bash
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
     http://localhost:3001/api/v1/devices
```

**Expected Response:**
```json
{
  "success": true,
  "data": []
}
```

---

## Testing Milestone 4: Manual Upload Support

### Create Test Upload

**1. Get JWT Token** (same as above - create user & generate JWT)

**2. Prepare a test file:**

For testing, you can create a simple JSON file:

```bash
# Create test Xiaomi file
cat > test-xiaomi.json << 'EOF'
{
  "exportVersion": "1.0",
  "exportDate": "2025-12-10",
  "data": {
    "steps": [
      { "date": "2025-12-10", "count": 8542 },
      { "date": "2025-12-09", "count": 7234 }
    ],
    "heartRate": [
      { "timestamp": "2025-12-10T10:30:00+08:00", "value": 72 },
      { "timestamp": "2025-12-10T11:00:00+08:00", "value": 75 }
    ],
    "sleep": [
      {
        "startTime": "2025-12-09T23:00:00+08:00",
        "endTime": "2025-12-10T07:30:00+08:00",
        "deepSleep": 120,
        "lightSleep": 260,
        "remSleep": 90,
        "awake": 40,
        "score": 85
      }
    ]
  }
}
EOF
```

**3. Upload the file:**
```bash
curl -X POST http://localhost:3001/api/v1/upload \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "file=@test-xiaomi.json" \
  -F "device_type=xiaomi"
```

**Expected Response:**
```json
{
  "success": true,
  "data": {
    "upload_id": "uuid-here",
    "filename": "test-xiaomi.json",
    "file_size": 538,
    "status": "processing",
    "message": "File uploaded successfully. Processing in background."
  }
}
```

**4. Check processing status:**
```bash
# Replace UPLOAD_ID with the upload_id from response
curl -H "Authorization: Bearer YOUR_JWT_TOKEN" \
     http://localhost:3001/api/v1/upload/UPLOAD_ID/status
```

**Expected Response (when completed):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "filename": "test-xiaomi.json",
    "status": "completed",
    "records_processed": 5,
    "processing_started_at": "2025-12-10T...",
    "processing_completed_at": "2025-12-10T...",
    "error_message": null,
    "created_at": "2025-12-10T..."
  }
}
```

**5. Verify data was inserted:**
```bash
psql -d wearable_data
```

```sql
-- Check steps
SELECT * FROM steps ORDER BY created_at DESC LIMIT 5;

-- Check heart rate
SELECT * FROM heart_rate ORDER BY created_at DESC LIMIT 5;

-- Check sleep
SELECT * FROM sleep_sessions ORDER BY created_at DESC LIMIT 5;

-- Check upload record
SELECT * FROM raw_uploads ORDER BY created_at DESC LIMIT 1;
```

---

## Testing Different Device Types

### Test Apple Health (CSV format - simplified)

Create `test-apple.csv`:
```csv
type,value,unit,startDate,endDate
HKQuantityTypeIdentifierStepCount,542,count,2025-12-10 10:00:00,2025-12-10 11:00:00
HKQuantityTypeIdentifierHeartRate,72,count/min,2025-12-10 10:30:00,2025-12-10 10:30:00
```

**Note:** Full Apple Health export is XML in a ZIP file. For production testing, export real data from iPhone Health app.

### Test Health Connect (JSON)

Create `test-healthconnect.json`:
```json
{
  "dataType": "Steps",
  "records": [
    {
      "metadata": {
        "id": "test-1",
        "dataOrigin": "com.xiaomi.hm.health"
      },
      "startTime": "2025-12-10T10:00:00Z",
      "endTime": "2025-12-10T11:00:00Z",
      "count": 542
    }
  ]
}
```

Upload with `device_type=healthconnect`.

---

## Troubleshooting

### Database Connection Errors

**Error:** `connection refused`
```bash
# Check if PostgreSQL is running
brew services list | grep postgresql

# Or check with pg_isready
pg_isready
```

**Error:** `authentication failed`
- Update `DB_USER` and `DB_PASSWORD` in `.env`
- For local dev, you might not need a password: `DB_PASSWORD=`

### Upload Errors

**Error:** `ENOENT: no such file or directory`
- Ensure `uploads` directory exists:
```bash
mkdir -p backend/uploads
```

**Error:** `Invalid file type`
- Check allowed extensions: .zip, .fit, .csv, .xml, .tcx, .gpx, .json

**Error:** `File size exceeds limit`
- Max size is 100MB by default
- Adjust `MAX_FILE_SIZE` in `.env` (in bytes)

### JWT Token Errors

**Error:** `Invalid or expired token`
- Regenerate JWT with correct secret matching `.env`
- Ensure token hasn't expired (default: 7 days)

---

## Advanced Testing

### Test with Real Export Files

**Apple Health:**
1. Open Health app on iPhone
2. Tap Profile → Export All Health Data
3. Wait for export (may take 5 minutes)
4. Save `export.zip` file
5. Upload with `device_type=apple`

**Garmin:**
1. Log into Garmin Connect
2. Navigate to Activities
3. Select activity → Gear icon → Export Original
4. Download `.FIT` file
5. Upload with `device_type=garmin`

**Samsung Health:**
1. Open Samsung Health app
2. Profile → Settings → Download personal data
3. Request download, wait for email
4. Download ZIP file
5. Upload with `device_type=samsung`

---

## Monitoring & Logs

### View Backend Logs
Watch the terminal where `npm run dev` is running. You'll see:
```
Processing xiaomi file: test-xiaomi.json
Successfully processed 5 records from test-xiaomi.json
```

### Check Database Records
```sql
-- View all uploads
SELECT filename, status, records_processed, error_message
FROM raw_uploads
ORDER BY created_at DESC;

-- View connected data sources
SELECT type, connection_method, connection_status, last_sync_at
FROM data_sources;

-- Count records by type
SELECT 'heart_rate' as type, COUNT(*) FROM heart_rate
UNION ALL
SELECT 'hrv', COUNT(*) FROM hrv
UNION ALL
SELECT 'sleep_sessions', COUNT(*) FROM sleep_sessions
UNION ALL
SELECT 'steps', COUNT(*) FROM steps
UNION ALL
SELECT 'workouts', COUNT(*) FROM workouts;
```

---

## Quick Testing Script

Save as `backend/scripts/test-upload.sh`:
```bash
#!/bin/bash

# Configuration
API_URL="http://localhost:3001/api/v1"
JWT_TOKEN="YOUR_JWT_TOKEN_HERE"

# Create test file
cat > /tmp/test-data.json << 'EOF'
{
  "exportVersion": "1.0",
  "data": {
    "steps": [{ "date": "2025-12-10", "count": 10000 }]
  }
}
EOF

# Upload file
echo "Uploading file..."
RESPONSE=$(curl -s -X POST $API_URL/upload \
  -H "Authorization: Bearer $JWT_TOKEN" \
  -F "file=@/tmp/test-data.json" \
  -F "device_type=xiaomi")

echo "Response: $RESPONSE"

# Extract upload_id
UPLOAD_ID=$(echo $RESPONSE | grep -o '"upload_id":"[^"]*' | cut -d'"' -f4)

if [ -z "$UPLOAD_ID" ]; then
  echo "Failed to get upload_id"
  exit 1
fi

echo "Upload ID: $UPLOAD_ID"
echo "Waiting for processing..."

# Poll status
for i in {1..10}; do
  sleep 1
  STATUS=$(curl -s -H "Authorization: Bearer $JWT_TOKEN" \
    $API_URL/upload/$UPLOAD_ID/status)

  echo "Status check $i: $STATUS"

  if echo "$STATUS" | grep -q "completed"; then
    echo "✅ Upload completed successfully!"
    break
  elif echo "$STATUS" | grep -q "failed"; then
    echo "❌ Upload failed!"
    exit 1
  fi
done
```

Make executable and run:
```bash
chmod +x backend/scripts/test-upload.sh
./backend/scripts/test-upload.sh
```

---

## Success Criteria

✅ **Milestone 3 (OAuth APIs):**
- [ ] Backend server starts without errors
- [ ] OAuth authorize endpoint returns redirect
- [ ] Devices endpoint returns empty array
- [ ] Tokens stored encrypted in database (if full OAuth flow tested)

✅ **Milestone 4 (Manual Upload):**
- [ ] File upload endpoint accepts files
- [ ] Upload status returns "processing" → "completed"
- [ ] Records are inserted into database tables
- [ ] `records_processed` counter is accurate
- [ ] Different device types parse correctly

---

## Next Steps

After successful testing:
1. **Milestone 5:** Implement data query endpoints
2. **Milestone 6:** Build dashboard UI
3. **Milestone 7:** Implement user authentication (register/login)

---

**Last Updated:** December 10, 2025
**Author:** Claude Sonnet 4.5
