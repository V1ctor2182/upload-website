import express, { Request, Response } from 'express';
import { authenticateToken, authenticateTokenFromQuery, AuthRequest } from '../middleware/auth';
import { fitbitProvider } from '../providers/fitbit';
import { ouraProvider } from '../providers/oura';
import { whoopProvider } from '../providers/whoop';
import { googleFitProvider } from '../providers/googlefit';
import { OAuthProvider, ProviderType } from '../types/oauth';
import { disconnectDataSource } from '../services/dataSourceService';
// import { generateWidgetSession, fetchHistoricalData } from '../services/terraService';  // Terra disabled
// import pool from '../config/database';  // Only used by Terra routes

const router = express.Router();

// Map provider names to provider instances (excludes Terra - it uses widget flow)
const providers: Record<string, OAuthProvider> = {
  fitbit: fitbitProvider,
  oura: ouraProvider,
  whoop: whoopProvider,
  googlefit: googleFitProvider,
};

// Terra routes disabled
// /**
//  * GET /api/v1/oauth/terra/widget-session
//  */
// router.get('/terra/widget-session', ...);
// /**
//  * POST /api/v1/oauth/terra/fetch-historical
//  */
// router.post('/terra/fetch-historical', ...);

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
