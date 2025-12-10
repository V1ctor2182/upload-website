# Database Setup Guide
## Wearable Data Collection Platform

**Version:** 1.0
**Last Updated:** December 10, 2025

---

## Overview

This guide covers PostgreSQL installation and database initialization for local development.

---

## Prerequisites

- macOS, Linux, or Windows
- Terminal/Command Prompt access
- Administrator privileges

---

## PostgreSQL Installation

### Option 1: macOS (Homebrew)

```bash
# Install PostgreSQL
brew install postgresql@14

# Start PostgreSQL service
brew services start postgresql@14

# Verify installation
psql --version
```

### Option 2: macOS (Postgres.app)

1. Download from https://postgresapp.com/
2. Move to Applications folder
3. Open Postgres.app
4. Initialize database cluster
5. Add to PATH:
   ```bash
   echo 'export PATH="/Applications/Postgres.app/Contents/Versions/latest/bin:$PATH"' >> ~/.zshrc
   source ~/.zshrc
   ```

### Option 3: Linux (Ubuntu/Debian)

```bash
# Update package index
sudo apt update

# Install PostgreSQL
sudo apt install postgresql postgresql-contrib

# Start service
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Verify
psql --version
```

### Option 4: Windows

1. Download installer from https://www.postgresql.org/download/windows/
2. Run installer (include pgAdmin and command line tools)
3. Set password for `postgres` user
4. Add PostgreSQL bin to PATH

### Option 5: Docker (Cross-platform)

```bash
# Pull PostgreSQL image
docker pull postgres:14

# Run container
docker run --name wearable-db \
  -e POSTGRES_PASSWORD=your_password \
  -e POSTGRES_DB=wearable_data \
  -p 5432:5432 \
  -d postgres:14

# Verify
docker ps
```

---

## Database Creation

### Step 1: Access PostgreSQL

```bash
# macOS/Linux (default postgres user)
psql postgres

# Or with specific user
psql -U postgres
```

### Step 2: Create Database

```sql
-- Create database
CREATE DATABASE wearable_data;

-- Create dedicated user (optional but recommended)
CREATE USER wearable_admin WITH PASSWORD 'secure_password_here';

-- Grant privileges
GRANT ALL PRIVILEGES ON DATABASE wearable_data TO wearable_admin;

-- Exit psql
\q
```

### Step 3: Verify Database

```bash
# List databases
psql -U postgres -l

# Connect to database
psql -U postgres -d wearable_data

# Inside psql, list tables (should be empty)
\dt
```

---

## Run Migration

### From Project Root

```bash
# Navigate to backend directory
cd backend

# Run migration script
psql -U postgres -d wearable_data -f migrations/001_init_schema.sql
```

### Expected Output

```
CREATE EXTENSION
CREATE EXTENSION
CREATE TABLE
CREATE INDEX
CREATE TABLE
CREATE INDEX
CREATE INDEX
...
CREATE FUNCTION
CREATE TRIGGER
CREATE TRIGGER
```

### Verify Tables Created

```bash
psql -U postgres -d wearable_data

# Inside psql
\dt

# Should show:
# users
# data_sources
# heart_rate
# hrv
# sleep_sessions
# steps
# workouts
# raw_uploads

# Describe a table
\d users

# Exit
\q
```

---

## Configure Backend

### Update .env File

```bash
# Navigate to backend
cd backend

# Copy example env file
cp .env.example .env

# Edit .env
nano .env  # or use your preferred editor
```

### Set Database Credentials

```env
# Database Configuration
DATABASE_URL=postgresql://postgres:your_password@localhost:5432/wearable_data
DB_HOST=localhost
DB_PORT=5432
DB_NAME=wearable_data
DB_USER=postgres
DB_PASSWORD=your_password
```

**If using dedicated user:**
```env
DB_USER=wearable_admin
DB_PASSWORD=secure_password_here
```

**If using Docker:**
```env
DB_HOST=localhost  # or docker.host.internal on macOS
DB_PORT=5432
```

---

## Test Database Connection

### Create Test Script

Create `backend/src/utils/db.ts`:

