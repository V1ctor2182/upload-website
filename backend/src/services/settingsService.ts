import pool from '../config/database';

/**
 * Settings Service
 * Manages system-wide configuration settings
 */

export interface SystemSetting {
  id: string;
  key: string;
  value: any;
  description: string | null;
  category: string | null;
  updatedByAdminId: string | null;
  updatedByEmail: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Get a setting by key
 */
export async function getSetting(key: string): Promise<SystemSetting | null> {
  const result = await pool.query(
    'SELECT * FROM system_settings WHERE key = $1',
    [key]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapSetting(result.rows[0]);
}

/**
 * Get all settings, optionally filtered by category
 */
export async function getSettings(category?: string): Promise<SystemSetting[]> {
  let query = 'SELECT * FROM system_settings';
  const params: any[] = [];

  if (category) {
    query += ' WHERE category = $1';
    params.push(category);
  }

  query += ' ORDER BY category, key';

  const result = await pool.query(query, params);
  return result.rows.map(mapSetting);
}

/**
 * Update a setting value
 */
export async function updateSetting(
  key: string,
  value: any,
  adminUserId: string,
  adminEmail: string
): Promise<SystemSetting> {
  const result = await pool.query(
    `UPDATE system_settings
     SET value = $1,
         updated_by_admin_id = $2,
         updated_by_email = $3,
         updated_at = NOW()
     WHERE key = $4
     RETURNING *`,
    [JSON.stringify(value), adminUserId, adminEmail, key]
  );

  if (result.rows.length === 0) {
    throw new Error(`Setting not found: ${key}`);
  }

  return mapSetting(result.rows[0]);
}

/**
 * Create a new setting
 */
export async function createSetting(
  key: string,
  value: any,
  description: string | null,
  category: string | null,
  adminUserId: string,
  adminEmail: string
): Promise<SystemSetting> {
  const result = await pool.query(
    `INSERT INTO system_settings (key, value, description, category, updated_by_admin_id, updated_by_email)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [key, JSON.stringify(value), description, category, adminUserId, adminEmail]
  );

  return mapSetting(result.rows[0]);
}

/**
 * Map database row to SystemSetting object
 */
function mapSetting(row: any): SystemSetting {
  return {
    id: row.id,
    key: row.key,
    value: row.value,
    description: row.description,
    category: row.category,
    updatedByAdminId: row.updated_by_admin_id,
    updatedByEmail: row.updated_by_email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
