# Admin User Management Scripts

Three convenient ways to add admin users to your platform.

---

## Option 1: Interactive Script (Recommended)

**Best for**: First-time setup, multiple users, or when you want guided prompts

```bash
cd backend
npm run admin:add
```

Or directly:
```bash
cd backend
./scripts/add-admin.sh
```

**Features:**
- ✅ Interactive prompts for email and role
- ✅ Checks if user exists before promotion
- ✅ Shows current user info
- ✅ Confirmation before changes
- ✅ Creates audit log entry
- ✅ Beautiful colored output
- ✅ Choose between admin, viewer, or remove access

**Example:**
```
╔════════════════════════════════════════════════════════════╗
║         Admin User Promotion Script                       ║
║         SEA Lab - Health Data Upload Platform             ║
╚════════════════════════════════════════════════════════════╝

Enter user email: test@example.com
✓ User found

Select role:
  1) admin   (full access - read and write)
  2) viewer  (read-only access)
  3) none    (remove admin access)

Enter choice (1-3): 1
✓ Success! User promoted to admin
```

---

## Option 2: Quick Script (Fast)

**Best for**: Quick testing with test@example.com user

```bash
cd backend
npm run admin:quick
```

Or with custom email:
```bash
cd backend
npm run admin:quick user@example.com
```

Or with custom role:
```bash
cd backend
npm run admin:quick user@example.com viewer
```

**Features:**
- ✅ One command, instant promotion
- ✅ Defaults to test@example.com as admin
- ✅ No prompts, just works
- ✅ Perfect for development

---

## Option 3: TypeScript Script (Original)

**Best for**: Integration with other Node.js scripts

```bash
cd backend
npm run admin:promote -- --email=user@example.com --role=admin
```

**Features:**
- ✅ Command-line arguments
- ✅ TypeScript implementation
- ✅ Full validation and error handling
- ✅ Prevents removing last admin

**Arguments:**
- `--email=EMAIL` - User email (required)
- `--role=ROLE` - Either 'admin' or 'viewer' (required)

---

## Role Differences

### Admin Role
- **Full access** to all admin pages
- Can **trigger syncs** manually
- Can **disable/enable** data sources
- Can **acknowledge errors**
- Can view and modify all data

### Viewer Role
- **Read-only** access to all admin pages
- Can **view** all data and statistics
- **Cannot** trigger syncs
- **Cannot** modify data sources
- **Cannot** acknowledge errors
- Perfect for monitoring and reporting

---

## Troubleshooting

### "User not found"
Make sure the user has registered first:
```bash
psql -d wearable_data -c "SELECT email FROM users;"
```

### "Permission denied"
Make scripts executable:
```bash
chmod +x backend/scripts/*.sh
```

### "Database connection failed"
Check PostgreSQL is running:
```bash
brew services list | grep postgresql
# or
pg_isready
```

---

## Quick Reference

```bash
# Method 1: Interactive (recommended for first time)
npm run admin:add

# Method 2: Quick (default test user)
npm run admin:quick

# Method 2b: Quick (custom user)
npm run admin:quick alice@example.com

# Method 3: TypeScript (with args)
npm run admin:promote -- --email=bob@example.com --role=viewer
```

---

## After Promotion

1. **Login** at http://localhost:3000/auth/login
2. **Access admin** at http://localhost:3000/admin
3. Admin layout will verify your role automatically
4. Non-admin users get 403 Forbidden

---

## Security Notes

- ⚠️ Admin users have **full access** to all data
- ⚠️ Viewer users can see **all user data** (read-only)
- ⚠️ Regular users (no role) cannot access /admin at all
- ✅ All admin actions are **logged** in admin_audit_logs table
- ✅ Backend enforces RBAC on every endpoint
- ✅ Frontend checks are for UX only, backend is source of truth

---

## Verify Admin Access

Check current admin users:
```bash
psql -d wearable_data -c "SELECT email, role, created_at FROM users WHERE role IS NOT NULL;"
```

View recent admin activity:
```bash
psql -d wearable_data -c "SELECT admin_email, action, created_at FROM admin_audit_logs ORDER BY created_at DESC LIMIT 10;"
```
