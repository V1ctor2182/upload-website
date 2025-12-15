#!/bin/bash

# ============================================================================
# Quick Admin Setup Script
# Fast way to promote the test user to admin
# ============================================================================

set -e

EMAIL=${1:-"test@example.com"}
ROLE=${2:-"admin"}

echo "🔧 Promoting $EMAIL to $ROLE role..."

psql -d wearable_data -c "UPDATE users SET role = '$ROLE' WHERE email = '$EMAIL';"

if [ $? -eq 0 ]; then
    echo "✅ Success! User promoted to $ROLE"
    echo ""
    echo "User info:"
    psql -d wearable_data -c "SELECT id, email, role FROM users WHERE email = '$EMAIL';"
    echo ""
    echo "🌐 Login at: http://localhost:3000/auth/login"
    echo "🔐 Admin at: http://localhost:3000/admin"
else
    echo "❌ Failed to promote user. Make sure:"
    echo "  1. PostgreSQL is running"
    echo "  2. Database 'wearable_data' exists"
    echo "  3. User with email '$EMAIL' exists"
fi
