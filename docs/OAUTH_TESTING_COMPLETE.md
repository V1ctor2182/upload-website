# ✅ OAuth Configuration & Testing Complete!

**Date:** December 11, 2025
**Status:** All OAuth providers configured and tested

---

## 🎉 What's Configured

### OAuth Providers (3/4)

#### ✅ Fitbit
- **Client ID:** `23TMHK`
- **Status:** Configured and tested
- **Authorization URL:** Working ✅
- **Scopes:** activity, heartrate, sleep, profile

#### ✅ Oura Ring
- **Client ID:** `db0bf261-82b0-4f96-aa12-174fbd2f265f`
- **Status:** Configured and tested
- **Authorization URL:** Working ✅
- **Scopes:** daily, heartrate, personal

#### ✅ Google Fit
- **Client ID:** `357950479066-gjeat7ufaanuoh7782nvffs3hnvqj036.apps.googleusercontent.com`
- **Status:** Configured and tested
- **Authorization URL:** Working ✅
- **Scopes:** fitness.activity.read, fitness.heart_rate.read, fitness.sleep.read

#### ⏸️ WHOOP
- **Status:** Not configured (credentials pending)
- **Action:** Add credentials to [backend/.env](backend/.env) when available

---

## 🧪 Test Results

### Automated Testing
```bash
cd backend
./scripts/test-oauth.sh <your-jwt-token>
```

**All Tests Passed:**
- ✅ Health endpoint responding
- ✅ JWT authentication working
- ✅ Fitbit OAuth authorization URL generated
- ✅ Oura OAuth authorization URL generated
- ✅ Google Fit OAuth authorization URL generated

### Sample Test Output
```
[1/5] Testing health endpoint...
✅ Health check passed

[2/5] Testing authentication...
✅ Authentication successful

[3/5] Testing Fitbit OAuth...
✅ Fitbit authorization endpoint working
Authorization URL:
https://www.fitbit.com/oauth2/authorize?client_id=23TMHK&...

[4/5] Testing Oura OAuth...
✅ Oura authorization endpoint working
Authorization URL:
https://cloud.ouraring.com/oauth/authorize?client_id=db0bf261-82b0-4f96-aa12-174fbd2f265f&...

[5/5] Testing Google Fit OAuth...
✅ Google Fit authorization endpoint working
Authorization URL:
https://accounts.google.com/o/oauth2/v2/auth?client_id=357950479066-...
```

---

## 🔗 Using OAuth in Your Application

### Step 1: Start Backend
```bash
cd backend
npm run dev
```

### Step 2: Get Authorization URL
```bash
# For Fitbit
curl -H "Authorization: Bearer <your-jwt-token>" \
  http://localhost:3001/api/v1/oauth/fitbit/authorize

# For Oura
curl -H "Authorization: Bearer <your-jwt-token>" \
  http://localhost:3001/api/v1/oauth/oura/authorize

# For Google Fit
curl -H "Authorization: Bearer <your-jwt-token>" \
  http://localhost:3001/api/v1/oauth/googlefit/authorize
```

### Step 3: Complete OAuth Flow
1. Open the authorization URL in your browser
2. Log in to the provider (Fitbit/Oura/Google)
3. Grant permissions to your app
4. You'll be redirected to: `http://localhost:3001/api/v1/oauth/{provider}/callback`
5. Backend automatically:
   - Exchanges authorization code for access token
   - Encrypts tokens with AES-256-GCM
   - Stores in `data_sources` table
   - Fetches last 30 days of historical data
   - Saves to database

### Step 4: Verify Connection
```bash
curl -H "Authorization: Bearer <your-jwt-token>" \
  http://localhost:3001/api/v1/devices
```

**Expected Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "...",
      "provider": "fitbit",
      "connected_at": "2025-12-11T...",
      "last_sync": "2025-12-11T...",
      "status": "active"
    }
  ]
}
```

### Step 5: Disconnect Device (Optional)
```bash
curl -X DELETE -H "Authorization: Bearer <your-jwt-token>" \
  http://localhost:3001/api/v1/oauth/{provider}/disconnect
```

---

## 📋 Configuration Files

### [backend/.env](backend/.env)
Updated with all OAuth credentials:
```bash
# Fitbit
FITBIT_CLIENT_ID=23TMHK
FITBIT_CLIENT_SECRET=67e4c8ff650b02b0eb30f1fcdf4fbf17
FITBIT_REDIRECT_URI=http://localhost:3001/api/v1/oauth/fitbit/callback

