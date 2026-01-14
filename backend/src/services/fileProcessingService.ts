import pool from '../config/database';
import { parseAppleHealth } from '../parsers/appleHealth';
import { parseGarminFIT } from '../parsers/garmin';
import { parseSamsungHealth } from '../parsers/samsung';
import { parseHealthConnect } from '../parsers/healthConnect';
import { parseXiaomiMiFitness } from '../parsers/xiaomi';
import { parsePolarSuunto } from '../parsers/polarSuunto';
import crypto from 'crypto';
import fs from 'fs';

export interface UploadRecord {
  id: string;
  userId: string;
  sourceId: string | null;
  filename: string;
  filePath: string;
  fileType: string;
  deviceType: string;
}

/**
 * Result from parsing a file - tracks inserted vs skipped records
 */
export interface ParseResult {
  inserted: number;
  skipped: number;
}

/**
 * Result from duplicate file check
 */
export interface DuplicateCheckResult {
  isDuplicate: boolean;
  existingUploadId?: string;
  existingFilename?: string;
  uploadedAt?: Date;
}

/**
 * Calculate SHA-256 hash of a file
 */
export async function calculateFileHash(filePath: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);

    stream.on('data', (data) => hash.update(data));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', (error) => reject(error));
  });
}

/**
 * Check if a file with the same hash already exists for this user
 */
export async function checkDuplicateFile(
  userId: string,
  fileHash: string
): Promise<DuplicateCheckResult> {
  const query = `
    SELECT id, filename, created_at
    FROM raw_uploads
    WHERE user_id = $1 AND file_hash = $2
    ORDER BY created_at DESC
    LIMIT 1
  `;

  const result = await pool.query(query, [userId, fileHash]);

  if (result.rows.length > 0) {
    return {
      isDuplicate: true,
      existingUploadId: result.rows[0].id,
      existingFilename: result.rows[0].filename,
      uploadedAt: result.rows[0].created_at,
    };
  }

  return { isDuplicate: false };
}

/**
 * Create upload record in database
 */
export async function createUploadRecord(
  userId: string,
  filename: string,
  filePath: string,
  fileSize: number,
  fileType: string,
  deviceType: string,
  fileHash?: string
): Promise<string> {
  // Get or create data source
  let sourceId: string | null = null;

  const sourceQuery = `
    SELECT id FROM data_sources
    WHERE user_id = $1 AND type = $2
  `;
  const sourceResult = await pool.query(sourceQuery, [userId, deviceType]);

  if (sourceResult.rows.length > 0) {
    sourceId = sourceResult.rows[0].id;
  } else {
    // Create new data source for this upload
    const createSourceQuery = `
      INSERT INTO data_sources (user_id, type, connection_method, connection_status)
      VALUES ($1, $2, 'upload', 'connected')
      RETURNING id
    `;
    const createSourceResult = await pool.query(createSourceQuery, [userId, deviceType]);
    sourceId = createSourceResult.rows[0].id;
  }

  // Create upload record with file hash
  const query = `
    INSERT INTO raw_uploads (
      user_id, source_id, filename, file_path, file_size, file_type, file_hash, status
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
    RETURNING id
  `;

  const result = await pool.query(query, [
    userId,
    sourceId,
    filename,
    filePath,
    fileSize,
    fileType,
    fileHash || null,
  ]);

  return result.rows[0].id;
}

/**
 * Update upload status
 */
export async function updateUploadStatus(
  uploadId: string,
  status: 'pending' | 'processing' | 'completed' | 'failed',
  parseResult?: ParseResult,
  errorMessage?: string
): Promise<void> {
  const updates: string[] = ['status = $1'];
  const values: any[] = [status];
  let paramIndex = 2;

  if (status === 'processing') {
    updates.push(`processing_started_at = NOW()`);
  }

  if (status === 'completed' || status === 'failed') {
    updates.push(`processing_completed_at = NOW()`);
  }

  if (parseResult !== undefined) {
    // Update all three fields for compatibility
    updates.push(`records_processed = $${paramIndex++}`);
    values.push(parseResult.inserted + parseResult.skipped);

    updates.push(`records_inserted = $${paramIndex++}`);
    values.push(parseResult.inserted);

    updates.push(`records_skipped = $${paramIndex++}`);
    values.push(parseResult.skipped);
  }

  if (errorMessage) {
    updates.push(`error_message = $${paramIndex++}`);
    values.push(errorMessage);
  }

  values.push(uploadId);

  const query = `
    UPDATE raw_uploads
    SET ${updates.join(', ')}
    WHERE id = $${paramIndex}
  `;

  await pool.query(query, values);
}

/**
 * Get upload record
 */
export async function getUploadRecord(uploadId: string): Promise<any> {
  const query = `
    SELECT * FROM raw_uploads WHERE id = $1
  `;

  const result = await pool.query(query, [uploadId]);
  return result.rows[0] || null;
}

/**
 * Process uploaded file based on device type
 */
