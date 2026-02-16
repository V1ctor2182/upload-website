import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import oauthRoutes from './routes/oauth';
import devicesRoutes from './routes/devices';
import uploadRoutes from './routes/upload';
import dataRoutes from './routes/data';
import syncRoutes from './routes/sync';
import adminRoutes from './routes/admin';
import webhookRoutes from './routes/webhooks';
import { initializeSyncScheduler } from './jobs/syncScheduler';

dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true,
}));

// IMPORTANT: Register webhook routes BEFORE express.json() middleware
// Webhook routes use express.raw() for signature verification
app.use('/api/v1/webhooks', webhookRoutes);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    service: 'wearable-data-api'
  });
});

// API root endpoint
app.get('/api/v1', (req: Request, res: Response) => {
  res.json({
    message: 'Wearable Data Collection API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/v1/auth',
      oauth: '/api/v1/oauth',
      upload: '/api/v1/upload',
      data: '/api/v1/data',
      devices: '/api/v1/devices',
      sync: '/api/v1/sync',
      admin: '/api/v1/admin (requires admin/viewer role)',
      webhooks: '/api/v1/webhooks (external service callbacks)'
    }
  });
});

// API Routes
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/oauth', oauthRoutes);
app.use('/api/v1/devices', devicesRoutes);
app.use('/api/v1/upload', uploadRoutes);
app.use('/api/v1/data', dataRoutes);
app.use('/api/v1/sync', syncRoutes);
app.use('/api/v1/admin', adminRoutes);

// Error handling middleware (must be after routes)
app.use((err: any, req: Request, res: Response, _next: any) => {
  console.error('Error:', err);

  // Handle multer file upload errors
  if (err.message && err.message.includes('Invalid file type')) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_FILE_TYPE',
        message: err.message,
      },
    });
  }

  if (err.message && err.message.includes('File too large')) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'FILE_TOO_LARGE',
        message: err.message,
      },
    });
  }

  // Generic error response
  res.status(err.status || 500).json({
    success: false,
    error: {
      code: err.code || 'INTERNAL_ERROR',
      message: err.message || 'An error occurred',
    },
  });
});

// Initialize scheduled sync jobs for OAuth providers
initializeSyncScheduler().catch((error) => {
  console.error('Failed to initialize sync scheduler:', error);
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`CORS origin: ${process.env.CORS_ORIGIN || 'http://localhost:3000'}`);
});

export default app;
