# Sync System Implementation Summary

## What Was Implemented

A complete data synchronization system for OAuth-connected wearable devices (Fitbit, Oura, WHOOP).

## Files Created/Modified

### New Files
1. **`backend/migrations/002_add_unique_constraints.sql`**
   - Adds unique constraints to prevent duplicate data
   - Enables `INSERT ... ON CONFLICT DO NOTHING` pattern

2. **`backend/src/jobs/syncScheduler.ts`**
   - Cron-based scheduler (runs every 6 hours)
   - Manual sync functions for API endpoints
   - Error handling and rate limiting

3. **`backend/src/routes/sync.ts`**
   - API endpoints for manual sync control
   - Sync status endpoint
   - Admin sync-all endpoint

4. **`backend/migrations/README.md`**
   - Migration instructions and documentation

5. **`docs/SYNC_SYSTEM.md`**
   - Complete sync system documentation
   - Architecture diagrams
   - API usage examples
   - Troubleshooting guide

### Modified Files
1. **`backend/src/providers/whoop.ts`**
   - Updated `fetchData()` to use `last_sync_at`
   - Now fetches delta data instead of fixed "yesterday"

2. **`backend/src/providers/fitbit.ts`**
   - Updated `fetchData()` to use `last_sync_at`
   - Syncs date range since last sync

3. **`backend/src/providers/oura.ts`**
   - Updated `fetchData()` to use `last_sync_at`
   - Fetches only new data since last sync

4. **`backend/src/index.ts`**
   - Added `syncRoutes` import and route registration
   - Initialized `syncScheduler` on server start

5. **`backend/package.json`**
   - Added `node-cron` dependency
   - Added `@types/node-cron` dev dependency

## How It Works

### 1. OAuth Flow → Initial Sync
```
User connects device via OAuth
    ↓
handleCallback() stores tokens
    ↓
fetchHistoricalData() pulls last 30 days
    ↓
Updates last_sync_at timestamp
```

### 2. Scheduled Sync (Every 6 Hours)
```
Cron job triggers at 00:00, 06:00, 12:00, 18:00
    ↓
Query data_sources where last_sync_at > 6 hours ago
    ↓
For each source: fetchData(userId, sourceId)
    ↓
Provider uses last_sync_at to fetch only new data
    ↓
Insert with ON CONFLICT DO NOTHING (deduplication)
    ↓
Update last_sync_at
```

### 3. Manual Sync (API)
```
POST /api/v1/sync/user/:userId/:provider
    ↓
Immediately triggers fetchData() for that source
    ↓
Returns success/failure response
```

## API Endpoints

### Sync User Data Source
```bash
POST /api/v1/sync/user/:userId/:provider
```

Example:
```bash
curl -X POST http://localhost:3001/api/v1/sync/user/123e4567-e89b-12d3-a456-426614174000/fitbit
```

### Get Sync Status
```bash
GET /api/v1/sync/status/:userId
```

### Sync All Sources (Admin)
```bash
POST /api/v1/sync/all
```

## Database Changes

### Unique Constraints Added

| Table            | Unique Key                                     |
|------------------|------------------------------------------------|
| `sleep_sessions` | `(user_id, source_id, start_time)`            |
| `heart_rate`     | `(user_id, source_id, timestamp, resting_hr)` |
| `hrv`            | `(user_id, source_id, timestamp)`             |
| `workouts`       | `(user_id, source_id, start_time)`            |
| `steps`          | `(user_id, source_id, date, hour)`            |

## Next Steps

### 1. Run Database Migration
```bash
cd backend
psql $DATABASE_URL -f migrations/002_add_unique_constraints.sql
```

### 2. Start Server
```bash
npm run dev
```

You should see:
```
[Sync] Initializing data sync scheduler...
[Sync] ✓ Scheduler initialized - syncing every 6 hours
Server running on port 3001
```

### 3. Test Manual Sync
```bash
# Get a user ID
psql $DATABASE_URL -c "SELECT id FROM users LIMIT 1;"

# Trigger sync
curl -X POST http://localhost:3001/api/v1/sync/user/YOUR_USER_ID/fitbit

# Check status
curl http://localhost:3001/api/v1/sync/status/YOUR_USER_ID
```

## Key Features

✅ **Automatic scheduled syncs** every 6 hours
✅ **Delta syncs** using `last_sync_at` (only fetch new data)
✅ **Deduplication** via unique constraints
✅ **Manual sync API** for user control
✅ **Error handling** for auth failures
✅ **Rate limiting** protection (1s delay between syncs)
✅ **Timezone consistency** (all UTC)
✅ **Comprehensive logging**

## Answers to Your Questions

### Q1: Do providers push data automatically after OAuth?
**No.** OAuth only grants permission. You must pull data on a schedule.

### Q2: Webhook pattern?
**Yes, webhooks are signals only.** When webhook received → trigger `fetchData()` to pull actual data.

### Q3: Standard sync approach?
**Implemented:** Periodic cron jobs (6 hours) + manual API + delta syncs using `last_sync_at`.

### Q4: Suggested sync frequency?
**6-12 hours** for most providers. Current: 6 hours (covers all providers).

### Q5: How to handle initial sync?
**Implemented:** `fetchHistoricalData()` pulls last 30 days after OAuth.

### Q6: How to store last sync timestamps?
**Implemented:** `data_sources.last_sync_at` column, updated after each sync.

### Q7: How to avoid duplicates?
**Implemented:** Unique constraints + `INSERT ... ON CONFLICT DO NOTHING`.

### Q8: Typical sync pipeline?
**Implemented:** OAuth → store tokens → scheduled jobs → fetch deltas → normalize → save with deduplication → update last_sync_at.

## Future Enhancements

1. **Webhooks** (Fitbit, Oura support them)
   - Real-time sync instead of polling
   - Reduce API calls

2. **Job Queue** (BullMQ + Redis)
   - Better scalability
   - Retry logic
   - Priority queues
   - Monitoring dashboard

3. **Configurable Sync Intervals**
   - Per-provider frequencies
   - User-controlled sync preferences

4. **Sync Metrics**
   - Track sync success/failure rates
   - Monitor API rate limits
   - Alert on auth failures

## Documentation

- **Full documentation**: `docs/SYNC_SYSTEM.md`
- **Migration guide**: `backend/migrations/README.md`
- **API examples**: See SYNC_SYSTEM.md

## Build Status

✅ TypeScript compilation successful
✅ No errors or warnings
✅ Ready for deployment
