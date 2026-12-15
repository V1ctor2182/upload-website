-- Migration 012: Enhanced Workouts
-- Add JSONB columns for sport-specific metrics and GPS routes
BEGIN;

-- Add JSONB details column for sport-specific metrics
-- Examples:
--   Running: {"avg_cadence": 175, "avg_pace_min_per_km": 5.2, "splits": [...]}
--   Cycling: {"avg_power_watts": 220, "normalized_power": 235, "avg_cadence": 85}
--   Swimming: {"avg_swolf": 42, "total_strokes": 1200, "pool_length_meters": 25}
ALTER TABLE workouts
    ADD COLUMN IF NOT EXISTS details JSONB;

-- Add JSONB route column for GPS polylines
-- Format: [{"lat": 40.807, "lng": -73.963, "alt": 25.3, "timestamp": "..."}]
ALTER TABLE workouts
    ADD COLUMN IF NOT EXISTS route JSONB;

-- GIN index for querying JSONB details (only when non-null)
CREATE INDEX IF NOT EXISTS idx_workouts_details
    ON workouts USING GIN (details)
    WHERE details IS NOT NULL;

COMMIT;