# Oura
OURA_CLIENT_ID=db0bf261-82b0-4f96-aa12-174fbd2f265f
OURA_CLIENT_SECRET=xr7L937d0Fs6XmU6bS3-Z__fNmpUfEhvJB7jUocIk_I
OURA_REDIRECT_URI=http://localhost:3001/api/v1/oauth/oura/callback

# Google Fit
GOOGLE_FIT_CLIENT_ID=357950479066-gjeat7ufaanuoh7782nvffs3hnvqj036.apps.googleusercontent.com
GOOGLE_FIT_CLIENT_SECRET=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
GOOGLE_FIT_REDIRECT_URI=http://localhost:3001/api/v1/oauth/googlefit/callback
```

### [backend/scripts/test-oauth.sh](backend/scripts/test-oauth.sh)
New automated testing script for OAuth providers:
- Tests health endpoint
- Verifies JWT authentication
- Tests all OAuth authorization endpoints
- Displays authorization URLs
- Provides usage instructions

---

## 🔒 Security Features

### Token Encryption
- **Algorithm:** AES-256-GCM
- **Storage:** Encrypted in database `data_sources` table
- **Key:** 32-character `ENCRYPTION_KEY` in .env
- **Decryption:** Automatic on API calls

### Token Refresh
- **Automatic:** Refreshes tokens before expiry
- **Retry Logic:** Handles rate limits and network errors
- **Fallback:** Graceful degradation on refresh failure

### State Parameter
- **CSRF Protection:** Random state parameter in OAuth flow
- **Validation:** Verified in callback endpoint
- **Security:** Prevents authorization code interception attacks

---

## 🎯 OAuth API Endpoints

### Authorization
```
GET /api/v1/oauth/:provider/authorize
```
- **Authentication:** Required (JWT Bearer token)
- **Providers:** fitbit, oura, googlefit, whoop
- **Response:** HTTP 302 redirect to provider's authorization page
- **Query Params:** Automatically includes client_id, scopes, redirect_uri, state

### Callback
```
GET /api/v1/oauth/:provider/callback
```
- **Authentication:** Not required (public endpoint)
- **Providers:** fitbit, oura, googlefit, whoop
- **Query Params:**
  - `code` - Authorization code from provider
  - `state` - CSRF protection token
- **Actions:**
  1. Validates state parameter
  2. Exchanges code for access token
  3. Encrypts and stores tokens
  4. Fetches historical data (30 days)
  5. Redirects to success page

### Disconnect
```
DELETE /api/v1/oauth/:provider/disconnect
```
- **Authentication:** Required (JWT Bearer token)
- **Providers:** fitbit, oura, googlefit, whoop
- **Actions:**
  1. Revokes access token with provider
  2. Deletes encrypted tokens from database
  3. Marks data source as disconnected

### List Devices
```
GET /api/v1/devices
```
- **Authentication:** Required (JWT Bearer token)
- **Response:** List of connected OAuth devices with sync status

---

## 📊 Data Fetching

### Initial Connection (30 Days Historical)
When you complete OAuth authorization, the backend automatically fetches:

#### Fitbit
- **Heart Rate:** Intraday heart rate (1-minute intervals)
- **HRV:** Daily HRV metrics
- **Sleep:** Sleep sessions with stages (deep, light, REM, wake)
- **Steps:** Daily step counts
- **Activities:** Workouts and exercises

#### Oura Ring
- **Heart Rate:** 5-minute interval heart rate
- **HRV:** Nightly HRV metrics
- **Sleep:** Sleep sessions with sleep score
- **Readiness:** Daily readiness score
- **Activity:** Daily activity summary

#### Google Fit
- **Heart Rate:** Heart rate data points
- **Steps:** Daily step counts
- **Sleep:** Sleep sessions
- **Activity:** Workout sessions
- **Calories:** Calorie burn data

---

## 🚀 Next Steps

### For Development
1. Test OAuth flow with your actual accounts:
   ```bash
   # Run the test script
   cd backend
   ./scripts/test-oauth.sh <your-jwt-token>

   # Copy one of the authorization URLs
   # Open in browser and complete OAuth
   ```

2. Verify data is fetched:
   ```bash
   psql -d wearable_data
   ```
   ```sql
   -- Check connected devices
   SELECT provider, created_at, last_sync_at
   FROM data_sources
   WHERE user_id = '0d87198c-0709-4d0a-b0f0-ed98107c29a9';

   -- Check fetched data
   SELECT COUNT(*) FROM heart_rate;
   SELECT COUNT(*) FROM sleep_sessions;
   SELECT COUNT(*) FROM steps;
   ```

3. Test disconnect:
   ```bash
   curl -X DELETE -H "Authorization: Bearer <token>" \
     http://localhost:3001/api/v1/oauth/fitbit/disconnect
   ```

### For Production
1. Update redirect URIs in provider dashboards:
   - Fitbit: https://dev.fitbit.com/apps
   - Oura: https://cloud.ouraring.com/oauth/applications
   - Google: https://console.cloud.google.com/apis/credentials

2. Update .env with production URLs:
   ```bash
   FITBIT_REDIRECT_URI=https://yourdomain.com/api/v1/oauth/fitbit/callback
   OURA_REDIRECT_URI=https://yourdomain.com/api/v1/oauth/oura/callback
   GOOGLE_FIT_REDIRECT_URI=https://yourdomain.com/api/v1/oauth/googlefit/callback
   ```

3. Enable HTTPS:
   - Use Let's Encrypt or similar
   - Update CORS_ORIGIN to production frontend URL

---

## 🐛 Troubleshooting

### OAuth Authorization Fails
**Issue:** Authorization URL not generated

**Solutions:**
1. Check backend logs for errors
2. Verify .env has correct credentials:
   ```bash
   grep -E "FITBIT|OURA|GOOGLE" backend/.env
   ```
3. Ensure JWT token is valid:
   ```bash
   node backend/scripts/generate-jwt.js <user-id>
   ```
4. Restart backend to reload .env:
   ```bash
   pkill -f "ts-node src/index.ts"
   cd backend && npm run dev
   ```

### Callback Error: Invalid Redirect URI
**Issue:** Provider rejects callback

**Solutions:**
1. Verify redirect URIs match exactly in provider dashboard
2. Check for trailing slashes (should not have)
3. Ensure using http:// (not https://) for localhost
4. For Fitbit: Add `http://localhost:3001/api/v1/oauth/fitbit/callback` to allowed list