```typescript
import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const pool = new Pool({
  host: process.env.DB_HOST,
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});

export const testConnection = async () => {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    console.log('✅ Database connected successfully');
    console.log('Server time:', result.rows[0].now);
    client.release();
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    return false;
  }
};

export default pool;
```

### Run Test

```bash
cd backend

# Using ts-node
npx ts-node -e "import('./src/utils/db').then(m => m.testConnection())"
```

**Expected Output:**
```
✅ Database connected successfully
Server time: 2025-12-10T15:30:00.000Z
```

---

## Useful PostgreSQL Commands

### Database Management

```sql
-- List all databases
\l

-- Connect to database
\c wearable_data

-- List tables
\dt

-- Describe table structure
\d users

-- Show table with indexes
\d+ users

-- List all users/roles
\du
```

### Data Queries

```sql
-- Count users
SELECT COUNT(*) FROM users;

-- View recent uploads
SELECT * FROM raw_uploads ORDER BY created_at DESC LIMIT 10;

-- Check data sources
SELECT user_id, type, connection_status FROM data_sources;
```

### Maintenance

```sql
-- Vacuum database
VACUUM ANALYZE;

-- Reindex table
REINDEX TABLE heart_rate;

-- Check database size
SELECT pg_size_pretty(pg_database_size('wearable_data'));

-- Check table sizes
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

---

## Troubleshooting

### Issue: "psql: error: connection to server on socket"

**Solution:**
```bash
# Check if PostgreSQL is running
brew services list  # macOS
sudo systemctl status postgresql  # Linux

# Start if not running
brew services start postgresql@14  # macOS
sudo systemctl start postgresql  # Linux
```

### Issue: "FATAL: role 'postgres' does not exist"

**Solution:**
```bash
# Create postgres user
createuser -s postgres

# Or use your system username
psql -d postgres
```

### Issue: "FATAL: database 'wearable_data' does not exist"

**Solution:**
```bash
# Create database
createdb wearable_data

# Or via psql
psql -U postgres -c "CREATE DATABASE wearable_data;"
```

### Issue: "password authentication failed"

**Solution:**

1. Check `pg_hba.conf` location:
   ```bash
   psql -U postgres -c "SHOW hba_file;"
   ```

2. Edit file:
   ```bash
   sudo nano /path/to/pg_hba.conf
   ```

3. Change authentication method to `trust` for local development:
   ```
   # IPv4 local connections:
   host    all             all             127.0.0.1/32            trust
   ```

4. Reload PostgreSQL:
   ```bash
   brew services restart postgresql@14  # macOS
   sudo systemctl restart postgresql  # Linux
   ```

### Issue: Port 5432 already in use

**Solution:**

```bash
# Check what's using port 5432
lsof -i :5432

# Kill process or change PostgreSQL port
# Edit postgresql.conf and change 'port' value
```

---

## Backup & Restore

### Backup Database

```bash
# Full database backup
pg_dump -U postgres wearable_data > backup_$(date +%Y%m%d).sql

# Schema only
pg_dump -U postgres --schema-only wearable_data > schema.sql

# Data only
pg_dump -U postgres --data-only wearable_data > data.sql
```

### Restore Database

```bash
# Drop existing database (WARNING: deletes all data)
dropdb wearable_data

# Create fresh database
createdb wearable_data

# Restore from backup
psql -U postgres wearable_data < backup_20251210.sql
```

---

## GUI Tools (Optional)

### pgAdmin 4
- Download: https://www.pgadmin.org/download/
- Full-featured PostgreSQL GUI

### Postico (macOS)
- Download: https://eggerapps.at/postico/
- Clean, native macOS interface

### DBeaver
- Download: https://dbeaver.io/
- Cross-platform, universal database tool

### TablePlus
- Download: https://tableplus.com/
- Modern, fast database client

---

## Next Steps

After database setup:

1. ✅ PostgreSQL installed and running
2. ✅ Database `wearable_data` created
3. ✅ Schema migrated (8 tables created)
4. ✅ Backend `.env` configured
5. ✅ Database connection tested

**Ready for Milestone 2:** Website User Flow Development

---

## Document History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2025-12-10 | Initial database setup guide |
