import express, { Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { upload, validateUploadedFile } from '../config/upload';
import {
  createUploadRecord,
  processUploadedFile,
  getUploadRecord,
  calculateFileHash,
  checkDuplicateFile,
} from '../services/fileProcessingService';
import pool from '../config/database';

const router = express.Router();

/**
 * POST /api/v1/upload
 * Upload health data file
 */
router.post(
  '/',
  authenticateToken,
  upload.single('file'),
  async (req: AuthRequest, res: Response) => {
    const userId = req.userId!;
    const file = req.file;
    const deviceType = req.body.device_type;

    // Validate device type
    const validDeviceTypes = [
      'apple',
      'healthconnect',
      'garmin',
      'samsung',
      'xiaomi',
      'polar',
      'suunto',
    ];

    if (!deviceType || !validDeviceTypes.includes(deviceType)) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_DEVICE_TYPE',
          message: `Invalid device type. Allowed: ${validDeviceTypes.join(', ')}`,
        },
      });
    }

    // Validate file
    if (!file) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'NO_FILE',
          message: 'No file uploaded',
        },
      });
    }

    const validationError = validateUploadedFile(file);
    if (validationError) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_FILE',
          message: validationError,
        },
      });
    }

    try {
      // Calculate file hash for duplicate detection
      const fileHash = await calculateFileHash(file.path);

      // Check for duplicate file
      const duplicateCheck = await checkDuplicateFile(userId, fileHash);
      if (duplicateCheck.isDuplicate) {
        return res.status(409).json({
          success: false,
          error: {
            code: 'DUPLICATE_FILE',
            message: 'This file has already been uploaded',
          },
          existingUpload: {
            id: duplicateCheck.existingUploadId,
            filename: duplicateCheck.existingFilename,
            uploadedAt: duplicateCheck.uploadedAt,
          },
        });
      }

      // Create upload record with hash
      const uploadId = await createUploadRecord(
        userId,
        file.originalname,
        file.path,
        file.size,
        file.mimetype,
        deviceType,
        fileHash
      );

      // Process file asynchronously (in production, use a job queue like Bull)
      processUploadedFile(uploadId).catch((error) => {
        console.error('Background processing error:', error);
      });

      res.status(202).json({
        success: true,
        data: {
          upload_id: uploadId,
          filename: file.originalname,
          file_size: file.size,
          file_hash: fileHash,
          status: 'processing',
          message: 'File uploaded successfully. Processing in background.',
        },
      });
    } catch (error: any) {
      console.error('Upload error:', error);
      res.status(500).json({
        success: false,
        error: {
          code: 'UPLOAD_ERROR',
          message: 'Failed to process upload',
        },
      });
    }
  }
);

/**
 * GET /api/v1/upload/history
 * Get user's upload history
 */
