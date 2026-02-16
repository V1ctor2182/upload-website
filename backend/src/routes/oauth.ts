import express, { Request, Response } from 'express';
import { authenticateToken, authenticateTokenFromQuery, AuthRequest } from '../middleware/auth';
import { fitbitProvider } from '../providers/fitbit';
import { ouraProvider } from '../providers/oura';
import { whoopProvider } from '../providers/whoop';
import { googleFitProvider } from '../providers/googlefit';
import { OAuthProvider, ProviderType } from '../types/oauth';
import { disconnectDataSource } from '../services/dataSourceService';
import { generateWidgetSession, generateAuthUrl, TERRA_PROVIDERS, fetchHistoricalData } from '../services/terraService';
import pool from '../config/database';

const router = express.Router();

// Map provider names to provider instances (excludes Terra - it uses widget flow)
const providers: Record<string, OAuthProvider> = {
  fitbit: fitbitProvider,
  oura: ouraProvider,
  whoop: whoopProvider,
  googlefit: googleFitProvider,
};

/**
 * GET /api/v1/oauth/terra/widget-session
 * Generate a Terra widget session URL for the user to connect their wearable
 * Returns the URL (frontend will redirect to it)
 */
router.get('/terra/widget-session', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;

  try {
    const widgetUrl = await generateWidgetSession(userId);

    res.json({
      success: true,
      url: widgetUrl,
    });
  } catch (error: any) {
    console.error('Error generating Terra widget session:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'TERRA_ERROR',
        message: error.message || 'Failed to generate Terra widget session',
      },
    });
  }
});

/**
 * POST /api/v1/oauth/terra/fetch-historical
 * Manually trigger historical data fetch for testing
 * (Development only)
 */
router.post('/terra/fetch-historical', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;

  try {
    // Get Terra mapping for this user
    const result = await pool.query(
      `SELECT terra_user_id, data_source_id FROM terra_user_mappings WHERE user_id = $1 LIMIT 1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No Terra connection found. Connect via Terra first.',
      });
    }

    const { terra_user_id, data_source_id } = result.rows[0];

    // Trigger historical fetch (runs in background)
    fetchHistoricalData(terra_user_id, data_source_id).catch(console.error);

    res.json({
      success: true,
      message: 'Historical data fetch triggered. Check backend logs for progress.',
    });
  } catch (error: any) {
    console.error('Error triggering historical fetch:', error);
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
});

/**
 * GET /api/v1/oauth/terra/auth/:provider
 * Generate a direct OAuth URL for a specific Terra-backed provider (custom UI flow).
 * Bypasses the Terra widget by calling authenticateUser directly.
 */
router.get('/terra/auth/:provider', authenticateToken, async (req: AuthRequest, res: Response) => {
  const userId = req.userId!;
  const provider = req.params.provider.toUpperCase();

  if (!TERRA_PROVIDERS[provider]) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_PROVIDER',
        message: `Unsupported Terra provider: ${req.params.provider}`,
      },
    });
  }

  try {
    const authUrl = await generateAuthUrl(userId, provider);

    res.json({
      success: true,
      auth_url: authUrl,
    });
  } catch (error: any) {
    console.error(`Error generating Terra auth URL for ${provider}:`, error);
    res.status(500).json({
      success: false,
      error: {
        code: 'TERRA_AUTH_ERROR',
        message: error.message || 'Connection service temporarily unavailable',
      },
    });
  }
});

/**
 * GET /api/v1/oauth/:provider/authorize
 * Initiate OAuth flow for a provider
 * Accepts token as query param since browser redirects can't set headers
 */
router.get('/:provider/authorize', authenticateTokenFromQuery, (req: AuthRequest, res: Response) => {
  const provider = req.params.provider as ProviderType;
  const userId = req.userId!;

  if (!providers[provider]) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_PROVIDER',
        message: 'Invalid OAuth provider',
      },
    });
  }

  try {
    const authUrl = providers[provider].authorize(userId);
    res.redirect(authUrl);
  } catch (error) {
    console.error(`Error initiating ${provider} OAuth:`, error);
    res.status(500).json({
      success: false,
      error: {
        code: 'OAUTH_ERROR',
        message: 'Failed to initiate OAuth flow',
      },
    });
  }
});

/**
 * GET /api/v1/oauth/:provider/callback
 * Handle OAuth callback from provider
 */
router.get('/:provider/callback', async (req: Request, res: Response) => {
  const provider = req.params.provider as ProviderType;
  const { code, state } = req.query;

  if (!providers[provider]) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_PROVIDER',
        message: 'Invalid OAuth provider',
      },
    });
  }

  if (!code || !state) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_REQUEST',
        message: 'Missing code or state parameter',
      },
    });
  }

  try {
    await providers[provider].handleCallback(code as string, state as string);

    // Redirect to devices page with success message
    const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:3000';
    res.redirect(`${frontendUrl}/devices?connected=${provider}&status=success`);
  } catch (error) {
    console.error(`Error handling ${provider} OAuth callback:`, error);

    const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:3000';
    res.redirect(`${frontendUrl}/devices?device=${provider}&status=error`);
  }
});

/**
 * DELETE /api/v1/oauth/:provider/disconnect
 * Disconnect a provider
 */
router.delete('/:provider/disconnect', authenticateToken, async (req: AuthRequest, res: Response) => {
  const provider = req.params.provider as ProviderType;
  const userId = req.userId!;

  if (!providers[provider]) {
    return res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_PROVIDER',
        message: 'Invalid OAuth provider',
      },
    });
  }

  try {
    await disconnectDataSource(userId, provider);

    res.json({
      success: true,
      message: `${provider.charAt(0).toUpperCase() + provider.slice(1)} disconnected successfully`,
    });
  } catch (error) {
    console.error(`Error disconnecting ${provider}:`, error);
    res.status(500).json({
      success: false,
      error: {
        code: 'DISCONNECT_ERROR',
        message: 'Failed to disconnect provider',
      },
    });
  }
});

export default router;
