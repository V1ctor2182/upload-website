import express, { Application, Request, Response } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

dotenv.config();

const app: Application = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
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

// API routes will be added here
app.get('/api/v1', (req: Request, res: Response) => {
  res.json({
    message: 'Wearable Data Collection API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/v1/auth',
      oauth: '/api/v1/oauth',
      upload: '/api/v1/upload',
      data: '/api/v1/data',
      devices: '/api/v1/devices'
    }
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;
