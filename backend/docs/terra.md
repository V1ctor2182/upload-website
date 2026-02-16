# Terra API Integration

## What is Terra?

Terra is a unified API that connects to 500+ wearable devices through a single integration. Instead of maintaining separate OAuth flows for Garmin, Fitbit, Withings, Polar, etc., Terra handles all the device connections and pushes data to your backend via webhooks.

## How It Works

```
Traditional OAuth Flow:
  User -> Your App -> Provider OAuth -> Poll Provider API -> Database

Terra Flow:
  User -> Your App -> Terra Widget -> Terra handles OAuth
  Terra -> Webhook -> Your Backend -> Database
```

Key differences:
1. **Widget-based connection**: Users connect via Terra's hosted widget, not direct OAuth
2. **Webhook-driven data**: Terra pushes data to you (no polling needed)
3. **Standardized format**: All providers return the same JSON structure

---

## Setup Steps

### 1. Create Terra Account

1. Go to https://dashboard.tryterra.co
2. Create an application
3. Note your credentials:
   - **API Key** (x-api-key header)
   - **Dev ID** (for client initialization)
   - **Signing Secret** (for webhook verification)

### 2. Configure Environment Variables

Add to your `.env`:

```env
TERRA_API_KEY=your_api_key_here
TERRA_DEV_ID=your_dev_id_here
TERRA_SIGNING_SECRET=your_signing_secret_here
```

### 3. Run Database Migration

```bash
psql -U postgres -d wearable_data -f backend/migrations/010_terra_integration.sql
```

This creates:
- `terra_user_mappings` - Links your user IDs to Terra's user IDs
- `terra_webhook_events` - Tracks processed webhooks for idempotency
- Updates `connection_method` constraint to allow `'terra'`

### 4. Configure Webhook URL in Terra Dashboard

Set your webhook endpoint:
```
https://your-domain.com/api/v1/webhooks/terra
```

For local development, use ngrok or similar:
```bash
ngrok http 3001
# Then set: https://abc123.ngrok.io/api/v1/webhooks/terra
```

### 5. Enable Providers

In Terra dashboard, enable the providers you want to support:
- Garmin
- Withings
- Polar
- Suunto
- Xiaomi
- Samsung
- etc.

---

## User Connection Flow

1. User clicks "Connect via Terra" on `/devices` page
2. Frontend calls `GET /api/v1/oauth/terra/widget-session`
3. Backend generates widget URL with your user ID as `reference_id`
4. User is redirected to Terra widget
5. User selects their device and authorizes
6. Terra sends `user_reauth` webhook with:
   - `user.user_id` (Terra's ID)
   - `user.reference_id` (your user ID)
   - `user.provider` (e.g., "GARMIN")
7. Backend creates mapping in `terra_user_mappings`
8. Backend triggers historical data fetch (last 30 days)
9. User is redirected back to `/devices?connected=terra&status=success`

---

## Webhook Events

Terra sends these webhook types:

| Event | Description | Action |
|-------|-------------|--------|
| `user_reauth` | User connected/reconnected | Create user mapping, fetch historical data |
| `activity` | Activity/workout data | Store in `workouts`, `steps` tables |
| `sleep` | Sleep session data | Store in `sleep_sessions` table |
| `body` | Body metrics (HR, HRV, weight) | Store in `heart_rate`, `hrv` tables |
| `daily` | Daily summary | Store aggregated daily metrics |
| `deauth` | User disconnected | Mark data source as disconnected |

### Webhook Security

All webhooks are verified using HMAC-SHA256:

```
Header: terra-signature: t=timestamp,v1=signature
Signature = HMAC-SHA256(timestamp + "." + payload, signing_secret)
```

The backend verifies:
1. Signature matches
2. Timestamp is within 5 minutes (prevents replay attacks)

### Idempotency

Webhooks are deduplicated using payload hash stored in `terra_webhook_events`. If Terra retries a failed webhook, it won't be processed twice.

---

## Data Mapping

Terra's standardized JSON is mapped to your existing tables:

| Terra Data | Your Table | Fields |
|------------|------------|--------|
| `activity.distance_data.steps` | `steps` | date, count |
| `activity.metadata.*` | `workouts` | start_time, end_time, type, calories |
| `sleep.sleep_durations_data.*` | `sleep_sessions` | duration, deep, light, rem, awake |
| `body.heart_rate_data.heart_rate_samples` | `heart_rate` | timestamp, value |
| `body.heart_rate_data.hrv_samples` | `hrv` | timestamp, rmssd, sdnn |

---

## Provider Mapping

Terra provider names are mapped to your `data_sources.type` enum:

| Terra Provider | Your Type |
|----------------|-----------|
| GARMIN | garmin |
| FITBIT | fitbit |
| OURA | oura |
| WHOOP | whoop |
| GOOGLE | googlefit |
| POLAR | polar |
| WITHINGS | polar |
| SAMSUNG | samsung |
| XIAOMI | xiaomi |

---

## Key Files

| File | Purpose |
|------|---------|
| `backend/src/services/terraService.ts` | Widget sessions, signature verification, user mapping |
| `backend/src/routes/webhooks.ts` | Public webhook endpoint |
| `backend/src/providers/terra.ts` | Data mapping from Terra to DB |
| `backend/migrations/010_terra_integration.sql` | Database schema |

---

## Differences from Direct OAuth

| Aspect | Direct OAuth (Fitbit, etc.) | Terra |
|--------|----------------------------|-------|
| Connection | Your OAuth flow | Terra widget |
| Data retrieval | Poll API | Webhooks push to you |
| Token management | You refresh tokens | Terra handles it |
| Rate limits | Per-provider limits | Terra handles it |
| Sync scheduling | You schedule polls | Real-time via webhooks |
| Manual sync | Supported | Not needed (data pushed automatically) |

---

## Troubleshooting

### Webhooks not arriving

1. Check webhook URL is correct in Terra dashboard
2. Verify endpoint is publicly accessible (not localhost)
3. Check server logs for incoming requests
4. Verify TERRA_SIGNING_SECRET matches dashboard

### Signature verification failing

1. Ensure raw body is used (not parsed JSON)
2. Check TERRA_SIGNING_SECRET is correct
3. Verify server clock is synchronized (timestamp check)

### User mapping not created

1. Check `reference_id` is being passed to widget session
2. Verify `user_reauth` webhook is being received
3. Check database for errors in terra_user_mappings insert

### Historical data not appearing

1. Check logs for "Fetching historical data" message
2. Verify Terra API credentials are correct
3. Some providers may have limited historical data

---

## Cost Considerations

Terra pricing is typically based on:
- Number of connected users
- API calls made
- Data volume

Check https://tryterra.co/pricing for current rates.

---

## Testing Webhooks Locally

1. Use ngrok to expose local server:
   ```bash
   ngrok http 3001
   ```

2. Update Terra dashboard with ngrok URL

3. Connect a test device through the widget

4. Monitor logs for webhook events:
   ```bash
   tail -f backend/logs/combined.log
   ```

5. Or manually send test webhook:
   ```bash
   curl -X POST http://localhost:3001/api/v1/webhooks/terra \
     -H "Content-Type: application/json" \
     -H "terra-signature: t=1234567890,v1=test" \
     -d '{"type":"activity","user":{"user_id":"test"}}'
   ```
   (Note: This will fail signature verification - for testing only)