router.get('/history', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const { limit = '50', offset = '0' } = req.query;

  try {
    // Get uploads with basic stats including inserted/skipped breakdown
    const query = `
      SELECT
        ru.id,
        ru.filename,
        ru.file_size,
        ru.file_hash,
        ds.type as device_type,
        ru.status,
        ru.records_processed,
        ru.records_inserted,
        ru.records_skipped,
        ru.created_at,
        ru.processing_completed_at,
        ru.error_message
      FROM raw_uploads ru
      LEFT JOIN data_sources ds ON ru.source_id = ds.id
      WHERE ru.user_id = $1
      ORDER BY ru.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await pool.query(query, [
      userId,
      parseInt(limit as string, 10),
      parseInt(offset as string, 10),
    ]);

    // Get total count
    const countResult = await pool.query(
      'SELECT COUNT(*) as total FROM raw_uploads WHERE user_id = $1',
      [userId]
    );

    res.json({
      success: true,
      data: {
        uploads: result.rows,
        total: parseInt(countResult.rows[0].total),
        limit: parseInt(limit as string, 10),
        offset: parseInt(offset as string, 10),
      },
    });
  } catch (error) {
    console.error('Error fetching upload history:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch upload history',
      },
    });
  }
});

/**
 * GET /api/v1/upload/:uploadId/status
 * Get upload processing status
 */
router.get('/:uploadId/status', authenticateToken, async (req: AuthRequest, res: Response) => {
  const uploadId = req.params.uploadId;
  const userId = req.userId!;

  try {
    const upload = await getUploadRecord(uploadId);

    if (!upload) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Upload not found',
        },
      });
    }

    // Verify ownership
    if (upload.user_id !== userId) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied',
        },
      });
    }

    res.json({
      success: true,
      data: {
        id: upload.id,
        filename: upload.filename,
        status: upload.status,
        records_processed: upload.records_processed || 0,
        records_inserted: upload.records_inserted || 0,
        records_skipped: upload.records_skipped || 0,
        processing_started_at: upload.processing_started_at,
        processing_completed_at: upload.processing_completed_at,
        error_message: upload.error_message,
        created_at: upload.created_at,
      },
    });
  } catch (error) {
    console.error('Error fetching upload status:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch upload status',
      },
    });
  }
});

/**
 * GET /api/v1/upload/:uploadId/stats
 * Get detailed statistics for an upload
 */
router.get('/:uploadId/stats', authenticateToken, async (req: AuthRequest, res: Response) => {
  const uploadId = req.params.uploadId;
  const userId = req.userId!;

  try {
    const upload = await getUploadRecord(uploadId);

    if (!upload) {
      return res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Upload not found',
        },
      });
    }

    // Verify ownership
    if (upload.user_id !== userId) {
      return res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Access denied',
        },
      });
    }

    // Get detailed breakdown of imported data
    const statsQuery = `
      SELECT
        (SELECT COUNT(*) FROM heart_rate WHERE user_id = $1 AND source_id = $2) as heart_rate_count,
        (SELECT COUNT(*) FROM sleep_sessions WHERE user_id = $1 AND source_id = $2) as sleep_count,
        (SELECT COUNT(*) FROM steps WHERE user_id = $1 AND source_id = $2) as steps_count,
        (SELECT COUNT(*) FROM workouts WHERE user_id = $1 AND source_id = $2) as workouts_count,
        (SELECT COUNT(*) FROM hrv WHERE user_id = $1 AND source_id = $2) as hrv_count,
        (SELECT MIN(timestamp) FROM heart_rate WHERE user_id = $1 AND source_id = $2) as earliest_hr,
        (SELECT MAX(timestamp) FROM heart_rate WHERE user_id = $1 AND source_id = $2) as latest_hr,
        (SELECT MIN(date) FROM steps WHERE user_id = $1 AND source_id = $2) as earliest_steps,
        (SELECT MAX(date) FROM steps WHERE user_id = $1 AND source_id = $2) as latest_steps
    `;

    const statsResult = await pool.query(statsQuery, [upload.user_id, upload.source_id]);
    const stats = statsResult.rows[0];

    // Calculate date range
    const dates = [stats.earliest_hr, stats.latest_hr, stats.earliest_steps, stats.latest_steps]
      .filter(d => d != null)
      .map(d => new Date(d));

    const earliestDate = dates.length > 0 ? new Date(Math.min(...dates.map(d => d.getTime()))) : null;
    const latestDate = dates.length > 0 ? new Date(Math.max(...dates.map(d => d.getTime()))) : null;

    res.json({
      success: true,
      data: {
        upload_id: upload.id,
        filename: upload.filename,
        status: upload.status,
        total_records: upload.records_processed || 0,
        breakdown: [
          { category: 'Heart Rate', count: parseInt(stats.heart_rate_count) || 0 },
          { category: 'Sleep Sessions', count: parseInt(stats.sleep_count) || 0 },
          { category: 'Steps', count: parseInt(stats.steps_count) || 0 },
          { category: 'Workouts', count: parseInt(stats.workouts_count) || 0 },
          { category: 'HRV', count: parseInt(stats.hrv_count) || 0 },
        ],
        date_range: {
          start: earliestDate ? earliestDate.toISOString().split('T')[0] : null,
          end: latestDate ? latestDate.toISOString().split('T')[0] : null,
        },
        created_at: upload.created_at,
        processing_completed_at: upload.processing_completed_at,
      },
    });
  } catch (error) {
    console.error('Error fetching upload stats:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to fetch upload statistics',
      },
    });
  }
});

export default router;
