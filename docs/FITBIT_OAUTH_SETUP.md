# Fitbit OAuth Setup Guide

## Problem
Getting error: `unauthorized_client - Invalid client_id` when trying to connect Fitbit.

## Root Cause
The `.env.example` file contains placeholder credentials. You need to register a Fitbit OAuth application to get real credentials.

## Solution: Register a Fitbit OAuth Application

### Step 1: Create a Fitbit Developer Account

1. Go to https://dev.fitbit.com/
2. Click **Register** (top right)
3. Sign in with your Fitbit account (or create one at https://www.fitbit.com/)
4. Agree to the Terms of Service

### Step 2: Register a New Application

1. Once logged in, go to https://dev.fitbit.com/apps/new
2. Fill out the application form:

   **Application Name:**
   ```
   SEA Lab Health Data Collector
   ```

   **Description:**
   ```
   Columbia University SEA Lab research platform for collecting wearable health data
   ```

   **Application Website:**
   ```
   http://localhost:3000
   ```
   (For development. In production, use your actual domain)

   **Organization:**
   ```
   Columbia University SEA Lab
   ```

   **Organization Website:**
   ```
   https://www.cs.columbia.edu/
   ```

   **OAuth 2.0 Application Type:**
   - Select: **Server**

   **Redirect URL:**
   ```
   http://localhost:3001/api/v1/oauth/fitbit/callback
   ```
   **IMPORTANT:** This must match exactly what your backend expects!

   **Default Access Type:**
   - Select: **Read-Only**

3. Agree to the Terms of Service
4. Click **Register**

### Step 3: Get Your Credentials

After registration, you'll see your application details:

```
OAuth 2.0 Client ID:     23ABCD  (8 character string)
Client Secret:           a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6  (32 character hex)
```

**Copy these values!** You'll need them for your `.env` file.

### Step 4: Update Your Backend .env File

1. Open `backend/.env` (not `.env.example`)
2. Update these three lines with your real credentials:

```bash
# Fitbit OAuth (dev.fitbit.com)
FITBIT_CLIENT_ID=23ABCD
FITBIT_CLIENT_SECRET=a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6
FITBIT_REDIRECT_URI=http://localhost:3001/api/v1/oauth/fitbit/callback
```

### Step 5: Restart Your Backend Server

```bash
cd backend
npm run dev
```

The server will now use your real Fitbit credentials.

### Step 6: Test the OAuth Flow

1. Go to http://localhost:3000/devices
2. Click **Connect with Fitbit**
3. You should now be redirected to Fitbit's authorization page
4. Authorize the app
5. You'll be redirected back to your confirmation page

---

## Troubleshooting

### Error: "Invalid redirect_uri"

**Problem:** Fitbit says the redirect URI doesn't match.

**Solution:**
- Check that `FITBIT_REDIRECT_URI` in `.env` exactly matches what you entered on dev.fitbit.com
- Must be: `http://localhost:3001/api/v1/oauth/fitbit/callback`
- No trailing slash!

### Error: "unauthorized_client - Invalid client_id"

**Problem:** The client ID is wrong or not found.

**Solution:**
- Double-check you copied the Client ID correctly from dev.fitbit.com
- Make sure there are no extra spaces or newlines
- Restart your backend server after updating `.env`

### Error: "invalid_grant" during token exchange

**Problem:** The authorization code has expired or been used.

**Solution:**
- Try the OAuth flow again (codes expire after 10 minutes)
- Check that your system clock is accurate

### Still getting "Invalid client_id" after setup

**Solution:**
1. Verify `.env` file is in `backend/.env` (not `backend/.env.example`)
2. Check for typos in the client ID
3. Restart the backend server
4. Try the OAuth flow in an incognito/private browser window

---

## Production Setup

When deploying to production, you'll need to:

1. **Update Redirect URI** on dev.fitbit.com:
   ```
   https://api.yourdomain.com/api/v1/oauth/fitbit/callback
   ```

2. **Update Application Website**:
   ```
   https://yourdomain.com
   ```

3. **Update backend/.env** for production:
   ```bash
   FITBIT_REDIRECT_URI=https://api.yourdomain.com/api/v1/oauth/fitbit/callback
   ```

4. **Use HTTPS** (required for OAuth in production)

---

## Required Fitbit Scopes

The application requests these scopes (line 34 in [fitbit.ts](../backend/src/providers/fitbit.ts)):

```typescript
scope: 'activity heartrate sleep profile'
```

This grants access to:
- **activity** - Steps, calories, distance, active minutes
- **heartrate** - Heart rate data (intraday & resting HR)
- **sleep** - Sleep sessions, stages, efficiency
- **profile** - User's timezone, age (for data normalization)

---

## Rate Limits

Fitbit API has rate limits:
- **150 requests per hour** per user
- Our sync job fetches 3 endpoints per day (heart rate, sleep, activity)
- For 30-day historical fetch: 90 requests (well under limit)
- For daily sync: 3 requests per user per day

---

## Next Steps

Once Fitbit OAuth is working:
1. Test with other providers (Oura, WHOOP, Google Fit)
2. Set up proper .env files for each provider
3. Implement webhook endpoints for real-time sync
4. Add token refresh logic before expiration

---

## Related Files

- [backend/src/providers/fitbit.ts](../backend/src/providers/fitbit.ts) - Fitbit OAuth implementation
- [backend/src/routes/oauth.ts](../backend/src/routes/oauth.ts) - OAuth routes
- [backend/.env.example](../backend/.env.example) - Environment variable template
- [docs/OAUTH_FIX.md](./OAUTH_FIX.md) - OAuth connection flow documentation