### Token Refresh Fails
**Issue:** Token expired and refresh fails

**Solutions:**
1. Check `data_sources.refresh_token` is not null
2. Verify provider hasn't revoked access
3. Check rate limits (Fitbit: 150 req/hr, Oura: 300 req/5min)
4. Disconnect and reconnect device

### No Data Fetched
**Issue:** OAuth succeeds but no data in database

**Solutions:**
1. Check backend logs for API errors
2. Verify user has data on provider's platform
3. Check date range (only last 30 days)
4. For Fitbit: Ensure scopes include activity, heartrate, sleep
5. For Google Fit: Check OAuth consent screen includes fitness scopes

---

## 📚 Related Documentation

- **[SETUP_SUMMARY.md](SETUP_SUMMARY.md)** - Complete setup summary
- **[TESTING.md](TESTING.md)** - Comprehensive testing guide
- **[START_HERE.md](START_HERE.md)** - Quick start guide
- **[backend/src/providers/](backend/src/providers/)** - OAuth provider implementations (800+ lines)

---

## ✅ Success Checklist

- [x] Backend .env updated with OAuth credentials
- [x] Backend server restarted to load new credentials
- [x] OAuth test script created
- [x] Fitbit OAuth tested ✅
- [x] Oura OAuth tested ✅
- [x] Google Fit OAuth tested ✅
- [ ] Complete OAuth flow in browser (your action)
- [ ] Verify data fetched to database (your action)
- [ ] Test disconnect functionality (optional)

---

## 📈 Implementation Stats

**OAuth Providers Configured:** 3/4 (Fitbit, Oura, Google Fit)
**Test Script Created:** [backend/scripts/test-oauth.sh](backend/scripts/test-oauth.sh)
**API Endpoints:** 4 per provider (authorize, callback, disconnect, devices)
**Security Features:** AES-256-GCM encryption, CSRF protection, automatic token refresh
**Historical Data:** 30 days on initial connection

---

**Configuration completed:** December 11, 2025
**Ready for OAuth:** Yes ✅
**Next action:** Complete OAuth flow in browser to connect real devices

---

## 💡 Quick Commands

```bash
# Test all OAuth providers
cd backend && ./scripts/test-oauth.sh <jwt-token>

# Check connected devices
curl -H "Authorization: Bearer <token>" http://localhost:3001/api/v1/devices

# Disconnect device
curl -X DELETE -H "Authorization: Bearer <token>" \
  http://localhost:3001/api/v1/oauth/{provider}/disconnect

# View database
psql -d wearable_data -c "SELECT * FROM data_sources;"
```
