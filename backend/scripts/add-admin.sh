#!/bin/bash

# ============================================================================
# Admin User Promotion Script
# Easily promote users to admin or viewer roles
# ============================================================================

set -e  # Exit on error

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║         Admin User Promotion Script                       ║${NC}"
echo -e "${BLUE}║         SEA Lab - Health Data Upload Platform             ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Function to check if user exists
check_user_exists() {
    local email=$1
    local result=$(psql -d wearable_data -t -c "SELECT COUNT(*) FROM users WHERE email = '$email';" 2>/dev/null)

    if [ -z "$result" ] || [ "$result" -eq 0 ]; then
        return 1
    else
        return 0
    fi
}

# Function to get current user info
get_user_info() {
    local email=$1
    psql -d wearable_data -c "SELECT id, email, name, role, created_at FROM users WHERE email = '$email';" 2>/dev/null
}

# Function to promote user
promote_user() {
    local email=$1
    local role=$2

    psql -d wearable_data -c "UPDATE users SET role = '$role' WHERE email = '$email';" 2>/dev/null

    if [ $? -eq 0 ]; then
        return 0
    else
        return 1
    fi
}

# Main script
echo -e "${YELLOW}This script will promote a user to admin or viewer role.${NC}"
echo ""

# Check if running from correct directory
if [ ! -f "package.json" ]; then
    echo -e "${RED}Error: Please run this script from the backend directory.${NC}"
    exit 1
fi

# Get user email
read -p "Enter user email: " email

if [ -z "$email" ]; then
    echo -e "${RED}Error: Email cannot be empty.${NC}"
    exit 1
fi

# Check if user exists
echo -e "${BLUE}Checking if user exists...${NC}"
if ! check_user_exists "$email"; then
    echo -e "${RED}Error: User with email '$email' not found in database.${NC}"
    echo ""
    echo -e "${YELLOW}Available users:${NC}"
    psql -d wearable_data -c "SELECT email, name, role FROM users ORDER BY created_at DESC LIMIT 10;"
    exit 1
fi

# Show current user info
echo ""
echo -e "${GREEN}User found:${NC}"
get_user_info "$email"
echo ""

# Get role selection
echo "Select role:"
echo "  1) admin   (full access - read and write)"
echo "  2) viewer  (read-only access)"
echo "  3) none    (remove admin access)"
echo ""
read -p "Enter choice (1-3): " choice

case $choice in
    1)
        role="admin"
        ;;
    2)
        role="viewer"
        ;;
    3)
        role="NULL"
        ;;
    *)
        echo -e "${RED}Invalid choice. Exiting.${NC}"
        exit 1
        ;;
esac

# Confirm action
echo ""
if [ "$role" = "NULL" ]; then
    echo -e "${YELLOW}WARNING: This will REMOVE admin access from '$email'${NC}"
else
    echo -e "${YELLOW}This will promote '$email' to '$role' role.${NC}"
fi
read -p "Continue? (y/n): " confirm

if [ "$confirm" != "y" ] && [ "$confirm" != "Y" ]; then
    echo -e "${BLUE}Operation cancelled.${NC}"
    exit 0
fi

# Perform promotion
echo ""
echo -e "${BLUE}Updating user role...${NC}"

if [ "$role" = "NULL" ]; then
    psql -d wearable_data -c "UPDATE users SET role = NULL WHERE email = '$email';" 2>/dev/null
else
    if promote_user "$email" "$role"; then
        echo -e "${GREEN}✓ Success!${NC}"
    else
        echo -e "${RED}✗ Failed to update user role.${NC}"
        exit 1
    fi
fi

# Create audit log entry
echo -e "${BLUE}Creating audit log entry...${NC}"
psql -d wearable_data -c "
INSERT INTO admin_audit_logs
(admin_user_id, admin_email, admin_role, action, target_type, target_id, payload)
SELECT
    id,
    email,
    'admin',
    'promote_user',
    'user',
    id,
    jsonb_build_object('new_role', '$role', 'method', 'cli_script')
FROM users
WHERE email = '$email';
" 2>/dev/null

# Show updated user info
echo ""
echo -e "${GREEN}✓ User updated successfully!${NC}"
echo ""
get_user_info "$email"

# Provide next steps
echo ""
echo -e "${GREEN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║                  Next Steps                                ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "1. User can now login at: ${BLUE}http://localhost:3000/auth/login${NC}"
echo -e "2. Admin dashboard at: ${BLUE}http://localhost:3000/admin${NC}"
echo ""

if [ "$role" = "admin" ]; then
    echo -e "${YELLOW}Note: Admin users have FULL access:${NC}"
    echo "  • View all data"
    echo "  • Trigger syncs"
    echo "  • Disable data sources"
    echo "  • Acknowledge errors"
elif [ "$role" = "viewer" ]; then
    echo -e "${YELLOW}Note: Viewer users have READ-ONLY access:${NC}"
    echo "  • View all pages and data"
    echo "  • Cannot trigger actions"
    echo "  • Cannot modify state"
fi

echo ""
echo -e "${GREEN}Done!${NC}"
