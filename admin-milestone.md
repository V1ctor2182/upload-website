# Admin Dashboard Milestone

## Overview

This document outlines the complete specification for building an Admin Dashboard to monitor and manage users, data sources, sync operations, and system health for the SEA Lab Health Data Upload Platform.

**Implementation Summary:**
- **Total Tasks:** 100+ actionable items
- **Estimated Timeline:** 3-4 weeks
- **Tech Stack:** PostgreSQL, Express.js, React/Next.js, TypeScript
- **Security:** JWT auth, RBAC, audit logging

---

## Quick Start Guide

### Prerequisites
- Existing authentication system (JWT-based)
- PostgreSQL database
- Admin user to promote

### Implementation Steps

1. **Run Database Migration** (10 min)
   ```bash
   psql -d your_database -f backend/migrations/006_admin_system.sql
   ```

2. **Promote First Admin** (2 min)
   ```sql
   UPDATE users SET role = 'admin' WHERE email = 'your.email@example.com';
   ```

3. **Implement Backend** (Week 1)
   - Create admin middleware
   - Build 11 admin API endpoints
   - Update sync scheduler to log runs

4. **Build Frontend** (Week 2-3)
   - Create admin layout
   - Build 6 admin pages
   - Add shared components

5. **Test & Deploy** (Week 3-4)
   - Test RBAC enforcement
   - Test all user flows
   - Performance testing

