#!/bin/bash

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}Stopping all services...${NC}\n"

# Stop backend
if [ -f logs/backend.pid ]; then
    BACKEND_PID=$(cat logs/backend.pid)
    if ps -p $BACKEND_PID > /dev/null 2>&1; then
        echo -e "${YELLOW}Stopping backend (PID: $BACKEND_PID)...${NC}"
        kill $BACKEND_PID
        rm logs/backend.pid
        echo -e "${GREEN}Backend stopped${NC}"
    else
        echo -e "${YELLOW}Backend process not running${NC}"
        rm logs/backend.pid
    fi
else
    echo -e "${YELLOW}No backend PID file found, attempting to kill by port...${NC}"
    BACKEND_PORT_PIDS=$(lsof -ti:3001)
    if [ ! -z "$BACKEND_PORT_PIDS" ]; then
        echo "$BACKEND_PORT_PIDS" | xargs kill
        echo -e "${GREEN}Backend stopped${NC}"
    else
        echo -e "${YELLOW}No backend process found on port 3001${NC}"
    fi
fi

echo ""

# Stop frontend
if [ -f logs/frontend.pid ]; then
    FRONTEND_PID=$(cat logs/frontend.pid)
    if ps -p $FRONTEND_PID > /dev/null 2>&1; then
        echo -e "${YELLOW}Stopping frontend (PID: $FRONTEND_PID)...${NC}"
        kill $FRONTEND_PID
        rm logs/frontend.pid
        echo -e "${GREEN}Frontend stopped${NC}"
    else
        echo -e "${YELLOW}Frontend process not running${NC}"
        rm logs/frontend.pid
    fi
else
    echo -e "${YELLOW}No frontend PID file found, attempting to kill by port...${NC}"
    FRONTEND_PORT_PIDS=$(lsof -ti:3000)
    if [ ! -z "$FRONTEND_PORT_PIDS" ]; then
        echo "$FRONTEND_PORT_PIDS" | xargs kill
        echo -e "${GREEN}Frontend stopped${NC}"
    else
        echo -e "${YELLOW}No frontend process found on port 3000${NC}"
    fi
fi

echo ""

# Ask about PostgreSQL
echo -e "${YELLOW}Do you want to stop PostgreSQL? (y/N)${NC}"
read -t 5 -n 1 STOP_PG
echo ""

if [ "$STOP_PG" = "y" ] || [ "$STOP_PG" = "Y" ]; then
    echo -e "${YELLOW}Stopping PostgreSQL...${NC}"
    brew services stop postgresql@17 2>/dev/null || brew services stop postgresql@16 2>/dev/null || brew services stop postgresql 2>/dev/null
    echo -e "${GREEN}PostgreSQL stopped${NC}"
else
    echo -e "${BLUE}Keeping PostgreSQL running${NC}"
fi

echo ""
echo -e "${GREEN}All services stopped successfully!${NC}"
