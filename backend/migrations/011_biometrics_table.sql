-- Migration 011: Biometrics Table
-- Flexible single table for SpO2, temperature, weight, body fat, BMI,
-- blood pressure, blood glucose, respiratory rate, VO2 max
BEGIN;

-- 1. Main biometrics table
CREATE TABLE IF NOT EXISTS biometrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    timestamp TIMESTAMPTZ NOT NULL,
    metric_type VARCHAR(50) NOT NULL CHECK (metric_type IN (
        'spo2',
        'temperature',
        'weight',
        'body_fat_percent',
        'bmi',
        'blood_pressure_systolic',
        'blood_pressure_diastolic',
        'blood_glucose',
        'respiratory_rate',
        'vo2_max'
    )),
    value DECIMAL(10,2) NOT NULL,
    unit VARCHAR(20) NOT NULL,
    original_timezone VARCHAR(20),
    device_name VARCHAR(100),
    created_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, source_id, timestamp, metric_type)
);

CREATE INDEX IF NOT EXISTS idx_biometrics_user_time
    ON biometrics(user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_biometrics_user_type
    ON biometrics(user_id, metric_type, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_biometrics_source
    ON biometrics(source_id, timestamp DESC);

-- 2. Daily biometrics summary (aggregation)
CREATE TABLE IF NOT EXISTS biometrics_daily_summary (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    metric_type VARCHAR(50) NOT NULL,
    count INTEGER NOT NULL CHECK (count > 0),
    avg_value DECIMAL(10,2),
    min_value DECIMAL(10,2),
    max_value DECIMAL(10,2),
    latest_value DECIMAL(10,2),
    unit VARCHAR(20) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),

    UNIQUE (user_id, date, metric_type)
);

CREATE INDEX IF NOT EXISTS idx_biometrics_summary_user_date
    ON biometrics_daily_summary(user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_biometrics_summary_user_type
    ON biometrics_daily_summary(user_id, metric_type, date DESC);

-- 3. Aggregation function
CREATE OR REPLACE FUNCTION aggregate_biometrics_daily(
    target_user_id UUID,
    target_date DATE
)
RETURNS VOID AS $$
BEGIN
    INSERT INTO biometrics_daily_summary (
        user_id, date, metric_type,
        count, avg_value, min_value, max_value, latest_value, unit
    )
    SELECT
        user_id,
        target_date,
        metric_type,
        COUNT(*)::INTEGER,
        ROUND(AVG(value), 2),
        MIN(value),
        MAX(value),
        (ARRAY_AGG(value ORDER BY timestamp DESC))[1],
        (ARRAY_AGG(unit ORDER BY timestamp DESC))[1]
    FROM biometrics
    WHERE user_id = target_user_id
      AND timestamp >= target_date::TIMESTAMPTZ
      AND timestamp < (target_date + 1)::TIMESTAMPTZ
    GROUP BY user_id, metric_type
    ON CONFLICT (user_id, date, metric_type)
    DO UPDATE SET
        count = EXCLUDED.count,
        avg_value = EXCLUDED.avg_value,
        min_value = EXCLUDED.min_value,
        max_value = EXCLUDED.max_value,
        latest_value = EXCLUDED.latest_value,
        unit = EXCLUDED.unit,
        updated_at = NOW();
END;
$$ LANGUAGE plpgsql;

-- 4. Add biometrics flag to user_daily_health_summary
ALTER TABLE user_daily_health_summary
    ADD COLUMN IF NOT EXISTS has_biometrics_data BOOLEAN DEFAULT FALSE;

COMMIT;
