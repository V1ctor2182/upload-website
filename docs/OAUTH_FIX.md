# OAuth Connection Fix

## Issue
OAuth "Connect" buttons on `/devices` page were not functional - clicking them did nothing.

## Root Cause
1. Frontend buttons had no click handlers
2. No authentication flow implemented
3. Backend OAuth endpoint required authentication but didn't accept tokens from browser redirects

## Solution Implemented

### 1. Frontend Changes ([frontend/app/devices/page.tsx](frontend/app/devices/page.tsx))

**Added:**
- `useRouter` hook for navigation
- `isAuthenticated` state to track login status
- `isLoading` state for initial auth check
- `useEffect` to check token on mount
- `handleOAuthConnect()` function to handle button clicks

**Flow:**
```typescript
Button Click
  ↓
Check if authenticated
  ↓
  ├─ Not logged in → Redirect to /auth/login
  │                  (save return URL)
  ↓
  └─ Logged in → Redirect to backend OAuth endpoint
                 (/api/v1/oauth/{provider}/authorize?token={jwt})
```

**Button now shows:**
- "Loading..." while checking auth
- "Sign In to Connect" if not logged in
- "Connect with {Provider}" if logged in

### 2. Backend Changes

#### A. New Middleware ([backend/src/middleware/auth.ts](backend/src/middleware/auth.ts))

Created `authenticateTokenFromQuery()` middleware:
- Accepts JWT token as query parameter (not header)
- Necessary because browser redirects can't set Authorization headers
- Redirects to frontend login on auth failure (user-friendly)

**Why query param?**
```
Browser redirect: window.location.href = "http://api/oauth/fitbit/authorize?token=xxx"
                  ↓
                  Can't set headers in browser navigation
                  ↓
                  Must use query param
```

#### B. Updated OAuth Routes ([backend/src/routes/oauth.ts](backend/src/routes/oauth.ts))

Changed:
```typescript
// Before
router.get('/:provider/authorize', authenticateToken, ...);

// After
router.get('/:provider/authorize', authenticateTokenFromQuery, ...);
```

#### C. Fixed TypeScript Error ([backend/src/jobs/aggregationJobs.ts](backend/src/jobs/aggregationJobs.ts))

Changed:
```typescript
// Before
import cron from 'node-cron';
private jobs: cron.ScheduledTask[] = [];

// After
import cron, { ScheduledTask } from 'node-cron';
private jobs: ScheduledTask[] = [];
```

### 3. Environment Setup

**Frontend** - Create `.env.local`:
```bash
NEXT_PUBLIC_API_URL=http://localhost:3001
```

**Backend** - Already configured in `.env`:
```bash
CORS_ORIGIN=http://localhost:3000
JWT_SECRET=your_jwt_secret
```

## OAuth Flow (Complete)

```
User clicks "Connect with Fitbit" on /devices
  ↓
Frontend checks: Is user logged in?
  ├─ NO → Redirect to /auth/login?redirect=/devices?connect=fitbit
  └─ YES → Continue
  ↓
Frontend redirects to:
  http://localhost:3001/api/v1/oauth/fitbit/authorize?token={jwt}
  ↓
Backend middleware authenticateTokenFromQuery:
  - Extracts token from query param
  - Verifies JWT
  - Attaches userId to request
  ↓
Backend OAuth controller:
  - Calls fitbitProvider.authorize(userId)
  - Generates Fitbit OAuth URL with state
  - Redirects user to Fitbit
  ↓
User authorizes on Fitbit website
  ↓
Fitbit redirects back to:
  http://localhost:3001/api/v1/oauth/fitbit/callback?code=xxx&state=yyy
  ↓
Backend callback handler:
  - Verifies state
  - Exchanges code for access/refresh tokens
  - Stores tokens in database (encrypted)
  - Triggers fetchHistoricalData() (30 days)
  - Redirects to: http://localhost:3000/confirmation?device=fitbit&status=success
  ↓
User sees confirmation page
```

## Testing

### 1. Start Backend
```bash
cd backend
npm run dev
```

### 2. Start Frontend
```bash
cd frontend
npm run dev
```

### 3. Test OAuth Flow

**Scenario 1: Not Logged In**
1. Go to http://localhost:3000/devices
2. Click "Connect with Fitbit"
3. Should redirect to login page
4. After login, should redirect back to devices page

**Scenario 2: Logged In**
1. Register/Login at http://localhost:3000/auth/register
2. Go to http://localhost:3000/devices
3. Click "Connect with Fitbit"
4. Should redirect to Fitbit authorization page
5. After authorizing, should redirect to confirmation page

## Files Modified

### Frontend
- `frontend/app/devices/page.tsx` - Added OAuth connect functionality
- `frontend/app/page.tsx` - (Previous fix: icon/contrast updates)
- `frontend/.env.example` - Added API URL configuration

### Backend
- `backend/src/middleware/auth.ts` - Added authenticateTokenFromQuery middleware
- `backend/src/routes/oauth.ts` - Updated to use new middleware
- `backend/src/jobs/aggregationJobs.ts` - Fixed TypeScript import

## Security Notes

**Token in Query String**
- ⚠️ JWT tokens in query params are visible in browser history
- ✅ Only used for OAuth initiation (single-use, redirects immediately)
- ✅ Alternative approaches (cookies, session storage) are more complex
- ✅ Token still verified server-side
- ✅ HTTPS in production prevents network sniffing

**Production Recommendations:**
1. Use HTTPS (required for OAuth anyway)
2. Short-lived JWTs (1-7 days)
3. Consider implementing OAuth state-based auth instead of JWT query param
4. Monitor for token leakage in logs

## Next Steps

1. **Implement Google Fit OAuth** (currently stubbed)
2. **Add webhook endpoints** for real-time sync (Fitbit, Oura)
3. **Implement token refresh** before expiration
4. **Add connection status indicators** on devices page
5. **Add disconnect functionality**

## Related Documentation

- [SYNC_SYSTEM.md](SYNC_SYSTEM.md) - Data synchronization architecture
- [OAUTH_TESTING_COMPLETE.md](OAUTH_TESTING_COMPLETE.md) - OAuth testing status
- Backend OAuth routes: `backend/src/routes/oauth.ts`
- OAuth providers: `backend/src/providers/`
