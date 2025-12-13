#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}Starting all services...${NC}\n"

# Create logs directory if it doesn't exist
mkdir -p logs

# Check if PostgreSQL is running
echo -e "${YELLOW}Checking PostgreSQL...${NC}"
if pg_isready -q 2>/dev/null; then
    echo -e "${GREEN}PostgreSQL is already running${NC}"
else
    echo -e "${YELLOW}Starting PostgreSQL...${NC}"
    brew services start postgresql@17 2>/dev/null || brew services start postgresql@16 2>/dev/null || brew services start postgresql 2>/dev/null

    # Wait for PostgreSQL to be ready
    for i in {1..10}; do
        if pg_isready -q 2>/dev/null; then
            echo -e "${GREEN}PostgreSQL started successfully${NC}"
            break
        fi
        sleep 1
    done
fi

echo ""

# Start backend
echo -e "${YELLOW}Starting backend server on port 3001...${NC}"
cd backend
if [ ! -f .env ]; then
    echo -e "${RED}Warning: backend/.env file not found. Using .env.example as reference.${NC}"
    echo -e "${YELLOW}Please create backend/.env before running.${NC}"
fi

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Installing backend dependencies...${NC}"
    npm install
fi

# Start backend in background
npm run dev > ../logs/backend.log 2>&1 &
BACKEND_PID=$!
echo $BACKEND_PID > ../logs/backend.pid
sleep 2
echo -e "${GREEN}Backend started (PID: $BACKEND_PID)${NC}"
echo -e "${BLUE}Backend logs: logs/backend.log${NC}"

cd ..
echo ""

# Start frontend
echo -e "${YELLOW}Starting frontend server on port 3000...${NC}"
cd frontend

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo -e "${YELLOW}Installing frontend dependencies...${NC}"
    npm install
fi

# Start frontend in background
npm run dev > ../logs/frontend.log 2>&1 &
FRONTEND_PID=$!
echo $FRONTEND_PID > ../logs/frontend.pid
sleep 2
echo -e "${GREEN}Frontend started (PID: $FRONTEND_PID)${NC}"
echo -e "${BLUE}Frontend logs: logs/frontend.log${NC}"

cd ..
echo ""

echo -e "${GREEN}All services started successfully!${NC}\n"
echo -e "${BLUE}Services:${NC}"
echo -e "  Frontend: ${GREEN}http://localhost:3000${NC}"
echo -e "  Backend:  ${GREEN}http://localhost:3001${NC}"
echo -e "  Database: ${GREEN}postgresql://localhost:5432${NC}"
echo ""
echo -e "${YELLOW}To stop all services, run: ./stop_all.sh${NC}"
echo -e "${YELLOW}To view logs:${NC}"
echo -e "  Backend:  tail -f logs/backend.log"
echo -e "  Frontend: tail -f logs/frontend.log"
