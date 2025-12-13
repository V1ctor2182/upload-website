# Database Migrations

This directory contains SQL migration files for the wearable data platform.

## Running Migrations

### Prerequisites

Ensure PostgreSQL is running and you have your database connection details.

### Apply All Migrations

From the `backend` directory:

```bash
# Using DATABASE_URL environment variable
psql $DATABASE_URL -f migrations/001_init_schema.sql
psql $DATABASE_URL -f migrations/002_add_unique_constraints.sql

# Or using connection parameters
psql -h localhost -U postgres -d wearable_data -f migrations/001_init_schema.sql
psql -h localhost -U postgres -d wearable_data -f migrations/002_add_unique_constraints.sql
```

### Apply Single Migration

```bash
psql $DATABASE_URL -f migrations/002_add_unique_constraints.sql
```

## Migration Files

### 001_init_schema.sql
**Created**: 2025-12-10

Creates the initial database schema:
- Users table
- Data sources table (for OAuth and manual uploads)
- Health data tables (heart_rate, hrv, sleep_sessions, steps, workouts)
- Raw uploads table
- Indexes and triggers

### 002_add_unique_constraints.sql
**Created**: 2025-12-12

Adds unique constraints for data deduplication:
- Prevents duplicate sleep sessions, heart rate readings, HRV, workouts, and steps
- Required for OAuth sync system to use `INSERT ... ON CONFLICT DO NOTHING`
- Ensures data integrity when syncing from multiple sources

**Important**: This migration should be applied after 001 but before enabling scheduled syncs.

## Verifying Migrations

Check if constraints exist:

```sql
-- Check sleep_sessions constraints
SELECT conname, contype
FROM pg_constraint
WHERE conrelid = 'sleep_sessions'::regclass;

-- Check all unique constraints
SELECT
  tc.table_name,
  tc.constraint_name,
  tc.constraint_type
FROM information_schema.table_constraints tc
WHERE tc.constraint_type = 'UNIQUE'
  AND tc.table_schema = 'public'
ORDER BY tc.table_name;
```

## Rollback (if needed)

To remove unique constraints from migration 002:

```sql
ALTER TABLE sleep_sessions DROP CONSTRAINT IF EXISTS unique_sleep_session;
ALTER TABLE heart_rate DROP CONSTRAINT IF EXISTS unique_heart_rate;
ALTER TABLE hrv DROP CONSTRAINT IF EXISTS unique_hrv;
ALTER TABLE workouts DROP CONSTRAINT IF EXISTS unique_workout;
ALTER TABLE steps DROP CONSTRAINT IF EXISTS unique_steps_daily;
DROP INDEX IF EXISTS idx_data_sources_unique;
```

## Migration Best Practices

1. **Always backup** your database before running migrations
2. **Test migrations** in development first
3. **Run migrations sequentially** in order
4. **Verify** constraints/indexes were created successfully
5. **Document** any data transformations or breaking changes