export async function processUploadedFile(uploadId: string): Promise<void> {
  const upload = await getUploadRecord(uploadId);

  if (!upload) {
    throw new Error('Upload record not found');
  }

  await updateUploadStatus(uploadId, 'processing');

  try {
    let result: ParseResult = { inserted: 0, skipped: 0 };

    // Get source info
    const sourceQuery = `
      SELECT type FROM data_sources WHERE id = $1
    `;
    const sourceResult = await pool.query(sourceQuery, [upload.source_id]);
    const deviceType = sourceResult.rows[0]?.type;

    console.log(`Processing ${deviceType} file: ${upload.filename}`);

    // Route to appropriate parser based on device type
    switch (deviceType) {
      case 'apple':
        result = await parseAppleHealth(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      case 'garmin':
        result = await parseGarminFIT(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      case 'samsung':
        result = await parseSamsungHealth(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      case 'healthconnect':
        result = await parseHealthConnect(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      case 'xiaomi':
        result = await parseXiaomiMiFitness(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      case 'polar':
      case 'suunto':
        result = await parsePolarSuunto(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      default:
        throw new Error(`Unsupported device type: ${deviceType}`);
    }

    await updateUploadStatus(uploadId, 'completed', result);

    // Update data source last sync
    await pool.query(
      `UPDATE data_sources SET last_sync_at = NOW() WHERE id = $1`,
      [upload.source_id]
    );

    console.log(`Successfully processed ${result.inserted} records (${result.skipped} skipped) from ${upload.filename}`);

    // Run cross-device duplicate detection after processing
    await detectCrossDeviceDuplicates(upload.user_id, upload.source_id);
  } catch (error: any) {
    console.error('Error processing file:', error);
    await updateUploadStatus(uploadId, 'failed', { inserted: 0, skipped: 0 }, error.message);
    throw error;
  }
}

/**
 * Detect and mark cross-device duplicates for workouts and sleep sessions
 * Runs after file processing to find potential duplicates from other devices
 */
export async function detectCrossDeviceDuplicates(
  userId: string,
  sourceId: string
): Promise<{ workouts: number; sleep: number }> {
  let workoutsDuplicates = 0;
  let sleepDuplicates = 0;

  try {
    // Find workout duplicates: same start_time, type, and duration within 2 minutes
    const workoutDuplicatesQuery = `
      WITH new_workouts AS (
        SELECT id, start_time, type, duration_minutes
        FROM workouts
        WHERE user_id = $1 AND source_id = $2 AND duplicate_of IS NULL AND is_primary = true
      ),
      potential_duplicates AS (
        SELECT
          nw.id AS new_workout_id,
          w.id AS existing_workout_id
        FROM new_workouts nw
        JOIN workouts w ON
          w.user_id = $1
          AND w.source_id != $2
          AND w.start_time = nw.start_time
          AND w.type = nw.type
          AND ABS(COALESCE(w.duration_minutes, 0) - COALESCE(nw.duration_minutes, 0)) <= 2
          AND w.is_primary = true
          AND w.duplicate_of IS NULL
      )
      UPDATE workouts
      SET duplicate_of = pd.existing_workout_id, is_primary = false
      FROM potential_duplicates pd
      WHERE workouts.id = pd.new_workout_id
      RETURNING workouts.id
    `;

    const workoutResult = await pool.query(workoutDuplicatesQuery, [userId, sourceId]);
    workoutsDuplicates = workoutResult.rowCount ?? 0;

    if (workoutsDuplicates > 0) {
      console.log(`Marked ${workoutsDuplicates} workout(s) as cross-device duplicates`);
    }

    // Find sleep duplicates: same date and start_time within 30 minutes
    const sleepDuplicatesQuery = `
      WITH new_sleep AS (
        SELECT id, start_time, DATE(start_time) as sleep_date, duration_minutes
        FROM sleep_sessions
        WHERE user_id = $1 AND source_id = $2 AND duplicate_of IS NULL AND is_primary = true
      ),
      potential_duplicates AS (
        SELECT
          ns.id AS new_sleep_id,
          s.id AS existing_sleep_id
        FROM new_sleep ns
        JOIN sleep_sessions s ON
          s.user_id = $1
          AND s.source_id != $2
          AND DATE(s.start_time) = ns.sleep_date
          AND ABS(EXTRACT(EPOCH FROM (s.start_time - ns.start_time)) / 60) <= 30
          AND ABS(COALESCE(s.duration_minutes, 0) - COALESCE(ns.duration_minutes, 0)) <= 60
          AND s.is_primary = true
          AND s.duplicate_of IS NULL
      )
      UPDATE sleep_sessions
      SET duplicate_of = pd.existing_sleep_id, is_primary = false
      FROM potential_duplicates pd
      WHERE sleep_sessions.id = pd.new_sleep_id
      RETURNING sleep_sessions.id
    `;

    const sleepResult = await pool.query(sleepDuplicatesQuery, [userId, sourceId]);
    sleepDuplicates = sleepResult.rowCount ?? 0;

    if (sleepDuplicates > 0) {
      console.log(`Marked ${sleepDuplicates} sleep session(s) as cross-device duplicates`);
    }
  } catch (error) {
    console.error('Error detecting cross-device duplicates:', error);
    // Don't throw - this is a non-critical operation
  }

  return { workouts: workoutsDuplicates, sleep: sleepDuplicates };
}