See [Implementation Checklist](#implementation-checklist) for detailed tasks.

---

## Progress Tracker

Track your implementation progress across phases:

| Phase | Description | Tasks | Status |
|-------|-------------|-------|--------|
| **Phase 1** | Database & Backend | 34 tasks | ⬜ Not Started |
| **Phase 2** | Frontend Layout & Auth | 12 tasks | ⬜ Not Started |
| **Phase 3** | Admin Pages | 34 tasks | ⬜ Not Started |
| **Phase 4** | Testing & Polish | 30 tasks | ⬜ Not Started |
| **Phase 5** | Nice-to-Have Features | 5 tasks | ⬜ Optional |

**Legend:** ⬜ Not Started | 🔄 In Progress | ✅ Completed

Update this table as you complete each phase to track overall progress.

---

## Table of Contents

1. [Feature Breakdown: MVP vs Nice-to-Have](#feature-breakdown-mvp-vs-nice-to-have)
2. [Admin Authentication & Authorization Design](#admin-authentication--authorization-design)
3. [Database Schema Changes](#database-schema-changes)
4. [Backend API Endpoints](#backend-api-endpoints)
   - Overview, Users, Data Sources, Sync Runs, Errors
5. [Frontend Admin Pages](#frontend-admin-pages)
   - Layout, Overview, Users, Sources, Syncs, Errors
6. [Acceptance Criteria & UI States](#acceptance-criteria--ui-states)
7. [Implementation Checklist](#implementation-checklist)
   - Phase 1: Database & Backend
   - Phase 2: Frontend Layout & Auth
   - Phase 3: Admin Pages
   - Phase 4: Testing & Polish
   - Phase 5: Nice-to-Have Features
8. [Technical Notes](#technical-notes)
9. [Appendix: Sample SQL Queries](#appendix-sample-sql-queries)

---

## Feature Breakdown: MVP vs Nice-to-Have

### MVP Features (Required for Launch)

**Authentication & Authorization:**
- ✅ Role-based access control (admin, viewer roles)
- ✅ Backend RBAC middleware on all admin endpoints
- ✅ Admin bootstrap CLI script to promote users to admin
- ✅ Audit logging for all admin actions

**Admin Dashboard Pages:**
- ✅ Overview page with key metrics and charts
- ✅ Users list with search/filter
- ✅ User detail page (connections, sync history, errors)
- ✅ Data sources list with provider/status filters
- ✅ Sync runs list and detail view
- ✅ Errors inbox with grouping and acknowledgment

**Admin Actions:**
- ✅ Trigger manual sync for specific user/provider
- ✅ Disable/enable data sources
- ✅ View detailed sync run logs
- ✅ Acknowledge/dismiss error groups

**Data Quality Monitoring:**
- ✅ Detect connected sources with no recent data (>7 days)
- ✅ Identify sync failures by provider
- ✅ Track success rates by provider

### Nice-to-Have Features (Future Iterations)

**Enhanced Monitoring:**
- 🔄 Real-time sync progress updates (WebSocket)
- 🔄 Advanced data quality checks (outlier detection, missing data gaps)
- 🔄 Provider API health monitoring
- 🔄 Rate limit tracking per provider

**Advanced Admin Tools:**
- 🔄 Bulk operations (disable multiple sources, bulk sync)
- 🔄 User impersonation (with audit trail)
- 🔄 Data export for specific users
- 🔄 Advanced filtering and saved filters
- 🔄 Custom report builder

**Notifications:**
- 🔄 Email alerts for critical sync failures
- 🔄 Slack/webhook integrations for error notifications
- 🔄 Scheduled reports (weekly summary emails)

**Analytics:**
- 🔄 Historical trend charts (user growth, sync volume)
- 🔄 Provider comparison analytics
- 🔄 Data completeness scoring
- 🔄 User engagement metrics

---

## Admin Authentication & Authorization Design

### Principles

1. **No Self-Registration**: Admin users cannot register themselves via UI
2. **Manual Whitelisting**: Admins must be promoted via secure CLI script or direct SQL
3. **Reuse Existing Auth**: Use the same JWT-based authentication flow
4. **Role-Based Access**: Support `admin` (full access) and `viewer` (read-only)
5. **Backend Enforcement**: RBAC checks on every admin endpoint, not just frontend
6. **Audit Everything**: Log all admin actions for compliance and security

### Authentication Flow

```
┌─────────────────────────────────────────────────────────────┐
│  Regular User Login (existing)                              │
│  POST /api/v1/auth/login → JWT with { userId, email }      │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Admin Access Check                                         │
│  1. Verify JWT (existing middleware)                        │
│  2. Check user.role in database                             │
│  3. Verify role ∈ ['admin', 'viewer']                      │
│  4. Attach role to req.user                                 │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  Admin Route Access                                         │
│  GET /admin/* requires role ∈ ['admin', 'viewer']         │
│  POST/PUT/DELETE /admin/* requires role = 'admin'          │
└─────────────────────────────────────────────────────────────┘
```

### Role Definitions

| Role | Permissions |
|------|-------------|
| **admin** | Full access: read all data, trigger syncs, disable sources, acknowledge errors, view audit logs |
| **viewer** | Read-only: view all pages and data, cannot trigger actions or modify state |
| **(none)** | No admin access: 403 Forbidden on /admin/* routes |

### Admin Bootstrap Methods

#### Option 1: SQL Update (Direct Database Access)

```sql
-- Promote existing user to admin
UPDATE users
SET role = 'admin'
WHERE email = 'admin@sealab.example.com';

-- Verify
SELECT id, email, role, created_at
FROM users
WHERE role IS NOT NULL;
```

#### Option 2: Secure CLI Script (Recommended)

```bash
# backend/scripts/promote-admin.ts
npm run admin:promote -- --email=admin@sealab.example.com --role=admin
```

**Script Requirements:**
- Require password confirmation or environment variable check
- Log promotion to audit_logs
- Support both `admin` and `viewer` roles
- Validate email exists in users table
- Prevent demotion of the last admin

### Middleware Implementation Pattern

```typescript
// backend/src/middleware/adminAuth.ts

export const requireAdmin = async (req, res, next) => {
  try {
    // Step 1: Verify JWT (reuse existing authenticateToken)
    // This sets req.user = { userId, email }

    // Step 2: Fetch role from database
    const user = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [req.user.userId]
    );

    if (!user.rows[0]) {
      return res.status(401).json({
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'User not found' }
      });
    }

    const role = user.rows[0].role;

    // Step 3: Check admin/viewer role
    if (!role || !['admin', 'viewer'].includes(role)) {
      return res.status(403).json({
        success: false,
        error: { code: 'FORBIDDEN', message: 'Admin access required' }
      });
    }

    // Step 4: Attach role to request
    req.user.role = role;
    next();
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Auth check failed' }
    });
  }
};

export const requireAdminWrite = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      error: { code: 'FORBIDDEN', message: 'Admin write access required' }
    });
  }
  next();
};
```

### Audit Logging Strategy

**Log Events:**
- User promotion/demotion
- Manual sync triggers
- Data source disable/enable
- Error acknowledgments
- Any admin action that modifies state

**Log Format:**
```json
{
  "admin_user_id": "uuid",
  "action": "trigger_sync",
  "target_type": "data_source",
  "target_id": "uuid",
  "payload": {
    "provider": "fitbit",
    "user_id": "uuid"
  },
  "ip_address": "192.168.1.1",
  "user_agent": "Mozilla/5.0...",
  "created_at": "2025-12-13T10:30:00Z"
}
```

---

## Database Schema Changes

### Migration: `006_admin_system.sql`

```sql
-- ============================================================
-- 1. Add role column to users table
-- ============================================================

DO $$
BEGIN
  -- Create role enum if it doesn't exist
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'user_role') THEN
    CREATE TYPE user_role AS ENUM ('admin', 'viewer');
  END IF;
END $$;

ALTER TABLE users
ADD COLUMN IF NOT EXISTS role user_role DEFAULT NULL;

COMMENT ON COLUMN users.role IS 'Admin role: admin (full access) or viewer (read-only)';

-- Index for fast role lookups
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role) WHERE role IS NOT NULL;

-- ============================================================
-- 2. Sync runs table (track all sync operations)
-- ============================================================

CREATE TABLE IF NOT EXISTS sync_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- What was synced
  data_source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  provider VARCHAR(50) NOT NULL,

  -- Trigger metadata
  trigger_type VARCHAR(20) NOT NULL CHECK (trigger_type IN ('scheduled', 'manual', 'oauth_callback')),
  triggered_by_admin_id UUID REFERENCES users(id) ON DELETE SET NULL,

  -- Timing
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,

  -- Status
  status VARCHAR(20) NOT NULL CHECK (status IN ('running', 'success', 'partial_success', 'failed')),

  -- Results
  records_attempted INTEGER DEFAULT 0,
  records_succeeded INTEGER DEFAULT 0,
  records_failed INTEGER DEFAULT 0,

  -- Error tracking
  error_code VARCHAR(50),
  error_message TEXT,
  error_details JSONB,

  -- Created timestamp
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for admin queries
CREATE INDEX idx_sync_runs_data_source ON sync_runs(data_source_id, started_at DESC);
CREATE INDEX idx_sync_runs_user ON sync_runs(user_id, started_at DESC);
CREATE INDEX idx_sync_runs_status ON sync_runs(status, started_at DESC);
CREATE INDEX idx_sync_runs_provider ON sync_runs(provider, started_at DESC);
CREATE INDEX idx_sync_runs_started_at ON sync_runs(started_at DESC);

COMMENT ON TABLE sync_runs IS 'Tracks all sync operations with timing, status, and results';

-- ============================================================
-- 3. Sync run items table (granular per-data-type tracking)
-- ============================================================

CREATE TABLE IF NOT EXISTS sync_run_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Parent sync run
  sync_run_id UUID NOT NULL REFERENCES sync_runs(id) ON DELETE CASCADE,

  -- Data type (heart_rate, sleep_sessions, etc.)
  data_type VARCHAR(50) NOT NULL,

  -- Timing
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  duration_ms INTEGER,

  -- Status
  status VARCHAR(20) NOT NULL CHECK (status IN ('running', 'success', 'failed', 'skipped')),

  -- Results
  records_fetched INTEGER DEFAULT 0,
  records_inserted INTEGER DEFAULT 0,
  records_updated INTEGER DEFAULT 0,
  records_skipped INTEGER DEFAULT 0,

  -- Error tracking
  error_message TEXT,
  error_details JSONB,

  -- Created timestamp
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_sync_run_items_sync_run ON sync_run_items(sync_run_id);
CREATE INDEX idx_sync_run_items_data_type ON sync_run_items(data_type, status);

COMMENT ON TABLE sync_run_items IS 'Granular tracking of each data type within a sync run';

-- ============================================================
-- 4. Admin audit logs table
-- ============================================================

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Who performed the action
  admin_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  admin_email VARCHAR(255) NOT NULL, -- Denormalized for historical record
  admin_role user_role NOT NULL,

  -- What action was performed
  action VARCHAR(50) NOT NULL, -- e.g., 'trigger_sync', 'disable_source', 'ack_error'

  -- Target of the action
  target_type VARCHAR(50), -- e.g., 'user', 'data_source', 'sync_run', 'error_group'
  target_id UUID, -- ID of the target entity

  -- Action details
  payload JSONB, -- Additional context (e.g., {provider: 'fitbit', reason: 'auth_expired'})

  -- Request metadata
  ip_address INET,
  user_agent TEXT,

  -- Timestamp
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for audit queries
CREATE INDEX idx_audit_logs_admin_user ON admin_audit_logs(admin_user_id, created_at DESC);
CREATE INDEX idx_audit_logs_action ON admin_audit_logs(action, created_at DESC);
CREATE INDEX idx_audit_logs_target ON admin_audit_logs(target_type, target_id, created_at DESC);
CREATE INDEX idx_audit_logs_created_at ON admin_audit_logs(created_at DESC);

COMMENT ON TABLE admin_audit_logs IS 'Audit trail for all admin actions';

-- ============================================================
-- 5. Error groups table (aggregate similar errors)
-- ============================================================

CREATE TABLE IF NOT EXISTS error_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Error classification
  error_code VARCHAR(50) NOT NULL, -- e.g., 'AUTH_EXPIRED', 'RATE_LIMIT', 'API_ERROR'
  provider VARCHAR(50), -- NULL for system-wide errors

  -- Aggregation
  first_occurrence TIMESTAMPTZ NOT NULL,
  last_occurrence TIMESTAMPTZ NOT NULL,
  occurrence_count INTEGER NOT NULL DEFAULT 1,

  -- Affected entities
  affected_users_count INTEGER DEFAULT 0,
  affected_data_sources_count INTEGER DEFAULT 0,

  -- Status
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'acknowledged', 'resolved')),
  acknowledged_by_admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
  acknowledged_at TIMESTAMPTZ,

  -- Sample error details
  sample_error_message TEXT,
  sample_error_details JSONB,

  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_error_groups_status ON error_groups(status, last_occurrence DESC);
CREATE INDEX idx_error_groups_provider ON error_groups(provider, status);
CREATE INDEX idx_error_groups_code ON error_groups(error_code, status);

COMMENT ON TABLE error_groups IS 'Aggregated error tracking for admin monitoring';

-- ============================================================
-- 6. Helper views for admin dashboard
-- ============================================================

-- View: Admin overview statistics
CREATE OR REPLACE VIEW admin_overview_stats AS
SELECT
  (SELECT COUNT(*) FROM users) as total_users,
  (SELECT COUNT(*) FROM users WHERE created_at > NOW() - INTERVAL '7 days') as users_last_7_days,
  (SELECT COUNT(*) FROM users WHERE created_at > NOW() - INTERVAL '30 days') as users_last_30_days,

  (SELECT COUNT(*) FROM data_sources WHERE connection_status = 'connected') as connected_sources,
  (SELECT COUNT(*) FROM data_sources WHERE connection_status = 'error') as error_sources,
  (SELECT COUNT(*) FROM data_sources WHERE connection_status = 'disconnected') as disconnected_sources,

  (SELECT COUNT(*) FROM sync_runs WHERE started_at > NOW() - INTERVAL '24 hours') as syncs_last_24h,
  (SELECT COUNT(*) FROM sync_runs WHERE status = 'success' AND started_at > NOW() - INTERVAL '24 hours') as successful_syncs_last_24h,
  (SELECT COUNT(*) FROM sync_runs WHERE status = 'failed' AND started_at > NOW() - INTERVAL '24 hours') as failed_syncs_last_24h,

  (SELECT COUNT(*) FROM error_groups WHERE status = 'active') as active_error_groups;

-- View: Data sources with stale data (connected but no recent sync)
CREATE OR REPLACE VIEW admin_stale_data_sources AS
SELECT
  ds.id,
  ds.user_id,
  u.email as user_email,
  ds.provider,
  ds.device_name,
  ds.connection_status,
  ds.last_sync_at,
  NOW() - ds.last_sync_at as days_since_sync,
  ds.created_at
FROM data_sources ds
JOIN users u ON ds.user_id = u.id
WHERE ds.connection_status = 'connected'
  AND ds.source_type = 'oauth'
  AND (ds.last_sync_at IS NULL OR ds.last_sync_at < NOW() - INTERVAL '7 days')
ORDER BY ds.last_sync_at ASC NULLS FIRST;

-- View: Sync success rate by provider (last 7 days)
CREATE OR REPLACE VIEW admin_provider_sync_stats AS
SELECT
  provider,
  COUNT(*) as total_syncs,
  COUNT(*) FILTER (WHERE status = 'success') as successful_syncs,
  COUNT(*) FILTER (WHERE status = 'failed') as failed_syncs,
  COUNT(*) FILTER (WHERE status = 'partial_success') as partial_syncs,
  ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'success') / NULLIF(COUNT(*), 0), 2) as success_rate_pct,
  AVG(duration_ms) FILTER (WHERE status = 'success') as avg_duration_ms,
  MAX(started_at) as last_sync_at
FROM sync_runs
WHERE started_at > NOW() - INTERVAL '7 days'
GROUP BY provider
ORDER BY total_syncs DESC;

-- ============================================================
-- 7. Triggers for automatic timestamp updates
-- ============================================================

-- Trigger function for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply trigger to error_groups
CREATE TRIGGER error_groups_updated_at
BEFORE UPDATE ON error_groups
FOR EACH ROW
EXECUTE FUNCTION update_updated_at_column();
```

### Key Schema Design Decisions

1. **User Roles**: Added `role` enum column to existing `users` table (NULL = regular user)
2. **Sync Tracking**: Two-level hierarchy (sync_runs → sync_run_items) for both high-level and granular visibility
3. **Audit Logs**: Separate table with denormalized admin_email for historical accuracy
4. **Error Grouping**: Aggregate similar errors to reduce noise, track acknowledgment status
5. **Views**: Pre-computed aggregations for fast dashboard loading
6. **Indexes**: Optimized for admin queries (filtering by status, date ranges, provider)

---

## Backend API Endpoints

### Base Path: `/api/v1/admin`

All admin endpoints require authentication and role verification via `requireAdmin` middleware.
Write operations (POST/PUT/DELETE) additionally require `requireAdminWrite` middleware (admin role only).

### Response Format

All endpoints follow the existing API response pattern:

```json
{
  "success": true,
  "data": { ... }
}
```

Or on error:

```json
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human readable message"
  }
}
```

---

### 1. Overview Endpoint

#### `GET /api/v1/admin/overview`

**Auth:** Requires `admin` or `viewer` role

**Description:** Returns high-level dashboard statistics and provider breakdown.

**Response:**
```json
{
  "success": true,
  "data": {
    "stats": {
      "total_users": 1247,
      "users_last_7_days": 89,
      "users_last_30_days": 342,
      "connected_sources": 2150,
      "error_sources": 47,
      "disconnected_sources": 203,
      "syncs_last_24h": 1834,
      "successful_syncs_last_24h": 1721,
      "failed_syncs_last_24h": 113,
      "active_error_groups": 8
    },
    "provider_breakdown": [
      {
        "provider": "fitbit",
        "total_syncs": 782,
        "successful_syncs": 751,
        "failed_syncs": 31,
        "partial_syncs": 0,
        "success_rate_pct": 96.04,
        "avg_duration_ms": 2341.5,
        "last_sync_at": "2025-12-13T09:45:22Z"
      },
      {
        "provider": "oura",
        "total_syncs": 523,
        "successful_syncs": 498,
        "failed_syncs": 25,
        "partial_syncs": 0,
        "success_rate_pct": 95.22,
        "avg_duration_ms": 1876.2,
        "last_sync_at": "2025-12-13T09:52:11Z"
      }
      // ... other providers
    ],
    "recent_sync_activity": {
      "last_hour": 76,
      "last_6_hours": 458,
      "last_24_hours": 1834
    }
  }
}
```

**Implementation:**
```typescript
router.get('/overview', requireAdmin, async (req, res) => {
  try {
    // Fetch from admin_overview_stats view
    const statsResult = await pool.query('SELECT * FROM admin_overview_stats');

    // Fetch provider breakdown
    const providerResult = await pool.query('SELECT * FROM admin_provider_sync_stats');

    // Fetch recent activity counts
    const activityResult = await pool.query(`
      SELECT
        COUNT(*) FILTER (WHERE started_at > NOW() - INTERVAL '1 hour') as last_hour,
        COUNT(*) FILTER (WHERE started_at > NOW() - INTERVAL '6 hours') as last_6_hours,
        COUNT(*) FILTER (WHERE started_at > NOW() - INTERVAL '24 hours') as last_24_hours
      FROM sync_runs
    `);

    res.json({
      success: true,
      data: {
        stats: statsResult.rows[0],
        provider_breakdown: providerResult.rows,
        recent_sync_activity: activityResult.rows[0]
      }
    });
  } catch (error) {
    console.error('Admin overview error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch overview' }
    });
  }
});
```

---

### 2. Users List Endpoint

#### `GET /api/v1/admin/users`

**Auth:** Requires `admin` or `viewer` role

**Query Parameters:**
- `search` (string, optional): Email or name search
- `provider` (string, optional): Filter by connected provider (fitbit, oura, etc.)
- `status` (string, optional): Filter by connection status (connected, error, disconnected)
- `sort` (string, optional): Sort field (created_at, last_sync_at, email) - default: created_at
- `order` (string, optional): Sort order (asc, desc) - default: desc
- `limit` (number, optional): Page size - default: 50, max: 100
- `offset` (number, optional): Pagination offset - default: 0

**Response:**
```json
{
  "success": true,
  "data": {
    "users": [
      {
        "id": "uuid",
        "email": "user@example.com",
        "name": "John Doe",
        "role": null,
        "email_verified": true,
        "created_at": "2025-11-15T10:30:00Z",
        "connected_sources_count": 3,
        "error_sources_count": 1,
        "last_sync_at": "2025-12-13T08:15:00Z",
        "providers": ["fitbit", "oura", "whoop"]
      }
      // ... more users
    ],
    "total": 1247,
    "limit": 50,
    "offset": 0
  }
}
```

**Implementation:**
```typescript
router.get('/users', requireAdmin, async (req, res) => {
  try {
    const {
      search = '',
      provider,
      status,
      sort = 'created_at',
      order = 'desc',
      limit = 50,
      offset = 0
    } = req.query;

    const validSort = ['created_at', 'last_sync_at', 'email'];
    const validOrder = ['asc', 'desc'];
    const sortField = validSort.includes(sort as string) ? sort : 'created_at';
    const sortOrder = validOrder.includes(order as string) ? order : 'desc';
    const pageLimit = Math.min(parseInt(limit as string) || 50, 100);
    const pageOffset = parseInt(offset as string) || 0;

    // Build dynamic query
    let query = `
      SELECT
        u.id,
        u.email,
        u.name,
        u.role,
        u.email_verified,
        u.created_at,
        COUNT(DISTINCT ds.id) FILTER (WHERE ds.connection_status = 'connected') as connected_sources_count,
        COUNT(DISTINCT ds.id) FILTER (WHERE ds.connection_status = 'error') as error_sources_count,
        MAX(ds.last_sync_at) as last_sync_at,
        ARRAY_AGG(DISTINCT ds.provider) FILTER (WHERE ds.provider IS NOT NULL) as providers
      FROM users u
      LEFT JOIN data_sources ds ON u.id = ds.user_id
    `;

    const params: any[] = [];
    const conditions: string[] = [];

    // Search filter
    if (search) {
      params.push(`%${search}%`);
      conditions.push(`(u.email ILIKE $${params.length} OR u.name ILIKE $${params.length})`);
    }

    // Provider filter
    if (provider) {
      params.push(provider);
      conditions.push(`EXISTS (
        SELECT 1 FROM data_sources ds2
        WHERE ds2.user_id = u.id AND ds2.provider = $${params.length}
      )`);
    }

    // Status filter
    if (status) {
      params.push(status);
      conditions.push(`EXISTS (
        SELECT 1 FROM data_sources ds3
        WHERE ds3.user_id = u.id AND ds3.connection_status = $${params.length}
      )`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ` GROUP BY u.id, u.email, u.name, u.role, u.email_verified, u.created_at`;

    // Get total count
    const countQuery = `SELECT COUNT(DISTINCT u.id) as total FROM users u
      LEFT JOIN data_sources ds ON u.id = ds.user_id
      ${conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : ''}`;
    const countResult = await pool.query(countQuery, params);

    // Add sorting and pagination
    query += ` ORDER BY ${sortField} ${sortOrder.toUpperCase()}`;
    params.push(pageLimit, pageOffset);
    query += ` LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const result = await pool.query(query, params);

    res.json({
      success: true,
      data: {
        users: result.rows,
        total: parseInt(countResult.rows[0].total),
        limit: pageLimit,
        offset: pageOffset
      }
    });
  } catch (error) {
    console.error('Admin users list error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch users' }
    });
  }
});
```

---

### 3. User Detail Endpoint

#### `GET /api/v1/admin/users/:id`

**Auth:** Requires `admin` or `viewer` role

**Path Parameters:**
- `id` (UUID): User ID

**Response:**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid",
      "email": "user@example.com",
      "name": "John Doe",
      "role": null,
      "email_verified": true,
      "created_at": "2025-11-15T10:30:00Z"
    },
    "data_sources": [
      {
        "id": "uuid",
        "provider": "fitbit",
        "device_name": "Fitbit Charge 6",
        "connection_status": "connected",
        "source_type": "oauth",
        "last_sync_at": "2025-12-13T08:15:00Z",
        "created_at": "2025-11-20T14:22:00Z"
      }
      // ... more sources
    ],
    "recent_syncs": [
      {
        "id": "uuid",
        "provider": "fitbit",
        "started_at": "2025-12-13T08:15:00Z",
        "completed_at": "2025-12-13T08:15:03Z",
        "duration_ms": 3124,
        "status": "success",
        "trigger_type": "scheduled",
        "records_succeeded": 487
      }
      // ... more syncs (last 20)
    ],
    "recent_errors": [
      {
        "id": "uuid",
        "provider": "whoop",
        "started_at": "2025-12-12T14:30:00Z",
        "status": "failed",
        "error_code": "AUTH_EXPIRED",
        "error_message": "OAuth token expired"
      }
      // ... more errors (last 10)
    ],
    "stats": {
      "total_syncs": 342,
      "successful_syncs": 327,
      "failed_syncs": 15,
      "total_data_points": 125678
    }
  }
}
```

**Implementation:**
```typescript
router.get('/users/:id', requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    // Validate UUID
    if (!id.match(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i)) {
      return res.status(400).json({
        success: false,
        error: { code: 'INVALID_ID', message: 'Invalid user ID format' }
      });
    }

    // Fetch user
    const userResult = await pool.query(
      'SELECT id, email, name, role, email_verified, created_at FROM users WHERE id = $1',
      [id]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' }
      });
    }

    // Fetch data sources
    const sourcesResult = await pool.query(
      `SELECT id, provider, device_name, connection_status, source_type, last_sync_at, created_at
       FROM data_sources
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [id]
    );

    // Fetch recent syncs
    const syncsResult = await pool.query(
      `SELECT id, provider, started_at, completed_at, duration_ms, status, trigger_type, records_succeeded
       FROM sync_runs
       WHERE user_id = $1
       ORDER BY started_at DESC
       LIMIT 20`,
      [id]
    );

    // Fetch recent errors
    const errorsResult = await pool.query(
      `SELECT id, provider, started_at, status, error_code, error_message
       FROM sync_runs
       WHERE user_id = $1 AND status = 'failed'
       ORDER BY started_at DESC
       LIMIT 10`,
      [id]
    );

    // Fetch stats
    const statsResult = await pool.query(
      `SELECT
        COUNT(*) as total_syncs,
        COUNT(*) FILTER (WHERE status = 'success') as successful_syncs,
        COUNT(*) FILTER (WHERE status = 'failed') as failed_syncs,
        SUM(records_succeeded) as total_data_points
       FROM sync_runs
       WHERE user_id = $1`,
      [id]
    );

    res.json({
      success: true,
      data: {
        user: userResult.rows[0],
        data_sources: sourcesResult.rows,
        recent_syncs: syncsResult.rows,
        recent_errors: errorsResult.rows,
        stats: statsResult.rows[0]
      }
    });
  } catch (error) {
    console.error('Admin user detail error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to fetch user details' }
    });
  }
});
```

---

### 4. Trigger User Sync Endpoint

#### `POST /api/v1/admin/users/:id/sync`

**Auth:** Requires `admin` role (write operation)

**Path Parameters:**
- `id` (UUID): User ID

**Request Body:**
```json
{
  "provider": "fitbit" // or "all"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "message": "Sync initiated for 1 data source(s)",
    "sync_runs": [
      {
        "id": "uuid",
        "data_source_id": "uuid",
        "provider": "fitbit",
        "status": "running",
        "started_at": "2025-12-13T10:30:00Z"
      }
    ]
  }
}
```

**Implementation:**
```typescript
router.post('/users/:id/sync', requireAdmin, requireAdminWrite, async (req, res) => {
  try {
    const { id } = req.params;
    const { provider } = req.body;

    if (!provider) {
      return res.status(400).json({
        success: false,
        error: { code: 'VALIDATION_ERROR', message: 'Provider is required' }
      });
    }

    // Validate user exists
    const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [id]);
    if (userCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'USER_NOT_FOUND', message: 'User not found' }
      });
    }

    // Get data sources to sync
    let sourcesQuery = `
      SELECT id FROM data_sources
      WHERE user_id = $1
        AND connection_status = 'connected'
        AND source_type = 'oauth'
    `;
    const params = [id];

    if (provider !== 'all') {
      params.push(provider);
      sourcesQuery += ` AND provider = $${params.length}`;
    }

    const sourcesResult = await pool.query(sourcesQuery, params);

    if (sourcesResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'NO_SOURCES', message: 'No connected sources found for this provider' }
      });
    }

    // Initiate syncs (reuse existing syncUserDataSource from syncScheduler)
    const { syncUserDataSource } = require('../jobs/syncScheduler');
    const syncRuns = [];

    for (const source of sourcesResult.rows) {
      try {
        const syncRunId = await syncUserDataSource(
          id,
          provider === 'all' ? undefined : provider,
          'manual',
          req.user.userId // triggered_by_admin_id
        );
        syncRuns.push({
          id: syncRunId,
          data_source_id: source.id,
          provider: provider === 'all' ? 'multiple' : provider,
          status: 'running',
          started_at: new Date().toISOString()
        });
      } catch (syncError) {
        console.error(`Failed to sync source ${source.id}:`, syncError);
      }
    }

    // Log audit trail
    await pool.query(
      `INSERT INTO admin_audit_logs
       (admin_user_id, admin_email, admin_role, action, target_type, target_id, payload, ip_address)
       VALUES ($1, $2, $3, 'trigger_sync', 'user', $4, $5, $6)`,
      [
        req.user.userId,
        req.user.email,
        req.user.role,
        id,
        JSON.stringify({ provider }),
        req.ip
      ]
    );

    res.json({
      success: true,
      data: {
        message: `Sync initiated for ${syncRuns.length} data source(s)`,
        sync_runs: syncRuns
      }
    });
  } catch (error) {
    console.error('Admin trigger sync error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to trigger sync' }
    });
  }
});
```

---

### 5. Data Sources List Endpoint

#### `GET /api/v1/admin/data-sources`

**Auth:** Requires `admin` or `viewer` role

**Query Parameters:**
- `provider` (string, optional): Filter by provider
- `status` (string, optional): Filter by connection_status
- `stale` (boolean, optional): Filter sources with no sync in 7+ days
- `sort` (string, optional): Sort field - default: last_sync_at
- `order` (string, optional): Sort order - default: desc
- `limit` (number, optional): Page size - default: 50
- `offset` (number, optional): Pagination offset - default: 0

**Response:**
```json
{
  "success": true,
  "data": {
    "data_sources": [
      {
        "id": "uuid",
        "user_id": "uuid",
        "user_email": "user@example.com",
        "provider": "fitbit",
        "device_name": "Fitbit Charge 6",
        "connection_status": "connected",
        "source_type": "oauth",
        "last_sync_at": "2025-12-13T08:15:00Z",
        "created_at": "2025-11-20T14:22:00Z",
        "days_since_sync": 0.5
      }
      // ... more sources
    ],
    "total": 2150,
    "limit": 50,
    "offset": 0
  }
}
```

**Implementation:** (Similar pattern to users list, using data_sources table with user JOIN)

---

### 6. Data Source Actions Endpoint

#### `POST /api/v1/admin/data-sources/:id/sync`

**Auth:** Requires `admin` role

**Description:** Trigger manual sync for a specific data source.

**Response:**
```json
{
  "success": true,
  "data": {
    "sync_run_id": "uuid",
    "status": "running"
  }
}
```

#### `POST /api/v1/admin/data-sources/:id/disable`

**Auth:** Requires `admin` role

**Description:** Disable a data source (set connection_status to 'disconnected').

**Response:**
```json
{
  "success": true,
  "data": {
    "message": "Data source disabled successfully"
  }
}
```

---

### 7. Sync Runs Endpoints

#### `GET /api/v1/admin/sync-runs`

**Auth:** Requires `admin` or `viewer` role

**Query Parameters:**
- `status` (string, optional): Filter by status
- `provider` (string, optional): Filter by provider
- `trigger_type` (string, optional): Filter by trigger_type
- `user_id` (UUID, optional): Filter by user
- `limit` (number, optional): Page size - default: 50
- `offset` (number, optional): Pagination offset - default: 0

**Response:**
```json
{
  "success": true,
  "data": {
    "sync_runs": [
      {
        "id": "uuid",
        "user_id": "uuid",
        "user_email": "user@example.com",
        "provider": "fitbit",
        "trigger_type": "scheduled",
        "started_at": "2025-12-13T08:15:00Z",
        "completed_at": "2025-12-13T08:15:03Z",
        "duration_ms": 3124,
        "status": "success",
        "records_succeeded": 487,
        "error_message": null
      }
      // ... more runs
    ],
    "total": 15234,
    "limit": 50,
    "offset": 0
  }
}
```

#### `GET /api/v1/admin/sync-runs/:id`

**Auth:** Requires `admin` or `viewer` role

**Description:** Get detailed sync run with granular item-level results.

**Response:**
```json
{
  "success": true,
  "data": {
    "sync_run": {
      "id": "uuid",
      "user_id": "uuid",
      "user_email": "user@example.com",
      "provider": "fitbit",
      "trigger_type": "manual",
      "triggered_by_admin_email": "admin@sealab.example.com",
      "started_at": "2025-12-13T08:15:00Z",
      "completed_at": "2025-12-13T08:15:03Z",
      "duration_ms": 3124,
      "status": "success",
      "records_attempted": 500,
      "records_succeeded": 487,
      "records_failed": 13,
      "error_code": null,
      "error_message": null
    },
    "items": [
      {
        "id": "uuid",
        "data_type": "heart_rate",
        "started_at": "2025-12-13T08:15:00Z",
        "completed_at": "2025-12-13T08:15:02Z",
        "duration_ms": 2100,
        "status": "success",
        "records_fetched": 287,
        "records_inserted": 287,
        "records_updated": 0,
        "records_skipped": 0
      },
      {
        "id": "uuid",
        "data_type": "sleep_sessions",
        "started_at": "2025-12-13T08:15:02Z",
        "completed_at": "2025-12-13T08:15:03Z",
        "duration_ms": 1024,
        "status": "success",
        "records_fetched": 2,
        "records_inserted": 2,
        "records_updated": 0,
        "records_skipped": 0
      }
      // ... more items
    ]
  }
}
```

---

### 8. Errors Endpoints

#### `GET /api/v1/admin/errors`

**Auth:** Requires `admin` or `viewer` role

**Query Parameters:**
- `provider` (string, optional): Filter by provider
- `status` (string, optional): Filter by status (active, acknowledged, resolved)
- `sort` (string, optional): Sort field - default: last_occurrence
- `limit` (number, optional): Page size - default: 50
- `offset` (number, optional): Pagination offset - default: 0

**Response:**
```json
{
  "success": true,
  "data": {
    "error_groups": [
      {
        "id": "uuid",
        "error_code": "AUTH_EXPIRED",
        "provider": "whoop",
        "first_occurrence": "2025-12-10T14:30:00Z",
        "last_occurrence": "2025-12-13T09:15:00Z",
        "occurrence_count": 23,
        "affected_users_count": 8,
        "affected_data_sources_count": 8,
        "status": "active",
        "sample_error_message": "OAuth token expired or revoked"
      }
      // ... more error groups
    ],
    "total": 8,
    "limit": 50,
    "offset": 0
  }
}
```

#### `POST /api/v1/admin/errors/:groupId/acknowledge`

**Auth:** Requires `admin` role

**Description:** Mark an error group as acknowledged.

**Response:**
```json
{
  "success": true,
  "data": {
    "message": "Error group acknowledged",
    "error_group_id": "uuid"
  }
}
```

**Implementation:**
```typescript
router.post('/errors/:groupId/acknowledge', requireAdmin, requireAdminWrite, async (req, res) => {
  try {
    const { groupId } = req.params;

    const result = await pool.query(
      `UPDATE error_groups
       SET status = 'acknowledged',
           acknowledged_by_admin_id = $1,
           acknowledged_at = NOW()
       WHERE id = $2
       RETURNING id`,
      [req.user.userId, groupId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: { code: 'ERROR_GROUP_NOT_FOUND', message: 'Error group not found' }
      });
    }

    // Log audit trail
    await pool.query(
      `INSERT INTO admin_audit_logs
       (admin_user_id, admin_email, admin_role, action, target_type, target_id, ip_address)
       VALUES ($1, $2, $3, 'ack_error', 'error_group', $4, $5)`,
      [req.user.userId, req.user.email, req.user.role, groupId, req.ip]
    );

    res.json({
      success: true,
      data: {
        message: 'Error group acknowledged',
        error_group_id: groupId
      }
    });
  } catch (error) {
    console.error('Admin ack error:', error);
    res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Failed to acknowledge error' }
    });
  }
});
```

---

### 9. Audit Logs Endpoint (Bonus)

#### `GET /api/v1/admin/audit-logs`

**Auth:** Requires `admin` role only

**Query Parameters:**
- `admin_user_id` (UUID, optional): Filter by admin user
- `action` (string, optional): Filter by action type
- `limit` (number, optional): Page size - default: 50
- `offset` (number, optional): Pagination offset - default: 0

**Response:**
```json
{
  "success": true,
  "data": {
    "logs": [
      {
        "id": "uuid",
        "admin_email": "admin@sealab.example.com",
        "admin_role": "admin",
        "action": "trigger_sync",
        "target_type": "user",
        "target_id": "uuid",
        "payload": {
          "provider": "fitbit"
        },
        "ip_address": "192.168.1.1",
        "created_at": "2025-12-13T10:30:00Z"
      }
      // ... more logs
    ],
    "total": 1523,
    "limit": 50,
    "offset": 0
  }
}
```

---

## Frontend Admin Pages

### Route Structure

```
/admin
├── /admin (redirect to /admin/overview)
├── /admin/overview - Dashboard overview
├── /admin/users - Users list
├── /admin/users/:id - User detail
├── /admin/sources - Data sources list
├── /admin/syncs - Sync runs list
├── /admin/syncs/:id - Sync run detail
└── /admin/errors - Errors inbox
```

### Layout Component

**File:** `frontend/app/admin/layout.tsx`

```tsx
'use client';

import { useAuth } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const { user, loading } = useAuth(true); // Require auth
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const checkAdminAccess = async () => {
      if (loading) return;

      if (!user) {
        router.push('/auth/login?redirect=/admin');
        return;
      }

      try {
        // Check admin access by calling a test endpoint
        const response = await fetch('/api/v1/admin/overview', {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('auth_token')}`
          }
        });

        if (response.status === 403) {
          router.push('/dashboard'); // Redirect non-admin users
          return;
        }

        if (response.ok) {
          setIsAdmin(true);
        }
      } catch (error) {
        console.error('Admin check failed:', error);
        router.push('/dashboard');
      } finally {
        setChecking(false);
      }
    };

    checkAdminAccess();
  }, [user, loading, router]);

  if (loading || checking) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  if (!isAdmin) {
    return null; // Will redirect
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200">
        <div className="p-6">
          <h1 className="text-xl font-semibold text-gray-900">Admin Dashboard</h1>
          <p className="text-sm text-gray-500 mt-1">{user?.email}</p>
        </div>

        <nav className="px-3">
          <NavLink href="/admin/overview" icon="📊">Overview</NavLink>
          <NavLink href="/admin/users" icon="👥">Users</NavLink>
          <NavLink href="/admin/sources" icon="🔌">Data Sources</NavLink>
          <NavLink href="/admin/syncs" icon="🔄">Sync Runs</NavLink>
          <NavLink href="/admin/errors" icon="⚠️">Errors</NavLink>

          <div className="border-t border-gray-200 my-4"></div>

          <NavLink href="/dashboard" icon="←">Back to Dashboard</NavLink>
        </nav>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto py-6 px-8">
          {children}
        </div>
      </main>
    </div>
  );
}

function NavLink({ href, icon, children }: { href: string; icon: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-3 py-2 rounded-lg text-gray-700 hover:bg-gray-100 transition-colors"
    >
      <span>{icon}</span>
      <span className="text-sm font-medium">{children}</span>
    </Link>
  );
}
```

---

### Page 1: Overview Dashboard

**File:** `frontend/app/admin/overview/page.tsx`

```tsx
'use client';

import { useEffect, useState } from 'react';
import { getAuthHeaders } from '@/lib/auth';

interface OverviewStats {
  total_users: number;
  users_last_7_days: number;
  users_last_30_days: number;
  connected_sources: number;
  error_sources: number;
  syncs_last_24h: number;
  successful_syncs_last_24h: number;
  failed_syncs_last_24h: number;
  active_error_groups: number;
}

interface ProviderStats {
  provider: string;
  total_syncs: number;
  successful_syncs: number;
  failed_syncs: number;
  success_rate_pct: number;
  avg_duration_ms: number;
}

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [providers, setProviders] = useState<ProviderStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchOverview();
  }, []);

  const fetchOverview = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/v1/admin/overview', {
        headers: getAuthHeaders()
      });

      if (!response.ok) {
        throw new Error('Failed to fetch overview');
      }

      const data = await response.json();
      setStats(data.data.stats);
      setProviders(data.data.provider_breakdown);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load overview');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingState />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={fetchOverview} />;
  }

  if (!stats) {
    return <EmptyState message="No data available" />;
  }

  const syncSuccessRate = stats.syncs_last_24h > 0
    ? ((stats.successful_syncs_last_24h / stats.syncs_last_24h) * 100).toFixed(1)
    : '0';

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-gray-900">Overview</h1>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Users"
          value={stats.total_users}
          subtext={`+${stats.users_last_7_days} this week`}
          icon="👥"
        />
        <StatCard
          label="Connected Sources"
          value={stats.connected_sources}
          subtext={`${stats.error_sources} with errors`}
          icon="🔌"
          danger={stats.error_sources > 0}
        />
        <StatCard
          label="Syncs (24h)"
          value={stats.syncs_last_24h}
          subtext={`${syncSuccessRate}% success rate`}
          icon="🔄"
        />
        <StatCard
          label="Active Errors"
          value={stats.active_error_groups}
          subtext="Error groups"
          icon="⚠️"
          danger={stats.active_error_groups > 0}
        />
      </div>

      {/* Provider Breakdown */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Provider Performance (7 days)</h2>

        {providers.length === 0 ? (
          <EmptyState message="No sync data available" />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Provider</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total Syncs</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Success Rate</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Avg Duration</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Last Sync</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {providers.map((provider) => (
                  <tr key={provider.provider} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm font-medium text-gray-900 capitalize">
                      {provider.provider}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-600">
                      {provider.total_syncs}
                    </td>
                    <td className="px-4 py-3 text-sm text-right">
                      <span className={`font-medium ${
                        provider.success_rate_pct >= 95 ? 'text-green-600' :
                        provider.success_rate_pct >= 85 ? 'text-yellow-600' :
                        'text-red-600'
                      }`}>
                        {provider.success_rate_pct}%
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-600">
                      {provider.avg_duration_ms ? `${(provider.avg_duration_ms / 1000).toFixed(1)}s` : '-'}
                    </td>
                    <td className="px-4 py-3 text-sm text-right text-gray-500">
                      {provider.last_sync_at ? new Date(provider.last_sync_at).toLocaleString() : '-'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({ label, value, subtext, icon, danger = false }: {
  label: string;
  value: number;
  subtext: string;
  icon: string;
  danger?: boolean;
}) {
  return (
    <div className="bg-white rounded-lg shadow p-6">
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <p className="text-sm font-medium text-gray-500">{label}</p>
          <p className={`text-3xl font-semibold mt-2 ${danger ? 'text-red-600' : 'text-gray-900'}`}>
            {value.toLocaleString()}
          </p>
          <p className="text-sm text-gray-500 mt-1">{subtext}</p>
        </div>
        <div className="text-4xl">{icon}</div>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex items-center justify-center py-12">
      <div className="text-gray-500">Loading...</div>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
      <p className="text-red-800 font-medium">{message}</p>
      <button
        onClick={onRetry}
        className="mt-4 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
      >
        Retry
      </button>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="text-center py-12 text-gray-500">
      {message}
    </div>
  );
}
```

---

### Page 2: Users List

**File:** `frontend/app/admin/users/page.tsx`

```tsx
'use client';

import { useEffect, useState } from 'react';
import { getAuthHeaders } from '@/lib/auth';
import Link from 'next/link';

interface User {
  id: string;
  email: string;
  name: string;
  created_at: string;
  connected_sources_count: number;
  error_sources_count: number;
  last_sync_at: string | null;
  providers: string[];
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState('');
  const [total, setTotal] = useState(0);

  useEffect(() => {
    fetchUsers();
  }, [search, providerFilter]);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (providerFilter) params.append('provider', providerFilter);

      const response = await fetch(`/api/v1/admin/users?${params}`, {
        headers: getAuthHeaders()
      });

      if (!response.ok) {
        throw new Error('Failed to fetch users');
      }

      const data = await response.json();
      setUsers(data.data.users);
      setTotal(data.data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-gray-900">Users</h1>
        <div className="text-sm text-gray-500">{total} total</div>
      </div>

      {/* Filters */}
      <div className="flex gap-4">
        <input
          type="text"
          placeholder="Search by email or name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="">All Providers</option>
          <option value="fitbit">Fitbit</option>
          <option value="oura">Oura</option>
          <option value="whoop">Whoop</option>
          <option value="garmin">Garmin</option>
        </select>
      </div>

      {/* Users Table */}
      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchUsers} />
      ) : users.length === 0 ? (
        <EmptyState message="No users found" />
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">User</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Providers</th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Sources</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Last Sync</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Joined</th>
                <th className="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {users.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4">
                    <div className="text-sm font-medium text-gray-900">{user.email}</div>
                    {user.name && <div className="text-sm text-gray-500">{user.name}</div>}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex gap-1">
                      {user.providers?.map((provider) => (
                        <span
                          key={provider}
                          className="px-2 py-1 text-xs font-medium bg-blue-100 text-blue-800 rounded capitalize"
                        >
                          {provider}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="text-sm text-gray-900">{user.connected_sources_count}</div>
                    {user.error_sources_count > 0 && (
                      <div className="text-xs text-red-600">{user.error_sources_count} errors</div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {user.last_sync_at ? new Date(user.last_sync_at).toLocaleString() : 'Never'}
                  </td>
                  <td className="px-6 py-4 text-sm text-gray-500">
                    {new Date(user.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/admin/users/${user.id}`}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                    >
                      View →
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Reuse LoadingState, ErrorState, EmptyState from overview page
```

---

### Page 3: User Detail

**File:** `frontend/app/admin/users/[id]/page.tsx`

```tsx
'use client';

import { useEffect, useState } from 'react';
import { getAuthHeaders } from '@/lib/auth';
import { useParams } from 'next/navigation';

interface UserDetail {
  user: {
    id: string;
    email: string;
    name: string;
    created_at: string;
  };
  data_sources: Array<{
    id: string;
    provider: string;
    device_name: string;
    connection_status: string;
    last_sync_at: string;
  }>;
  recent_syncs: Array<{
    id: string;
    provider: string;
    started_at: string;
    status: string;
    duration_ms: number;
  }>;
  stats: {
    total_syncs: number;
    successful_syncs: number;
    failed_syncs: number;
  };
}

export default function AdminUserDetailPage() {
  const params = useParams();
  const userId = params.id as string;
  const [data, setData] = useState<UserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    fetchUserDetail();
  }, [userId]);

  const fetchUserDetail = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/v1/admin/users/${userId}`, {
        headers: getAuthHeaders()
      });

      if (!response.ok) throw new Error('Failed to fetch user');

      const result = await response.json();
      setData(result.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const triggerSync = async (provider: string) => {
    if (!confirm(`Trigger manual sync for ${provider}?`)) return;

    try {
      setSyncing(true);
      const response = await fetch(`/api/v1/admin/users/${userId}/sync`, {
        method: 'POST',
        headers: {
          ...getAuthHeaders(),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ provider })
      });

      if (!response.ok) throw new Error('Sync failed');

      alert('Sync initiated successfully');
      fetchUserDetail(); // Refresh
    } catch (err) {
      alert('Failed to trigger sync');
    } finally {
      setSyncing(false);
    }
  };

  if (loading) return <div>Loading...</div>;
  if (!data) return <div>User not found</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-gray-900">{data.user.email}</h1>
        <p className="text-sm text-gray-500">User ID: {data.user.id}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Total Syncs" value={data.stats.total_syncs} />
        <StatCard label="Successful" value={data.stats.successful_syncs} />
        <StatCard label="Failed" value={data.stats.failed_syncs} danger />
      </div>

      {/* Data Sources */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Connected Sources</h2>
          <button
            onClick={() => triggerSync('all')}
            disabled={syncing}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
          >
            {syncing ? 'Syncing...' : 'Sync All'}
          </button>
        </div>

        <div className="space-y-3">
          {data.data_sources.map((source) => (
            <div key={source.id} className="flex items-center justify-between border border-gray-200 rounded-lg p-4">
              <div>
                <div className="font-medium capitalize">{source.provider}</div>
                <div className="text-sm text-gray-500">{source.device_name}</div>
                <div className="text-xs text-gray-400">
                  Last sync: {source.last_sync_at ? new Date(source.last_sync_at).toLocaleString() : 'Never'}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={source.connection_status} />
                <button
                  onClick={() => triggerSync(source.provider)}
                  disabled={syncing}
                  className="px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded"
                >
                  Sync
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Syncs */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Recent Syncs</h2>
        <div className="space-y-2">
          {data.recent_syncs.map((sync) => (
            <div key={sync.id} className="flex items-center justify-between border-b border-gray-100 pb-2">
              <div>
                <span className="font-medium capitalize">{sync.provider}</span>
                <span className="text-sm text-gray-500 ml-2">
                  {new Date(sync.started_at).toLocaleString()}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-gray-500">{sync.duration_ms}ms</span>
                <StatusBadge status={sync.status} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, danger = false }: { label: string; value: number; danger?: boolean }) {
  return (
    <div className="bg-white rounded-lg shadow p-4">
      <div className="text-sm text-gray-500">{label}</div>
      <div className={`text-2xl font-semibold mt-1 ${danger ? 'text-red-600' : 'text-gray-900'}`}>
        {value}
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors = {
    connected: 'bg-green-100 text-green-800',
    success: 'bg-green-100 text-green-800',
    error: 'bg-red-100 text-red-800',
    failed: 'bg-red-100 text-red-800',
    running: 'bg-blue-100 text-blue-800',
    disconnected: 'bg-gray-100 text-gray-800'
  };

  return (
    <span className={`px-2 py-1 text-xs font-medium rounded ${colors[status as keyof typeof colors] || colors.disconnected}`}>
      {status}
    </span>
  );
}
```

---

### Page 4: Data Sources List

Similar structure to Users List, displaying data sources with filters.

### Page 5: Sync Runs List and Detail

Similar structure to Users List and Detail, showing sync_runs data.

### Page 6: Errors Inbox

Display error_groups with acknowledge button.

---

## Acceptance Criteria & UI States

### Global UI States

All admin pages must handle:

1. **Loading State**: Show spinner or skeleton while fetching data
2. **Empty State**: Show helpful message when no data exists
3. **Error State**: Show error message with retry button
4. **Unauthorized (403)**: Redirect to login or dashboard

### Specific Page Criteria

#### Overview Page
- ✅ Displays all stats from API within 2 seconds
- ✅ Shows error state if API fails
- ✅ Provider table shows success rate with color coding (green >95%, yellow >85%, red <85%)
- ✅ All numbers properly formatted with commas

#### Users List
- ✅ Search box debounces input (500ms delay)
- ✅ Provider filter updates results immediately
- ✅ Clicking user row navigates to detail page
- ✅ Shows "No users found" when filter returns empty

#### User Detail
- ✅ "Sync All" button shows confirmation dialog
- ✅ Individual sync buttons trigger confirmation
- ✅ Sync buttons disabled while sync in progress
- ✅ Success/error toast notification after sync trigger
- ✅ Page refreshes data after sync initiated

#### Data Sources List
- ✅ Stale filter shows sources with no sync in 7+ days
- ✅ Disable button shows confirmation dialog
- ✅ Status badges color-coded (green/red/gray)

#### Sync Runs Detail
- ✅ Shows granular item-level breakdown
- ✅ Duration displayed in human-readable format (ms → s)
- ✅ Error details expandable if present

#### Errors Inbox
- ✅ Groups sorted by last_occurrence (most recent first)
- ✅ Acknowledge button requires confirmation
- ✅ Acknowledged errors visually distinguished (gray background)
- ✅ Shows affected user/source counts

---

## Implementation Checklist

### Phase 1: Database & Backend (Week 1)

**Database Setup:**
- [ ] Create migration file `006_admin_system.sql`
- [ ] Run migration to add admin tables and views
- [ ] Verify all indexes are created properly

**Admin Authentication:**
- [ ] Implement `requireAdmin` middleware in `backend/src/middleware/adminAuth.ts`
- [ ] Implement `requireAdminWrite` middleware for write operations
- [ ] Create admin promotion CLI script `backend/scripts/promote-admin.ts`
- [ ] Test middleware with admin and viewer roles

**Audit Logging:**
- [ ] Create audit logging utility function `backend/src/utils/auditLog.ts`
- [ ] Test audit log writing to database

**Sync Tracking:**
- [ ] Update `syncScheduler.ts` to create sync_runs records
- [ ] Update sync functions to log sync_run_items
- [ ] Update error handling to populate error_groups table

**Admin API Endpoints:**
- [ ] Implement `GET /api/v1/admin/overview` endpoint
- [ ] Implement `GET /api/v1/admin/users` with search/filter/pagination
- [ ] Implement `GET /api/v1/admin/users/:id` with full details
- [ ] Implement `POST /api/v1/admin/users/:id/sync` with audit logging
- [ ] Implement `GET /api/v1/admin/data-sources` with filters
- [ ] Implement `POST /api/v1/admin/data-sources/:id/sync`
- [ ] Implement `POST /api/v1/admin/data-sources/:id/disable`
- [ ] Implement `GET /api/v1/admin/sync-runs` with filters
- [ ] Implement `GET /api/v1/admin/sync-runs/:id` with items
- [ ] Implement `GET /api/v1/admin/errors` with grouping
- [ ] Implement `POST /api/v1/admin/errors/:groupId/acknowledge`
- [ ] Create admin routes file `backend/src/routes/admin.ts`
- [ ] Register admin routes in main Express app

**Testing:**
- [ ] Test RBAC enforcement on all admin endpoints
- [ ] Test viewer role (read-only access)
- [ ] Test non-admin user gets 403
- [ ] Promote test admin user and verify full access

### Phase 2: Frontend Layout & Auth (Week 1-2)

**Layout & Navigation:**
- [ ] Create `frontend/app/admin/layout.tsx` with sidebar
- [ ] Add navigation links (Overview, Users, Sources, Syncs, Errors)
- [ ] Implement admin access check (verify role on mount)
- [ ] Add 403 redirect for non-admin users
- [ ] Add loading state while checking admin access

**Shared Components:**
- [ ] Create `StatCard` component with icon, value, and subtext
- [ ] Create `LoadingState` component (spinner or skeleton)
- [ ] Create `ErrorState` component with retry button
- [ ] Create `EmptyState` component with message
- [ ] Create `StatusBadge` component with color coding
- [ ] Create `frontend/lib/adminApi.ts` for centralized API calls
- [ ] Create `frontend/types/admin.ts` for TypeScript interfaces

### Phase 3: Admin Pages (Week 2-3)

**Overview Dashboard:**
- [ ] Create `frontend/app/admin/overview/page.tsx`
- [ ] Implement stats grid (users, sources, syncs, errors)
- [ ] Build provider performance table with success rates
- [ ] Add color coding for success rates (green >95%, yellow >85%, red <85%)
- [ ] Implement auto-refresh (optional)

**Users Management:**
- [ ] Create `frontend/app/admin/users/page.tsx`
- [ ] Implement search box with debounce (500ms)
- [ ] Add provider filter dropdown
- [ ] Build users table with pagination
- [ ] Add "View" link to user detail page
- [ ] Create `frontend/app/admin/users/[id]/page.tsx`
- [ ] Display user info and stats
- [ ] Show connected data sources with status badges
- [ ] Add "Sync All" button with confirmation dialog
- [ ] Add individual source sync buttons
- [ ] Display recent syncs and errors tables
- [ ] Show success/error toast notifications

**Data Sources Management:**
- [ ] Create `frontend/app/admin/sources/page.tsx`
- [ ] Implement provider and status filters
- [ ] Add "stale" filter (no sync in 7+ days)
- [ ] Build data sources table with user info
- [ ] Add sync and disable actions
- [ ] Implement confirmation dialogs for actions

**Sync Runs Tracking:**
- [ ] Create `frontend/app/admin/syncs/page.tsx`
- [ ] Add filters (status, provider, trigger_type)
- [ ] Build sync runs table with pagination
- [ ] Create `frontend/app/admin/syncs/[id]/page.tsx`
- [ ] Display sync run details and timing
- [ ] Show granular sync_run_items table
- [ ] Format durations (ms → seconds)
- [ ] Display error details if failed

**Errors Inbox:**
- [ ] Create `frontend/app/admin/errors/page.tsx`
- [ ] Implement error groups table
- [ ] Add provider and status filters
- [ ] Sort by last_occurrence (most recent first)
- [ ] Show affected users/sources counts
- [ ] Add acknowledge button with confirmation
- [ ] Style acknowledged errors (gray background)

### Phase 4: Testing & Polish (Week 3-4)

**Functional Testing:**
- [ ] Test user search and filtering
- [ ] Test manual sync trigger (single provider)
- [ ] Test manual sync trigger (all providers)
- [ ] Test data source disable/enable
- [ ] Test error acknowledgment
- [ ] Verify pagination works on all list pages
- [ ] Test sorting on all sortable columns

**Authorization Testing:**
- [ ] Verify admin role has full access to all endpoints
- [ ] Verify viewer role can read but not write
- [ ] Verify viewer gets 403 on POST/PUT/DELETE
- [ ] Verify non-admin users get 403 on all /admin routes
- [ ] Test JWT expiry handling

**Error Handling:**
- [ ] Test API failure scenarios (500 errors)
- [ ] Test network errors (offline mode)
- [ ] Test malformed responses
- [ ] Verify error messages are user-friendly
- [ ] Test retry buttons work correctly

**UI/UX Testing:**
- [ ] Test responsive design on mobile (320px width)
- [ ] Test responsive design on tablet (768px width)
- [ ] Test responsive design on desktop (1920px width)
- [ ] Verify loading states show while fetching
- [ ] Verify empty states show when no data
- [ ] Test confirmation dialogs (cancel and confirm)
- [ ] Verify toast notifications appear and auto-dismiss

**Data Validation:**
- [ ] Verify audit logs are created for all admin actions
- [ ] Check audit logs include IP address and user agent
- [ ] Verify sync_runs are created when sync triggered
- [ ] Verify error_groups are populated correctly
- [ ] Test stale data detection (sources with no sync in 7+ days)

**Performance Testing:**
- [ ] Test overview page with 10,000+ users
- [ ] Test users list pagination with large dataset
- [ ] Verify database queries use indexes (check EXPLAIN)
- [ ] Test concurrent admin actions (multiple admins)
- [ ] Measure page load times (<2 seconds)

### Phase 5: Nice-to-Have Features (Future)

- [ ] Real-time sync updates via WebSocket
- [ ] Advanced data quality checks
- [ ] Bulk operations
- [ ] Email alerts
- [ ] Historical trend charts

---

## Technical Notes

### Security Considerations

1. **SQL Injection**: Use parameterized queries (`$1, $2`) for all database operations
2. **RBAC**: Always check role in backend, never trust frontend
3. **Audit Trail**: Log all write operations with IP address
4. **Rate Limiting**: Consider adding rate limits to admin endpoints
5. **Session Management**: JWT expiry (7 days) is acceptable for admins

### Performance Optimization

1. **Database Indexes**: All critical columns indexed (see migration)
2. **Views**: Use pre-computed views for dashboard stats
3. **Pagination**: Default 50 items, max 100
4. **Caching**: Consider Redis caching for overview stats (5 min TTL)

### Error Handling

1. **Validation**: Validate all inputs (UUIDs, enums, pagination params)
2. **Graceful Degradation**: Show partial data if some queries fail
3. **User Feedback**: Always show actionable error messages

### Code Reusability

1. **Shared Components**: LoadingState, ErrorState, EmptyState, StatusBadge
2. **API Client**: Centralize fetch calls in `/lib/adminApi.ts`
3. **Type Definitions**: Create `/types/admin.ts` for all interfaces

---

## Appendix: Sample SQL Queries

### Promote User to Admin

```sql
UPDATE users SET role = 'admin' WHERE email = 'admin@sealab.example.com';
```

### Find Users with Stale Data

```sql
SELECT * FROM admin_stale_data_sources LIMIT 50;
```

### Get Provider Success Rates

```sql
SELECT * FROM admin_provider_sync_stats ORDER BY success_rate_pct ASC;
```

### Find Most Common Errors (Last 7 Days)

```sql
SELECT error_code, COUNT(*) as count
FROM sync_runs
WHERE status = 'failed' AND started_at > NOW() - INTERVAL '7 days'
GROUP BY error_code
ORDER BY count DESC
LIMIT 10;
```

### Audit Log for Specific Admin

```sql
SELECT action, target_type, target_id, created_at
FROM admin_audit_logs
WHERE admin_user_id = 'uuid'
ORDER BY created_at DESC
LIMIT 50;
```

---

## API Request/Response Examples

### Trigger Sync Request

```bash
curl -X POST http://localhost:3001/api/v1/admin/users/{userId}/sync \
  -H "Authorization: Bearer {admin_jwt}" \
  -H "Content-Type: application/json" \
  -d '{"provider": "fitbit"}'
```

### Acknowledge Error Request

```bash
curl -X POST http://localhost:3001/api/v1/admin/errors/{errorGroupId}/acknowledge \
  -H "Authorization: Bearer {admin_jwt}"
```

### Users List with Filters

```bash
curl "http://localhost:3001/api/v1/admin/users?search=john&provider=fitbit&limit=20" \
  -H "Authorization: Bearer {admin_jwt}"
```

---

## Summary

This admin dashboard specification provides:

✅ **Complete RBAC system** with admin/viewer roles
✅ **Comprehensive database schema** with tracking tables
✅ **9 RESTful API endpoints** with full CRUD operations
✅ **6 admin pages** with responsive UI
✅ **Audit logging** for all admin actions
✅ **Data quality monitoring** with stale data detection
✅ **Implementation-ready code** with SQL migrations, API implementations, and React components

The implementation is designed to be completed in 3-4 weeks with clear phase breakdown and acceptance criteria for each feature.
