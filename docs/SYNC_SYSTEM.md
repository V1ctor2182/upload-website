# Data Sync System Documentation

## Overview

The sync system automatically and manually synchronizes data from OAuth-connected wearable devices (Fitbit, Oura, WHOOP, Garmin). This document explains how the sync system works and how to use it.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Sync Triggers                          │
├─────────────────┬──────────────────┬────────────────────────┤
│ 1. Scheduled    │ 2. Manual API    │ 3. Webhooks (future)  │
│    (Cron)       │    Request       │                        │
└────────┬────────┴────────┬─────────┴────────────────────────┘
         │                 │
         ▼                 ▼
    ┌────────────────────────────┐
    │   syncScheduler.ts         │
    │   - Query data_sources     │
    │   - Call provider.fetchData│
    └────────┬───────────────────┘
             │
             ▼
    ┌────────────────────────────┐
    │   Provider (Fitbit/Oura)   │
    │   - Use last_sync_at       │
    │   - Fetch delta data       │
    │   - Normalize data         │
    └────────┬───────────────────┘
             │
             ▼
    ┌────────────────────────────┐
    │   Database                 │
    │   - INSERT ... ON CONFLICT │
    │   - Update last_sync_at    │
    └────────────────────────────┘
```

## Components

### 1. Cron Scheduler (`backend/src/jobs/syncScheduler.ts`)

**Schedule**: Runs every 6 hours at 00:00, 06:00, 12:00, 18:00

**What it does**:
- Queries all OAuth data sources where:
  - `connection_method = 'oauth'`
  - `connection_status = 'connected'`
  - `last_sync_at` is NULL or older than 6 hours
- Calls `fetchData()` for each provider
- Handles auth failures (marks as 'error' status)
- Adds 1-second delay between syncs to avoid rate limiting

### 2. Provider `fetchData()` Methods

Updated in:
- `backend/src/providers/whoop.ts`
- `backend/src/providers/fitbit.ts`
- `backend/src/providers/oura.ts`

**How it works**:
```typescript
// Use last_sync_at to fetch only new data
const startDate = dataSource.lastSyncAt
  ? new Date(dataSource.lastSyncAt)
  : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000); // 7 days ago if never synced

const endDate = new Date();

// Fetch data between startDate and endDate
await this.fetchSleep(userId, sourceId, accessToken, startDate, endDate);
// ... other data types

// Update last_sync_at timestamp
await updateLastSync(sourceId);
```

### 3. Deduplication (Database Unique Constraints)

**Migration**: `backend/migrations/002_add_unique_constraints.sql`

Unique constraints prevent duplicate data when syncing:

| Table            | Unique Key                                     |
|------------------|------------------------------------------------|
| `sleep_sessions` | `(user_id, source_id, start_time)`            |
| `heart_rate`     | `(user_id, source_id, timestamp, resting_hr)` |
| `hrv`            | `(user_id, source_id, timestamp)`             |
| `workouts`       | `(user_id, source_id, start_time)`            |
| `steps`          | `(user_id, source_id, date, hour)`            |

All INSERT statements use `ON CONFLICT DO NOTHING` to silently skip duplicates.

### 4. Manual Sync API (`backend/src/routes/sync.ts`)

Three endpoints for manual control:

#### a) Sync specific user's data source
```bash
POST /api/v1/sync/user/:userId/:provider

# Example
curl -X POST http://localhost:3001/api/v1/sync/user/123e4567-e89b-12d3-a456-426614174000/fitbit
```

#### b) Sync all connected data sources (admin)
```bash
POST /api/v1/sync/all

curl -X POST http://localhost:3001/api/v1/sync/all
```

#### c) Get sync status for a user
```bash
GET /api/v1/sync/status/:userId

curl http://localhost:3001/api/v1/sync/status/123e4567-e89b-12d3-a456-426614174000
```

Response:
```json
{
  "userId": "123e4567-e89b-12d3-a456-426614174000",
  "dataSources": [
    {
      "provider": "fitbit",
      "status": "connected",
      "lastSyncAt": "2025-12-12T06:00:00.000Z",
      "updatedAt": "2025-12-12T06:05:23.000Z"
    },
    {
      "provider": "oura",
      "status": "connected",
      "lastSyncAt": "2025-12-12T06:00:15.000Z",
      "updatedAt": "2025-12-12T06:05:30.000Z"
    }
  ]
}
```

## Setup Instructions

### 1. Run Database Migration

Apply the unique constraints migration:

```bash
cd backend
psql $DATABASE_URL -f migrations/002_add_unique_constraints.sql
```

Or manually connect to your database:
```bash
psql -h localhost -U postgres -d wearable_data -f migrations/002_add_unique_constraints.sql
```

### 2. Start the Server

The sync scheduler starts automatically when the server starts:

```bash
cd backend
npm run dev
```

You should see:
```
[Sync] Initializing data sync scheduler...
[Sync] ✓ Scheduler initialized - syncing every 6 hours at 00:00, 06:00, 12:00, 18:00
Server running on port 3001
```

### 3. Verify Sync is Working

Check logs for sync activity:
```
[Sync] Starting scheduled sync for all OAuth data sources...
[Sync] Found 3 data source(s) to sync
[Sync] Starting sync for fitbit (user: 123e4567-...)
[Sync] ✓ Successfully synced fitbit for user 123e4567-...
[Sync] Starting sync for oura (user: 123e4567-...)
[Sync] ✓ Successfully synced oura for user 123e4567-...
[Sync] Completed scheduled sync
```

## Sync Frequencies

| Provider | Recommended Frequency | Reason                              |
|----------|-----------------------|-------------------------------------|
| Fitbit   | 6-12 hours           | Daily summaries, rate limits        |
| Oura     | 12-24 hours          | Daily summaries ready ~noon         |
| WHOOP    | 6-12 hours           | Recovery scores update in morning   |
| Garmin   | 12-24 hours          | Activity summaries                  |

**Current setting**: 6 hours (covers all providers)

## Customizing Sync Frequency

Edit `backend/src/jobs/syncScheduler.ts`:

```typescript
// Current: Every 6 hours
cron.schedule('0 */6 * * *', async () => {
  await syncAllDataSources();
});

