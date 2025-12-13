#!/bin/bash

# OAuth Testing Script for Wearable Data API
# Tests all configured OAuth providers

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
API_URL="http://localhost:3001"
JWT_TOKEN="$1"

if [ -z "$JWT_TOKEN" ]; then
  echo -e "${RED}❌ Error: JWT token required${NC}"
  echo ""
  echo "Usage: ./scripts/test-oauth.sh <jwt-token>"
  echo ""
  echo "Generate a token with:"
  echo "  node scripts/generate-jwt.js <user-id>"
  echo ""
  exit 1
fi

echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BLUE}           OAuth Provider Testing${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# Test 1: Health Check
echo -e "${YELLOW}[1/5] Testing health endpoint...${NC}"
HEALTH_RESPONSE=$(curl -s "$API_URL/health")
HEALTH_STATUS=$(echo "$HEALTH_RESPONSE" | grep -o '"status":"[^"]*"' | cut -d'"' -f4)

if [ "$HEALTH_STATUS" = "ok" ]; then
  echo -e "${GREEN}✅ Health check passed${NC}"
else
  echo -e "${RED}❌ Health check failed${NC}"
  echo "Response: $HEALTH_RESPONSE"
  exit 1
fi
echo ""

# Test 2: Authentication
echo -e "${YELLOW}[2/5] Testing authentication...${NC}"
AUTH_RESPONSE=$(curl -s -H "Authorization: Bearer $JWT_TOKEN" "$API_URL/api/v1/devices")
AUTH_SUCCESS=$(echo "$AUTH_RESPONSE" | grep -o '"success":[^,]*' | cut -d':' -f2)

if [ "$AUTH_SUCCESS" = "true" ]; then
  echo -e "${GREEN}✅ Authentication successful${NC}"
else
  echo -e "${RED}❌ Authentication failed${NC}"
  echo "Response: $AUTH_RESPONSE"
  exit 1
fi
echo ""

# Test 3: Fitbit OAuth
echo -e "${YELLOW}[3/5] Testing Fitbit OAuth...${NC}"
FITBIT_RESPONSE=$(curl -s -H "Authorization: Bearer $JWT_TOKEN" "$API_URL/api/v1/oauth/fitbit/authorize")
FITBIT_URL=$(echo "$FITBIT_RESPONSE" | grep -o 'https://[^[:space:]]*' | head -1)

if [ -n "$FITBIT_URL" ]; then
  echo -e "${GREEN}✅ Fitbit authorization endpoint working${NC}"
  echo -e "${BLUE}Authorization URL:${NC}"
  echo "$FITBIT_URL"
else
  echo -e "${RED}❌ Fitbit authorization failed${NC}"
  echo "Response: $FITBIT_RESPONSE"
fi
echo ""

# Test 4: Oura OAuth
echo -e "${YELLOW}[4/5] Testing Oura OAuth...${NC}"
OURA_RESPONSE=$(curl -s -H "Authorization: Bearer $JWT_TOKEN" "$API_URL/api/v1/oauth/oura/authorize")
OURA_URL=$(echo "$OURA_RESPONSE" | grep -o 'https://[^[:space:]]*' | head -1)

if [ -n "$OURA_URL" ]; then
  echo -e "${GREEN}✅ Oura authorization endpoint working${NC}"
  echo -e "${BLUE}Authorization URL:${NC}"
  echo "$OURA_URL"
else
  echo -e "${RED}❌ Oura authorization failed${NC}"
  echo "Response: $OURA_RESPONSE"
fi
echo ""

# Test 5: Google Fit OAuth
echo -e "${YELLOW}[5/5] Testing Google Fit OAuth...${NC}"
GOOGLEFIT_RESPONSE=$(curl -s -H "Authorization: Bearer $JWT_TOKEN" "$API_URL/api/v1/oauth/googlefit/authorize")
GOOGLEFIT_URL=$(echo "$GOOGLEFIT_RESPONSE" | grep -o 'https://[^[:space:]]*' | head -1)

if [ -n "$GOOGLEFIT_URL" ]; then
  echo -e "${GREEN}✅ Google Fit authorization endpoint working${NC}"
  echo -e "${BLUE}Authorization URL:${NC}"
  echo "$GOOGLEFIT_URL"
else
  echo -e "${RED}❌ Google Fit authorization failed${NC}"
  echo "Response: $GOOGLEFIT_RESPONSE"
fi
echo ""

# Summary
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${GREEN}✅ OAuth Testing Complete${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""
echo -e "${YELLOW}📋 Configured Providers:${NC}"
echo "  • Fitbit   ✅"
echo "  • Oura     ✅"
echo "  • Google Fit ✅"
echo "  • WHOOP    ⏸️  (credentials not configured)"
echo ""
echo -e "${YELLOW}🔗 Next Steps:${NC}"
echo ""
echo "To complete the OAuth flow for each provider:"
echo ""
echo "1. Copy one of the authorization URLs above"
echo "2. Open it in your browser"
echo "3. Log in to the provider (Fitbit/Oura/Google)"
echo "4. Grant permissions"
echo "5. You'll be redirected to the callback URL"
echo "6. The backend will automatically:"
echo "   - Exchange the code for access token"
echo "   - Store encrypted tokens in database"
echo "   - Fetch last 30 days of historical data"
echo ""
echo -e "${YELLOW}📊 Check Connected Devices:${NC}"
echo "  curl -H \"Authorization: Bearer $JWT_TOKEN\" \\"
echo "    $API_URL/api/v1/devices"
echo ""
echo -e "${YELLOW}🔓 Disconnect a Device:${NC}"
echo "  curl -X DELETE -H \"Authorization: Bearer $JWT_TOKEN\" \\"
echo "    $API_URL/api/v1/oauth/{provider}/disconnect"
echo ""
echo "  Replace {provider} with: fitbit, oura, googlefit, or whoop"
echo ""
