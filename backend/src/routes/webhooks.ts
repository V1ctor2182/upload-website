/**
 * Webhook Routes
 * Handles incoming webhooks from external services (Terra, etc.)
 *
 * IMPORTANT: These routes are PUBLIC (no auth middleware) because
 * external services call them. Security is handled via signature verification.
 */

import express, { Request, Response } from 'express';
import crypto from 'crypto';
import * as terraService from '../services/terraService';
import * as terraMapper from '../providers/terra';

const router = express.Router();

/**
 * POST /api/v1/webhooks/terra
 * Receives webhook events from Terra API
 *
 * Events handled:
 * - user_reauth: User connected via widget
 * - activity: Activity/workout data
 * - sleep: Sleep session data
 * - body: Body metrics (heart rate, HRV, etc.)
 * - daily: Daily summaries
 * - deauth: User disconnected
 */
router.post('/terra',
  // IMPORTANT: Use raw body parser for signature verification
  // This must come before express.json() parses the body
  express.raw({ type: 'application/json' }),
  async (req: Request, res: Response) => {
    try {
      // 1. Get signature from headers
      const signature = req.headers['terra-signature'] as string;

      // Convert raw body to string for signature verification
      const rawBody = req.body instanceof Buffer ? req.body.toString('utf8') : String(req.body);

      // 2. Verify signature FIRST (security critical)
      if (!signature || !terraService.verifyWebhookSignature(rawBody, signature)) {
        console.error('Invalid or missing Terra webhook signature');
        return res.status(401).json({ error: 'Invalid signature' });
      }

      // 3. Parse the payload
      let payload: any;
      try {
        payload = JSON.parse(rawBody);
      } catch {
        console.error('Invalid JSON in Terra webhook payload');
        return res.status(400).json({ error: 'Invalid JSON payload' });
      }

      // 4. Check idempotency (prevent duplicate processing)
      const payloadHash = crypto.createHash('sha256').update(rawBody).digest('hex');
      if (await terraService.isWebhookProcessed(payloadHash)) {
        console.log('Terra webhook already processed:', payloadHash.substring(0, 16));
        return res.status(200).json({ status: 'already_processed' });
      }

      // 5. Return 200 quickly (webhook best practice - prevents retries)
      res.status(200).json({ received: true });

      // 6. Process the webhook asynchronously
      const eventType = payload.type;
      const terraUserId = payload.user?.user_id;
      const referenceId = payload.user?.reference_id;  // Our user_id

      console.log(`Processing Terra webhook: type=${eventType}, terraUser=${terraUserId?.substring(0, 8)}...`);

      // Log full payload in development for debugging payload structure
      if (process.env.NODE_ENV === 'development') {
        console.log('Terra webhook payload:', JSON.stringify(payload, null, 2));
      }

      try {
        switch (eventType) {
          case 'user_reauth':
          case 'auth': {
            // User connected via widget
            if (referenceId && terraUserId && payload.user?.provider) {
              const dataSourceId = await terraService.createUserMapping(
                referenceId,
                terraUserId,
                payload.user.provider
              );

              // Trigger historical data backfill (runs async)
              terraService.fetchHistoricalData(terraUserId, dataSourceId).catch(err => {
                console.error('Error in historical data fetch:', err);
              });
            } else {
              console.warn('Missing required fields for user_reauth:', {
                hasReferenceId: !!referenceId,
                hasTerraUserId: !!terraUserId,
                hasProvider: !!payload.user?.provider,
              });
            }
            break;
          }

          case 'activity':
            await terraMapper.processActivity(payload);
            break;

          case 'sleep':
            await terraMapper.processSleep(payload);
            break;

          case 'body':
            await terraMapper.processBody(payload);
            break;

          case 'daily':
            await terraMapper.processDaily(payload);
            break;

          case 'deauth':
          case 'access_revoked':
            await terraMapper.handleDeauth(payload);
            break;

          case 'connection_error':
          case 'request_processing':
            // Informational events - just log them
            console.log(`Terra ${eventType} event:`, payload.message || payload.status);
            break;

          default:
            console.log('Unknown Terra webhook type:', eventType);
        }

        // Record successful processing
        await terraService.recordWebhookEvent(eventType, terraUserId, payloadHash);

      } catch (processingError) {
        console.error('Error processing Terra webhook:', processingError);
        // Don't throw - we already sent 200 response
      }

    } catch (error) {
      console.error('Terra webhook handler error:', error);
      // If we haven't sent a response yet
      if (!res.headersSent) {
        return res.status(500).json({ error: 'Internal server error' });
      }
    }
  }
);

/**
 * GET /api/v1/webhooks/terra
 * Health check / verification endpoint
 * Some webhook providers send a GET request to verify the endpoint
 */
router.get('/terra', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    service: 'terra-webhook',
    timestamp: new Date().toISOString(),
  });
});

export default router;