// Examples:
// Every hour: '0 * * * *'
// Every 12 hours: '0 */12 * * *'
// Daily at 6am: '0 6 * * *'
// Every 30 minutes: '*/30 * * * *'
```

Also update the SQL query interval to match:
```sql
WHERE last_sync_at < NOW() - INTERVAL '6 hours'
```

## Error Handling

### Authentication Failures

If OAuth tokens expire or are revoked:
- Provider throws 401/403 error
- System marks data source as `connection_status = 'error'`
- User needs to re-authenticate via OAuth flow

### Rate Limiting

- 1-second delay between each provider sync
- Adjust in `syncScheduler.ts` if needed:
  ```typescript
  await new Promise(resolve => setTimeout(resolve, 1000)); // 1 second
  ```

### Failed Syncs

- Individual sync failures are logged but don't stop other syncs
- Check `connection_status` in `data_sources` table
- Use `/api/v1/sync/status/:userId` to monitor

## Timezone Handling

**All timestamps stored in UTC**:
- Provider APIs return ISO 8601 timestamps (UTC)
- Database columns are `TIMESTAMP` (UTC)
- Convert to user's timezone at query time, not storage

Example query-time conversion:
```sql
SELECT
  start_time AT TIME ZONE 'America/New_York' as local_start_time,
  duration_minutes
FROM sleep_sessions
WHERE user_id = $1
```

## Future Enhancements

### Webhook Support (Recommended)

Instead of polling every 6 hours, use webhooks for real-time sync:

**Fitbit Webhooks**:
```typescript
// backend/src/routes/webhooks.ts
router.post('/webhooks/fitbit', async (req, res) => {
  // Verify signature
  // Extract userId
  // Trigger sync
  await syncUserDataSource(userId, 'fitbit');
  res.status(204).send();
});
```

**Oura Webhooks**: Similar pattern

**WHOOP**: No webhooks (must poll)

### Job Queue (Production)

For better scalability, use BullMQ/Redis:

```typescript
import Queue from 'bull';

const syncQueue = new Queue('data-sync', process.env.REDIS_URL);

syncQueue.process(async (job) => {
  const { userId, sourceId, provider } = job.data;
  await providers[provider].fetchData(userId, sourceId);
});

// Add job
await syncQueue.add({ userId, sourceId, provider: 'fitbit' });
```

Benefits:
- Retry failed jobs
- Job priorities
- Rate limiting
- Dashboard monitoring

## Testing

### Manual Sync Test

```bash
# Get your userId from the database
psql $DATABASE_URL -c "SELECT id FROM users LIMIT 1;"

# Trigger manual sync
curl -X POST http://localhost:3001/api/v1/sync/user/YOUR_USER_ID/fitbit

# Check sync status
curl http://localhost:3001/api/v1/sync/status/YOUR_USER_ID
```

### Check last_sync_at Updates

```sql
SELECT type, connection_status, last_sync_at
FROM data_sources
WHERE user_id = 'YOUR_USER_ID';
```

## Troubleshooting

### Sync not running

1. Check server logs for scheduler initialization
2. Verify `initializeSyncScheduler()` is called in `index.ts`
3. Check cron pattern is valid

### No data syncing

1. Check `connection_status = 'connected'`
2. Verify OAuth tokens are valid
3. Check provider API rate limits
4. Review provider-specific logs

### Duplicate data appearing

1. Ensure migration 002 was applied
2. Verify unique constraints exist:
   ```sql
   \d+ sleep_sessions  -- Check constraints
   ```
3. Check INSERT statements use `ON CONFLICT DO NOTHING`

## Summary

The sync system provides:
- ✅ Automatic scheduled syncs every 6 hours
- ✅ Manual sync API endpoints
- ✅ Delta syncs using `last_sync_at`
- ✅ Deduplication via unique constraints
- ✅ Error handling for auth failures
- ✅ Rate limiting protection
- ✅ UTC timezone consistency

**Next steps**:
1. Run the database migration
2. Start the server
3. Monitor sync logs
4. Consider adding webhooks for real-time sync
5. Consider job queue for production scale
