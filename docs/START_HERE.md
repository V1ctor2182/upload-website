# 🚀 Start Here - Testing Milestones 3 & 4

**Quick Reference:** Get up and running in 5 minutes!

---

## ✅ What's Already Done

- Backend implementation complete (OAuth APIs + Upload Support)
- All dependencies installed
- Configuration files created
- Test scripts ready
- Sample data prepared

## ⚠️ What You Need to Do

**You need to install PostgreSQL** - it's the only missing piece!

---

## Step-by-Step: Get Testing in 5 Minutes

### 1️⃣ Install PostgreSQL (2 minutes)

#### macOS - Postgres.app (Recommended)
```bash
# Download and install from:
open https://postgresapp.com/

# After installing:
# 1. Open Postgres.app
# 2. Click "Initialize"
# 3. Add to PATH:
sudo mkdir -p /etc/paths.d
echo /Applications/Postgres.app/Contents/Versions/latest/bin | sudo tee /etc/paths.d/postgresapp
```

#### macOS - Homebrew
```bash
brew install postgresql@14
brew services start postgresql@14
```

**Verify it worked:**
```bash
psql --version
# Should show: psql (PostgreSQL) 14.x or later
```

---

### 2️⃣ Setup Database (1 minute)

```bash
cd backend
chmod +x scripts/setup-database.sh
./scripts/setup-database.sh
```

This automatically:
- Creates `wearable_data` database
- Runs schema migrations
- Creates all 8 tables
- Verifies everything worked

---

### 3️⃣ Create Test User & JWT (1 minute)

```bash
# Still in backend directory

# Create test user (will output a UUID)
psql -d wearable_data -f scripts/create-test-user.sql

# Copy the UUID from output, then generate JWT:
node scripts/generate-jwt.js <paste-uuid-here>

# Example:
# node scripts/generate-jwt.js a1b2c3d4-e5f6-7890-abcd-ef1234567890
```

**💾 Save the JWT token** - copy it to a text file!

---

### 4️⃣ Start Backend Server (10 seconds)

```bash
# In backend directory
npm run dev
```

You should see:
```
Server running on port 3001
Environment: development
CORS origin: http://localhost:3000
```

**Leave this terminal running!**

---

### 5️⃣ Test Upload API (1 minute)

**Open a NEW terminal:**

```bash
cd backend
chmod +x scripts/test-upload.sh

# Replace <jwt-token> with your token from step 3:
./scripts/test-upload.sh <your-jwt-token>
```

This will automatically:
1. ✅ Test health endpoint
2. ✅ Verify authentication
3. ✅ Upload sample Xiaomi data (steps, heart rate, sleep)
4. ✅ Monitor processing status
5. ✅ Show results

**Expected output:**
```
=== Testing Wearable Data Upload API ===

1. Testing health endpoint...
✅ Server is running

2. Testing devices endpoint...
✅ Authentication working

3. Testing Xiaomi file upload...
✅ File uploaded successfully
Upload ID: abc123...

4. Checking processing status...
Check 1: Status = processing, Records = 0
Check 2: Status = completed, Records = 9
✅ Upload completed successfully!
Records processed: 9
```

---

### 6️⃣ Verify Data in Database (30 seconds)

```bash
psql -d wearable_data
```

Then run these queries:

```sql
-- Check steps
SELECT date, count FROM steps ORDER BY date DESC LIMIT 5;

-- Check heart rate
SELECT timestamp, value FROM heart_rate ORDER BY timestamp DESC LIMIT 5;

-- Check sleep
SELECT start_time, end_time, sleep_score
FROM sleep_sessions
ORDER BY start_time DESC LIMIT 5;

-- Check upload record
SELECT filename, status, records_processed
FROM raw_uploads
ORDER BY created_at DESC LIMIT 1;

-- Exit
\q
```

---

## 🎉 Success Criteria

You're all set if you see:

- ✅ Backend server running on port 3001
- ✅ Health endpoint returns `{"status": "ok"}`
- ✅ Upload completes with status "completed"
- ✅ 9 records processed (3 steps + 4 heart rate + 2 sleep)
- ✅ Data visible in database tables

---

## 📚 Documentation

- **[START_HERE.md](START_HERE.md)** ← You are here
- **[QUICKSTART.md](QUICKSTART.md)** - Alternative quick start guide
- **[TESTING.md](TESTING.md)** - Comprehensive testing guide (13KB)
- **[TESTING_SETUP_COMPLETE.md](TESTING_SETUP_COMPLETE.md)** - Full implementation details

---

## 🛠️ Troubleshooting

### PostgreSQL not found
```bash
# Check if running:
psql --version

# If not found, see Step 1 above
```

