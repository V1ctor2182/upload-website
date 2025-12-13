#!/bin/bash

# Test upload endpoint
API_URL="http://localhost:3001"

# Login
echo "Logging in..."
LOGIN_RESPONSE=$(curl -s -X POST "$API_URL/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }')

TOKEN=$(echo $LOGIN_RESPONSE | grep -o '"token":"[^"]*"' | cut -d'"' -f4)

if [ -z "$TOKEN" ]; then
  echo "No existing account. Register first..."
  REGISTER_RESPONSE=$(curl -s -X POST "$API_URL/api/v1/auth/register" \
    -H "Content-Type: application/json" \
    -d '{
      "email": "test@example.com",
      "password": "password123",
      "name": "Test User"
    }')
  TOKEN=$(echo $REGISTER_RESPONSE | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
fi

echo "Token: ${TOKEN:0:20}..."

# Create test file
echo "test data" > /tmp/test.txt

# Upload
echo ""
echo "Testing upload..."
curl -v -X POST "$API_URL/api/v1/upload" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@/tmp/test.txt" \
  -F "device_type=apple" \
  2>&1 | tail -30

rm -f /tmp/test.txt
