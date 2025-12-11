-- Initial Database Schema
-- Wearable Data Collection Platform
-- Created: 2025-12-10

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Table: users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255),
    email_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);

-- Table: data_sources
CREATE TABLE data_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(50) NOT NULL CHECK (type IN ('fitbit', 'oura', 'whoop', 'googlefit', 'apple', 'healthconnect', 'garmin', 'samsung', 'xiaomi', 'polar', 'suunto')),
    connection_method VARCHAR(20) NOT NULL CHECK (connection_method IN ('oauth', 'upload')),
    connection_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (connection_status IN ('connected', 'disconnected', 'pending', 'error')),
    last_sync_at TIMESTAMP,
    oauth_access_token TEXT,
    oauth_refresh_token TEXT,
    oauth_token_expires_at TIMESTAMP,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_data_sources_user ON data_sources(user_id, type);
CREATE INDEX idx_data_sources_status ON data_sources(connection_status);

-- Table: heart_rate
CREATE TABLE heart_rate (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    timestamp TIMESTAMP NOT NULL,
    value INTEGER NOT NULL CHECK (value > 0 AND value < 300),
    resting_hr BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_heart_rate_user_time ON heart_rate(user_id, timestamp DESC);
CREATE INDEX idx_heart_rate_source ON heart_rate(source_id, timestamp DESC);

-- Table: hrv
CREATE TABLE hrv (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    timestamp TIMESTAMP NOT NULL,
    rmssd DECIMAL(10,2),
    sdnn DECIMAL(10,2),
    hrv_metric_type VARCHAR(50),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_hrv_user_time ON hrv(user_id, timestamp DESC);

-- Table: sleep_sessions
CREATE TABLE sleep_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 0),
    deep_minutes INTEGER CHECK (deep_minutes >= 0),
    light_minutes INTEGER CHECK (light_minutes >= 0),
    rem_minutes INTEGER CHECK (rem_minutes >= 0),
    awake_minutes INTEGER CHECK (awake_minutes >= 0),
    efficiency_percent DECIMAL(5,2) CHECK (efficiency_percent >= 0 AND efficiency_percent <= 100),
    sleep_score INTEGER CHECK (sleep_score >= 0 AND sleep_score <= 100),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_sleep_user_time ON sleep_sessions(user_id, start_time DESC);

-- Table: steps
CREATE TABLE steps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    hour INTEGER CHECK (hour >= 0 AND hour <= 23),
    count INTEGER NOT NULL CHECK (count >= 0),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_steps_user_date ON steps(user_id, date DESC, hour);

-- Table: workouts
CREATE TABLE workouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID NOT NULL REFERENCES data_sources(id) ON DELETE CASCADE,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    duration_minutes INTEGER NOT NULL CHECK (duration_minutes >= 0),
    type VARCHAR(100) NOT NULL,
    calories_burned INTEGER CHECK (calories_burned >= 0),
    distance_meters DECIMAL(10,2) CHECK (distance_meters >= 0),
    avg_heart_rate INTEGER CHECK (avg_heart_rate > 0 AND avg_heart_rate < 300),
    max_heart_rate INTEGER CHECK (max_heart_rate > 0 AND max_heart_rate < 300),
    elevation_gain DECIMAL(10,2),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_workouts_user_time ON workouts(user_id, start_time DESC);
CREATE INDEX idx_workouts_type ON workouts(user_id, type, start_time DESC);

-- Table: raw_uploads
CREATE TABLE raw_uploads (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source_id UUID REFERENCES data_sources(id) ON DELETE SET NULL,
    filename VARCHAR(255) NOT NULL,
    file_path TEXT NOT NULL,
    file_size BIGINT NOT NULL CHECK (file_size > 0),
    file_type VARCHAR(50) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    records_processed INTEGER DEFAULT 0,
    error_message TEXT,
    processing_started_at TIMESTAMP,
    processing_completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_raw_uploads_user ON raw_uploads(user_id, created_at DESC);
CREATE INDEX idx_raw_uploads_status ON raw_uploads(status, created_at DESC);

-- Update trigger for updated_at columns
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_data_sources_updated_at BEFORE UPDATE ON data_sources
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
