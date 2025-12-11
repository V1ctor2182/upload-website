import pool from '../config/database';
import fs from 'fs';
import path from 'path';
import { parseAppleHealth } from '../parsers/appleHealth';
import { parseGarminFIT } from '../parsers/garmin';
import { parseSamsungHealth } from '../parsers/samsung';
import { parseHealthConnect } from '../parsers/healthConnect';
import { parseXiaomiMiFitness } from '../parsers/xiaomi';
import { parsePolarSuunto } from '../parsers/polarSuunto';

interface UploadRecord {
  id: string;
  userId: string;
  sourceId: string | null;
  filename: string;
  filePath: string;
  fileType: string;
  deviceType: string;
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
  deviceType: string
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

  // Create upload record
  const query = `
    INSERT INTO raw_uploads (
      user_id, source_id, filename, file_path, file_size, file_type, status
    )
    VALUES ($1, $2, $3, $4, $5, $6, 'pending')
    RETURNING id
  `;

  const result = await pool.query(query, [
    userId,
    sourceId,
    filename,
    filePath,
    fileSize,
    fileType,
  ]);

  return result.rows[0].id;
}

/**
 * Update upload status
 */
export async function updateUploadStatus(
  uploadId: string,
  status: 'pending' | 'processing' | 'completed' | 'failed',
  recordsProcessed?: number,
  errorMessage?: string
): Promise<void> {
  const updates: string[] = ['status = $1', 'updated_at = NOW()'];
  const values: any[] = [status];
  let paramIndex = 2;

  if (status === 'processing') {
    updates.push(`processing_started_at = NOW()`);
  }

  if (status === 'completed' || status === 'failed') {
    updates.push(`processing_completed_at = NOW()`);
  }

  if (recordsProcessed !== undefined) {
    updates.push(`records_processed = $${paramIndex++}`);
    values.push(recordsProcessed);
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
    let recordsProcessed = 0;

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
        recordsProcessed = await parseAppleHealth(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      case 'garmin':
        recordsProcessed = await parseGarminFIT(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      case 'samsung':
        recordsProcessed = await parseSamsungHealth(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      case 'healthconnect':
        recordsProcessed = await parseHealthConnect(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      case 'xiaomi':
        recordsProcessed = await parseXiaomiMiFitness(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      case 'polar':
      case 'suunto':
        recordsProcessed = await parsePolarSuunto(
          upload.user_id,
          upload.source_id,
          upload.file_path
        );
        break;

      default:
        throw new Error(`Unsupported device type: ${deviceType}`);
    }

    await updateUploadStatus(uploadId, 'completed', recordsProcessed);

    // Update data source last sync
    await pool.query(
      `UPDATE data_sources SET last_sync_at = NOW() WHERE id = $1`,
      [upload.source_id]
    );

    console.log(`Successfully processed ${recordsProcessed} records from ${upload.filename}`);
  } catch (error: any) {
    console.error('Error processing file:', error);
    await updateUploadStatus(uploadId, 'failed', 0, error.message);
    throw error;
  }
}
