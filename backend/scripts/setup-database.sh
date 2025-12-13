#!/bin/bash

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${GREEN}=== Wearable Data Platform - Database Setup ===${NC}\n"

# Check if psql is available
if ! command -v psql &> /dev/null; then
    echo -e "${RED}❌ PostgreSQL not found${NC}"
    echo ""
    echo "Please install PostgreSQL first:"
    echo ""
    echo "Option 1: Homebrew (recommended)"
    echo "  brew install postgresql@14"
    echo "  brew services start postgresql@14"
    echo ""
    echo "Option 2: Postgres.app"
    echo "  Download from https://postgresapp.com/"
    echo ""
    exit 1
fi

echo -e "${GREEN}✅ PostgreSQL found${NC}"
psql --version

# Check if database exists
DB_NAME="wearable_data"
if psql -lqt | cut -d \| -f 1 | grep -qw "$DB_NAME"; then
    echo -e "${YELLOW}⚠️  Database '$DB_NAME' already exists${NC}"
    read -p "Do you want to drop and recreate it? (y/N): " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        echo -e "${YELLOW}Dropping database...${NC}"
        dropdb "$DB_NAME"
    else
        echo -e "${YELLOW}Skipping database creation${NC}"
    fi
fi

# Create database
if ! psql -lqt | cut -d \| -f 1 | grep -qw "$DB_NAME"; then
    echo -e "${GREEN}Creating database '$DB_NAME'...${NC}"
    createdb "$DB_NAME"

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}✅ Database created successfully${NC}"
    else
        echo -e "${RED}❌ Failed to create database${NC}"
        exit 1
    fi
fi

# Run migration
echo -e "\n${GREEN}Running database migration...${NC}"
MIGRATION_FILE="../migrations/001_init_schema.sql"

if [ ! -f "$MIGRATION_FILE" ]; then
    echo -e "${RED}❌ Migration file not found: $MIGRATION_FILE${NC}"
    exit 1
fi

psql -U $(whoami) -d "$DB_NAME" -f "$MIGRATION_FILE"

if [ $? -eq 0 ]; then
    echo -e "\n${GREEN}✅ Migration completed successfully${NC}"
else
    echo -e "\n${RED}❌ Migration failed${NC}"
    exit 1
fi

# Verify tables
echo -e "\n${GREEN}Verifying tables...${NC}"
psql -d "$DB_NAME" -c "\dt" | grep -E "users|data_sources|raw_uploads|heart_rate|hrv|sleep_sessions|steps|workouts"

if [ $? -eq 0 ]; then
    echo -e "\n${GREEN}✅ All tables created successfully!${NC}\n"
else
    echo -e "\n${RED}❌ Some tables may be missing${NC}\n"
    exit 1
fi

echo -e "${GREEN}=== Database setup complete! ===${NC}\n"
echo "Next steps:"
echo "1. Create a test user:"
echo "   psql -d wearable_data"
echo "   INSERT INTO users (email, password_hash, name, email_verified) VALUES ('test@example.com', '\$2a\$10\$dummyhash', 'Test User', true) RETURNING id;"
echo ""
echo "2. Generate JWT token:"
echo "   node scripts/generate-jwt.js <user-id-from-above>"
echo ""
echo "3. Start the backend server:"
echo "   npm run dev"
echo ""
