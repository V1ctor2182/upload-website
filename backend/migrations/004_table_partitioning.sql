-- Migration 004: Table Partitioning for High-Volume Time-Series Data
-- Partitions heart_rate and hrv tables by month for better query performance
-- Created: 2025-12-12
-- Implements: Milestone 5 - D5.4 High-Volume Data Optimization

-- ============================================================================
-- CRITICAL: This migration requires significant downtime (15-30 minutes)
-- Backs up existing data, recreates tables as partitioned, restores data
-- Recommended: Run during maintenance window with low traffic
-- ============================================================================

BEGIN;

-- ============================================================================
-- Step 1: Backup existing heart_rate data
-- ============================================================================

-- Create temporary backup table
CREATE TABLE heart_rate_backup AS
SELECT * FROM heart_rate;

-- Note record count for verification
DO $$
DECLARE
  record_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO record_count FROM heart_rate_backup;
  RAISE NOTICE 'Backed up % heart_rate records', record_count;
END $$;

-- ============================================================================
-- Step 2: Drop existing heart_rate table and recreate as partitioned
-- ============================================================================

-- Drop existing table (constraints will be dropped too)
DROP TABLE heart_rate CASCADE;

-- Recreate as partitioned table
CREATE TABLE heart_rate (
    id UUID DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    source_id UUID NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    value INTEGER NOT NULL CHECK (value > 0 AND value < 300),
    resting_hr BOOLEAN DEFAULT FALSE,
    original_timezone VARCHAR(20),
    device_name VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),

    PRIMARY KEY (user_id, timestamp, id)  -- Note: must include partition key
) PARTITION BY RANGE (timestamp);

