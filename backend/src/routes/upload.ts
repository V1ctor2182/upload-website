import express, { Response } from 'express';
import { authenticateToken, AuthRequest } from '../middleware/auth';
import { upload, validateUploadedFile } from '../config/upload';
import {
  createUploadRecord,
  processUploadedFile,
  getUploadRecord,
} from '../services/fileProcessingService';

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
      // Create upload record
      const uploadId = await createUploadRecord(
        userId,
        file.originalname,
        file.path,
        file.size,
        file.mimetype,
        deviceType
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

export default router;
