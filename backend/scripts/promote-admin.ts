#!/usr/bin/env ts-node

/**
 * Admin Promotion CLI Script
 *
 * Usage:
 *   npm run admin:promote -- --email=admin@example.com --role=admin
 *   npm run admin:promote -- --email=viewer@example.com --role=viewer
 *
 * Or directly with ts-node:
 *   ts-node backend/scripts/promote-admin.ts --email=admin@example.com --role=admin
 *
 * Security:
 *   - Requires ADMIN_PROMOTION_PASSWORD environment variable or confirmation prompt
 *   - Logs the promotion to admin_audit_logs table
 *   - Prevents demotion of the last admin user
 */

import { Pool } from 'pg';
import * as readline from 'readline';
import dotenv from 'dotenv';

dotenv.config();

// Database connection
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'wearable_data',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
});

// Command line arguments
interface Args {
  email?: string;
  role?: 'admin' | 'viewer' | null;
  help?: boolean;
}

function parseArgs(): Args {
  const args: Args = {};

  process.argv.slice(2).forEach(arg => {
    if (arg === '--help' || arg === '-h') {
      args.help = true;
    } else if (arg.startsWith('--email=')) {
      args.email = arg.split('=')[1];
    } else if (arg.startsWith('--role=')) {
      const role = arg.split('=')[1];
      if (role === 'admin' || role === 'viewer' || role === 'none' || role === 'null') {
        args.role = role === 'none' || role === 'null' ? null : role as 'admin' | 'viewer';
      } else {
        console.error(`❌ Invalid role: ${role}. Must be 'admin', 'viewer', or 'none'.`);
        process.exit(1);
      }
    }
  });

  return args;
}

function showHelp(): void {
  console.log(`
Admin Promotion CLI

Usage:
  npm run admin:promote -- --email=<email> --role=<role>

Arguments:
  --email=<email>    User email address (required)
  --role=<role>      Role to assign: 'admin', 'viewer', or 'none' (required)
                     Use 'none' to remove admin access

Examples:
  # Promote user to admin
  npm run admin:promote -- --email=admin@example.com --role=admin

  # Grant viewer (read-only) access
  npm run admin:promote -- --email=viewer@example.com --role=viewer

  # Remove admin access
  npm run admin:promote -- --email=user@example.com --role=none

Security:
  - Set ADMIN_PROMOTION_PASSWORD environment variable to bypass confirmation
  - Or confirm interactively when prompted
  `);
}

async function promptConfirmation(message: string): Promise<boolean> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(`${message} (yes/no): `, (answer) => {
      rl.close();
      resolve(answer.toLowerCase() === 'yes' || answer.toLowerCase() === 'y');
    });
  });
}

async function checkLastAdmin(userId: string, currentRole: string): Promise<boolean> {
  // If removing admin role, check if this is the last admin
  if (currentRole === 'admin') {
    const result = await pool.query(
      `SELECT COUNT(*) as admin_count FROM users WHERE role = 'admin' AND id != $1`,
      [userId]
    );

    const adminCount = parseInt(result.rows[0].admin_count);
    return adminCount === 0; // Returns true if this is the last admin
  }

  return false;
}

async function promoteUser(email: string, newRole: 'admin' | 'viewer' | null): Promise<void> {
  try {
    // Step 1: Check if user exists
    const userResult = await pool.query(
      'SELECT id, email, role FROM users WHERE email = $1',
      [email]
    );

    if (userResult.rows.length === 0) {
      console.error(`❌ User not found: ${email}`);
      console.log('💡 Make sure the user has registered an account first.');
      process.exit(1);
    }

    const user = userResult.rows[0];
    const currentRole = user.role;

    // Step 2: Check if already has this role
    if (currentRole === newRole) {
      console.log(`✅ User ${email} already has role: ${newRole || 'none'}`);
      process.exit(0);
    }

    // Step 3: Prevent removing the last admin
    const isLastAdmin = await checkLastAdmin(user.id, currentRole);
    if (isLastAdmin && newRole !== 'admin') {
      console.error('❌ Cannot remove admin role from the last admin user!');
      console.error('💡 Promote another user to admin first.');
      process.exit(1);
    }

    // Step 4: Confirm the promotion
    console.log(`
📋 Promotion Details:
   User:         ${email}
   Current Role: ${currentRole || 'none (regular user)'}
   New Role:     ${newRole || 'none (regular user)'}
    `);

    // Check for environment variable or prompt
    const envPassword = process.env.ADMIN_PROMOTION_PASSWORD;
    let confirmed = false;

    if (envPassword) {
      // Silent confirmation via environment variable
      confirmed = true;
    } else {
      // Interactive confirmation
      confirmed = await promptConfirmation('⚠️  Proceed with promotion?');
    }

    if (!confirmed) {
      console.log('❌ Promotion cancelled.');
      process.exit(0);
    }

    // Step 5: Update the user role
    await pool.query(
      'UPDATE users SET role = $1 WHERE id = $2',
      [newRole, user.id]
    );

    // Step 6: Log to audit trail (create a system audit log)
    await pool.query(
      `INSERT INTO admin_audit_logs
       (admin_user_id, admin_email, admin_role, action, target_type, target_id, payload)
       VALUES ($1, $2, $3, 'promote_user', 'user', $4, $5)`,
      [
        user.id, // Promote themselves or use a system user
        'system',
        'admin', // System action
        user.id,
        JSON.stringify({
          from_role: currentRole,
          to_role: newRole,
          promoted_via: 'cli_script',
        }),
      ]
    );

    // Step 7: Success message
    console.log(`\n✅ Successfully updated user role!`);
    console.log(`   ${email} → ${newRole || 'none (regular user)'}`);

    if (newRole === 'admin') {
      console.log(`\n🔑 Admin access granted. User can now:`);
      console.log(`   - Access /admin/* routes`);
      console.log(`   - View all users and data sources`);
      console.log(`   - Trigger manual syncs`);
      console.log(`   - Manage system settings`);
    } else if (newRole === 'viewer') {
      console.log(`\n👀 Viewer access granted. User can now:`);
      console.log(`   - Access /admin/* routes (read-only)`);
      console.log(`   - View all users and data sources`);
      console.log(`   - Cannot trigger syncs or modify data`);
    } else {
      console.log(`\n👤 Admin access removed. User is now a regular user.`);
    }

  } catch (error) {
    console.error('❌ Error promoting user:', error);
    throw error;
  }
}

async function main() {
  const args = parseArgs();

  if (args.help) {
    showHelp();
    process.exit(0);
  }

  if (!args.email || args.role === undefined) {
    console.error('❌ Missing required arguments.');
    console.log('');
    showHelp();
    process.exit(1);
  }

  try {
    await promoteUser(args.email, args.role);
  } catch (error) {
    console.error('Fatal error:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

// Run the script
main();