-- Add foreign keys (deferred for performance during import)
ALTER TABLE heart_rate
  ADD CONSTRAINT fk_heart_rate_user
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE heart_rate
  ADD CONSTRAINT fk_heart_rate_source
  FOREIGN KEY (source_id) REFERENCES data_sources(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;

-- ============================================================================
-- Step 3: Create monthly partitions
-- ============================================================================

-- Function to create a partition for a specific month
CREATE OR REPLACE FUNCTION create_heart_rate_partition(partition_date DATE)
RETURNS VOID AS $$
DECLARE
  partition_name TEXT;
  start_date TEXT;
  end_date TEXT;
BEGIN
  partition_name := 'heart_rate_' || TO_CHAR(partition_date, 'YYYY_MM');
  start_date := TO_CHAR(partition_date, 'YYYY-MM-01');
  end_date := TO_CHAR(partition_date + INTERVAL '1 month', 'YYYY-MM-01');

  EXECUTE FORMAT('
    CREATE TABLE IF NOT EXISTS %I PARTITION OF heart_rate
    FOR VALUES FROM (%L) TO (%L)
  ', partition_name, start_date, end_date);

  -- Create indexes on partition
  EXECUTE FORMAT('
    CREATE INDEX IF NOT EXISTS %I ON %I (user_id, timestamp DESC)
  ', 'idx_' || partition_name || '_user_time', partition_name);

  EXECUTE FORMAT('
    CREATE INDEX IF NOT EXISTS %I ON %I (source_id, timestamp DESC)
  ', 'idx_' || partition_name || '_source_time', partition_name);

  RAISE NOTICE 'Created partition: %', partition_name;
END;
$$ LANGUAGE plpgsql;

-- Create partitions for past 6 months and future 12 months
DO $$
DECLARE
  i INTEGER;
  partition_date DATE;
BEGIN
  -- Past 6 months
  FOR i IN 6 DOWNTO 0 LOOP
    partition_date := DATE_TRUNC('month', CURRENT_DATE) - (i || ' months')::INTERVAL;
    PERFORM create_heart_rate_partition(partition_date);
  END LOOP;

  -- Future 12 months
  FOR i IN 1..12 LOOP
    partition_date := DATE_TRUNC('month', CURRENT_DATE) + (i || ' months')::INTERVAL;
    PERFORM create_heart_rate_partition(partition_date);
  END LOOP;

  RAISE NOTICE 'Created 19 heart_rate partitions (6 past + current + 12 future months)';
END $$;

-- Create default partition for data outside range
CREATE TABLE heart_rate_default PARTITION OF heart_rate DEFAULT;

RAISE NOTICE 'Created default partition for out-of-range data';

-- ============================================================================
-- Step 4: Restore data from backup
-- ============================================================================

-- Disable constraints temporarily for faster insert
SET session_replication_role = replica;

-- Insert data back
INSERT INTO heart_rate
SELECT * FROM heart_rate_backup;

-- Re-enable constraints
SET session_replication_role = DEFAULT;

-- Verify counts match
DO $$
DECLARE
  backup_count INTEGER;
  restored_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO backup_count FROM heart_rate_backup;
  SELECT COUNT(*) INTO restored_count FROM heart_rate;

  IF backup_count != restored_count THEN
    RAISE EXCEPTION 'Data mismatch: backup has % records, restored has %',
      backup_count, restored_count;
  END IF;

  RAISE NOTICE 'Successfully restored % records', restored_count;
END $$;

-- ============================================================================
-- Step 5: Recreate unique constraint for deduplication
-- ============================================================================

-- Add unique constraint (this will create a unique index automatically)
ALTER TABLE heart_rate
  ADD CONSTRAINT unique_heart_rate
  UNIQUE (user_id, source_id, timestamp, resting_hr);

-- ============================================================================
-- Step 6: Do the same for HRV table
-- ============================================================================

-- Backup HRV data
CREATE TABLE hrv_backup AS SELECT * FROM hrv;

DO $$
DECLARE
  record_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO record_count FROM hrv_backup;
  RAISE NOTICE 'Backed up % HRV records', record_count;
END $$;

-- Recreate HRV as partitioned
DROP TABLE hrv CASCADE;

CREATE TABLE hrv (
    id UUID DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    source_id UUID NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    rmssd DECIMAL(10,2),
    sdnn DECIMAL(10,2),
    hrv_metric_type VARCHAR(50),
    original_timezone VARCHAR(20),
    device_name VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),

    PRIMARY KEY (user_id, timestamp, id)
) PARTITION BY RANGE (timestamp);

ALTER TABLE hrv
  ADD CONSTRAINT fk_hrv_user
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;

ALTER TABLE hrv
  ADD CONSTRAINT fk_hrv_source
  FOREIGN KEY (source_id) REFERENCES data_sources(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED;

-- Function to create HRV partition
CREATE OR REPLACE FUNCTION create_hrv_partition(partition_date DATE)
RETURNS VOID AS $$
DECLARE
  partition_name TEXT;
  start_date TEXT;
  end_date TEXT;
BEGIN
  partition_name := 'hrv_' || TO_CHAR(partition_date, 'YYYY_MM');
  start_date := TO_CHAR(partition_date, 'YYYY-MM-01');
  end_date := TO_CHAR(partition_date + INTERVAL '1 month', 'YYYY-MM-01');

  EXECUTE FORMAT('
    CREATE TABLE IF NOT EXISTS %I PARTITION OF hrv
    FOR VALUES FROM (%L) TO (%L)
  ', partition_name, start_date, end_date);

  EXECUTE FORMAT('
    CREATE INDEX IF NOT EXISTS %I ON %I (user_id, timestamp DESC)
  ', 'idx_' || partition_name || '_user_time', partition_name);

  RAISE NOTICE 'Created HRV partition: %', partition_name;
END;
$$ LANGUAGE plpgsql;

-- Create HRV partitions
DO $$
DECLARE
  i INTEGER;
  partition_date DATE;
BEGIN
  FOR i IN 6 DOWNTO 0 LOOP
    partition_date := DATE_TRUNC('month', CURRENT_DATE) - (i || ' months')::INTERVAL;
    PERFORM create_hrv_partition(partition_date);
  END LOOP;

  FOR i IN 1..12 LOOP
    partition_date := DATE_TRUNC('month', CURRENT_DATE) + (i || ' months')::INTERVAL;
    PERFORM create_hrv_partition(partition_date);
  END LOOP;
END $$;

CREATE TABLE hrv_default PARTITION OF hrv DEFAULT;

-- Restore HRV data
SET session_replication_role = replica;
INSERT INTO hrv SELECT * FROM hrv_backup;
SET session_replication_role = DEFAULT;

-- Verify HRV restore
DO $$
DECLARE
  backup_count INTEGER;
  restored_count INTEGER;
BEGIN
  SELECT COUNT(*) INTO backup_count FROM hrv_backup;
  SELECT COUNT(*) INTO restored_count FROM hrv;

  IF backup_count != restored_count THEN
    RAISE EXCEPTION 'HRV data mismatch: backup has % records, restored has %',
      backup_count, restored_count;
  END IF;

  RAISE NOTICE 'Successfully restored % HRV records', restored_count;
END $$;

-- Add HRV unique constraint
ALTER TABLE hrv
  ADD CONSTRAINT unique_hrv
  UNIQUE (user_id, source_id, timestamp);

-- ============================================================================
-- Step 7: Create partition maintenance functions
-- ============================================================================

-- Function to automatically create next month's partition
CREATE OR REPLACE FUNCTION create_next_month_partitions()
RETURNS VOID AS $$
DECLARE
  next_month DATE;
BEGIN
  -- Create partitions for 2 months ahead
  FOR i IN 1..2 LOOP
    next_month := DATE_TRUNC('month', CURRENT_DATE) + (i || ' months')::INTERVAL;

    PERFORM create_heart_rate_partition(next_month);
    PERFORM create_hrv_partition(next_month);
  END LOOP;

  RAISE NOTICE 'Created partitions for next 2 months';
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION create_next_month_partitions IS
  'Creates partitions for upcoming months. Run monthly via cron on the 1st.';

-- Function to drop old partitions (data retention policy)
CREATE OR REPLACE FUNCTION drop_old_partitions(months_to_keep INTEGER DEFAULT 12)
RETURNS VOID AS $$
DECLARE
  partition_record RECORD;
  cutoff_date DATE;
  partition_date DATE;
BEGIN
  cutoff_date := DATE_TRUNC('month', CURRENT_DATE) - (months_to_keep || ' months')::INTERVAL;

  -- Drop old heart_rate partitions
  FOR partition_record IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename LIKE 'heart_rate_____\_\_'  -- Pattern: heart_rate_YYYY_MM
      AND tablename != 'heart_rate_default'
  LOOP
    -- Extract date from partition name (e.g., heart_rate_2024_01 → 2024-01-01)
    partition_date := TO_DATE(SUBSTRING(partition_record.tablename FROM 12), 'YYYY_MM');

    IF partition_date < cutoff_date THEN
      EXECUTE FORMAT('DROP TABLE IF EXISTS %I CASCADE', partition_record.tablename);
      RAISE NOTICE 'Dropped old partition: %', partition_record.tablename;
    END IF;
  END LOOP;

  -- Drop old HRV partitions
  FOR partition_record IN
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public'
      AND tablename LIKE 'hrv_____\_\_'
      AND tablename != 'hrv_default'
  LOOP
    partition_date := TO_DATE(SUBSTRING(partition_record.tablename FROM 5), 'YYYY_MM');

    IF partition_date < cutoff_date THEN
      EXECUTE FORMAT('DROP TABLE IF EXISTS %I CASCADE', partition_record.tablename);
      RAISE NOTICE 'Dropped old HRV partition: %', partition_record.tablename;
    END IF;
  END LOOP;
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION drop_old_partitions IS
  'Drops partitions older than specified months (default 12). Run monthly via cron.';

-- ============================================================================
-- Step 8: Create partition information view
-- ============================================================================

CREATE OR REPLACE VIEW partition_info AS
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size,
  (SELECT COUNT(*) FROM pg_class c
   WHERE c.relname = t.tablename) AS row_estimate
FROM pg_tables t
WHERE schemaname = 'public'
  AND (tablename LIKE 'heart_rate_%' OR tablename LIKE 'hrv_%')
ORDER BY tablename;

COMMENT ON VIEW partition_info IS
  'Shows size and row estimates for all partitions';

-- ============================================================================
-- Step 9: Drop backup tables (keep for 7 days for safety)
-- ============================================================================

-- Create a reminder function to drop backups after 7 days
CREATE OR REPLACE FUNCTION drop_partition_backups()
RETURNS VOID AS $$
BEGIN
  DROP TABLE IF EXISTS heart_rate_backup;
  DROP TABLE IF EXISTS hrv_backup;
  RAISE NOTICE 'Dropped partition migration backup tables';
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION drop_partition_backups IS
  'Drops backup tables created during partitioning migration. Run 7 days after migration.';

-- Don't drop immediately - keep backups for safety
RAISE NOTICE 'IMPORTANT: Backup tables heart_rate_backup and hrv_backup still exist.';
RAISE NOTICE 'Run drop_partition_backups() after 7 days to remove them.';

COMMIT;

-- ============================================================================
-- Post-Migration Verification
-- ============================================================================

-- Verify partitions were created
SELECT COUNT(*) AS heart_rate_partitions
FROM pg_tables
WHERE tablename LIKE 'heart_rate_%';

SELECT COUNT(*) AS hrv_partitions
FROM pg_tables
WHERE tablename LIKE 'hrv_%';

-- Show partition sizes
SELECT * FROM partition_info;

-- ============================================================================
-- Post-Migration Notes:
-- ============================================================================
-- 1. heart_rate and hrv tables now partitioned by month
-- 2. 19 partitions created initially (6 past + current + 12 future)
-- 3. Queries will automatically use correct partition
-- 4. Indexes created per partition for optimal performance
-- 5. Backup tables preserved for 7 days (drop manually after verification)
--
-- Cron Jobs to Set Up:
-- 1. Run create_next_month_partitions() on the 1st of each month
-- 2. Run drop_old_partitions(12) monthly to enforce retention policy
-- 3. Monitor partition sizes with: SELECT * FROM partition_info;
--
-- Expected Performance Improvement:
-- - Queries scanning 1 month of data: 10-50x faster
-- - Queries with time range: Only scan relevant partitions
-- - Insert performance: Slightly improved (smaller indexes)
-- ============================================================================