### Database creation fails
```bash
# Manually create:
createdb wearable_data
psql -d wearable_data -f backend/migrations/001_init_schema.sql
```

### Backend won't start
```bash
# Check if dependencies installed:
cd backend
npm install

# Create uploads directory:
mkdir -p uploads
```

### Authentication fails (401 error)
```bash
# Regenerate JWT token:
node scripts/generate-jwt.js <user-id>

# Make sure JWT_SECRET in .env matches
```

### Upload fails
```bash
# Check if uploads directory exists:
ls -la backend/uploads

# If not, create it:
mkdir -p backend/uploads
```

---

## 🧪 What to Test

### Milestone 3: OAuth APIs

**Available endpoints:**
```bash
# Get connected devices (requires JWT)
curl -H "Authorization: Bearer <jwt>" \
  http://localhost:3001/api/v1/devices

# Start OAuth flow (requires OAuth credentials in .env)
curl -H "Authorization: Bearer <jwt>" \
  http://localhost:3001/api/v1/oauth/fitbit/authorize
```

**OAuth Providers Implemented:**
- Fitbit (intraday HR, sleep stages, activity)
- Oura Ring (sleep, HRV, readiness)
- WHOOP (recovery, workouts, cycles)
- Google Fit (steps, HR, sleep)

**Note:** Full OAuth testing requires API credentials from providers. Add them to `backend/.env` if you have them.

### Milestone 4: Manual Upload

**Supported device types:**
- `xiaomi` - Xiaomi Mi Fitness JSON
- `apple` - Apple Health export.zip
- `garmin` - Garmin .FIT files
- `samsung` - Samsung Health ZIP
- `healthconnect` - Health Connect JSON
- `polar` / `suunto` - TCX or CSV files

**Test different device types:**
```bash
# Test Health Connect
curl -X POST http://localhost:3001/api/v1/upload \
  -H "Authorization: Bearer <jwt>" \
  -F "file=@scripts/test-healthconnect.json" \
  -F "device_type=healthconnect"
```

---

## 🎯 Next Steps

After successful testing:

1. **Milestone 5:** Data Query APIs
   - Aggregation endpoints
   - Date range queries
   - Export functionality

2. **Milestone 6:** Dashboard UI
   - React visualization components
   - Charts and graphs
   - Device connection UI

3. **Milestone 7:** User Authentication
   - Register/Login endpoints
   - Password hashing
   - Session management

---

## 📊 What's Implemented

### Backend Features
- ✅ PostgreSQL database with 8 tables
- ✅ JWT authentication middleware
- ✅ AES-256-GCM token encryption
- ✅ OAuth 2.0 flows for 4 providers
- ✅ File upload with Multer
- ✅ 7 device parsers (1,180+ lines of code)
- ✅ Async background processing
- ✅ Status tracking
- ✅ Batch processing for large files

### API Endpoints
- ✅ `GET /health` - Health check
- ✅ `GET /api/v1` - API info
- ✅ `GET /api/v1/devices` - List devices
- ✅ `GET /api/v1/oauth/:provider/authorize` - Start OAuth
- ✅ `GET /api/v1/oauth/:provider/callback` - OAuth callback
- ✅ `DELETE /api/v1/oauth/:provider/disconnect` - Disconnect
- ✅ `POST /api/v1/upload` - Upload file
- ✅ `GET /api/v1/upload/:id/status` - Check status

### Data Types Supported
- ✅ Steps (daily counts)
- ✅ Heart Rate (time-series, resting)
- ✅ Sleep Sessions (stages, efficiency, score)
- ✅ Workouts (type, duration, calories, distance, HR)
- ✅ HRV (time-series)

---

## 🆘 Need Help?

1. Read [TESTING.md](TESTING.md) for detailed instructions
2. Check troubleshooting section above
3. Verify PostgreSQL is installed: `psql --version`
4. Check server logs for error messages
5. Ensure JWT token hasn't expired (7 day default)

---

**Last Updated:** December 11, 2025
**Estimated Time:** 5-10 minutes total
**Status:** Ready for testing after PostgreSQL installation

---

## ⚡ Quick Command Reference

```bash
# Install PostgreSQL (macOS Homebrew)
brew install postgresql@14 && brew services start postgresql@14

# Setup everything
cd backend
./scripts/setup-database.sh
psql -d wearable_data -f scripts/create-test-user.sql
node scripts/generate-jwt.js <user-id>

# Start & test
npm run dev  # Terminal 1
./scripts/test-upload.sh <jwt>  # Terminal 2
```

🎉 **That's it! You're ready to test Milestones 3 & 4!**
