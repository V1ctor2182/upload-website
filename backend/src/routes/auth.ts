import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pool from '../config/database';
import { googleAuthProvider } from '../providers/google-auth';
import { findOrCreateOAuthUser } from '../services/userService';

const router = Router();
const JWT_SECRET: string = process.env.JWT_SECRET || 'your-secret-key';
const JWT_EXPIRES_IN: string = process.env.JWT_EXPIRES_IN || '7d';

interface RegisterRequest {
  name: string;
  email: string;
  password: string;
}

interface LoginRequest {
  email: string;
  password: string;
}

/**
 * POST /api/v1/auth/register
 * Register a new user
 */
router.post('/register', async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body as RegisterRequest;

    // Validation
    if (!email || !password) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Email and password are required',
        },
      });
      return;
    }

    if (password.length < 8) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Password must be at least 8 characters',
        },
      });
      return;
    }

    // Check if user already exists
    const existingUser = await pool.query(
      'SELECT id FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (existingUser.rows.length > 0) {
      res.status(409).json({
        success: false,
        error: {
          code: 'USER_EXISTS',
          message: 'User with this email already exists',
        },
      });
      return;
    }

    // Hash password
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);

    // Create user
    const result = await pool.query(
      `INSERT INTO users (email, password_hash, name, email_verified, created_at, updated_at)
       VALUES ($1, $2, $3, FALSE, NOW(), NOW())
       RETURNING id, email, name, created_at`,
      [email.toLowerCase(), passwordHash, name || null]
    );

    const user = result.rows[0];

    // Generate JWT token
    // @ts-expect-error - TypeScript strict typing for expiresIn
    const token = jwt.sign(
      { userId: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.status(201).json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          created_at: user.created_at,
        },
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to register user',
      },
    });
  }
});

/**
 * POST /api/v1/auth/login
 * Login an existing user
 */
router.post('/login', async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body as LoginRequest;

    // Validation
    if (!email || !password) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Email and password are required',
        },
      });
      return;
    }

    // Find user
    const result = await pool.query(
      'SELECT id, email, name, password_hash FROM users WHERE email = $1',
      [email.toLowerCase()]
    );

    if (result.rows.length === 0) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      });
      return;
    }

    const user = result.rows[0];

    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password_hash);

    if (!isValidPassword) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      });
      return;
    }

    // Generate JWT token
    // @ts-expect-error - TypeScript strict typing for expiresIn
    const token = jwt.sign(
      { userId: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
        },
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_ERROR',
        message: 'Failed to login',
      },
    });
  }
});

/**
 * GET /api/v1/auth/me
 * Get current user profile (requires authentication)
 */
router.get('/me', async (req: Request, res: Response) => {
  try {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Access token required',
        },
      });
      return;
    }

    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string };

    const result = await pool.query(
      'SELECT id, email, name, email_verified, created_at FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (result.rows.length === 0) {
      res.status(404).json({
        success: false,
        error: {
          code: 'USER_NOT_FOUND',
          message: 'User not found',
        },
      });
      return;
    }

    res.json({
      success: true,
      data: {
        user: result.rows[0],
      },
    });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired token',
      },
    });
  }
});

/**
 * GET /api/v1/auth/google/authorize
 * Initiate Google OAuth flow
 */
router.get('/google/authorize', (req: Request, res: Response) => {
  try {
    const returnUrl = req.query.returnUrl as string | undefined;
    const authUrl = googleAuthProvider.generateAuthUrl(returnUrl);
    res.redirect(authUrl);
  } catch (error) {
    console.error('Google authorize error:', error);
    const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:3000';
    res.redirect(`${frontendUrl}/auth/login?error=oauth_failed`);
  }
});

/**
 * GET /api/v1/auth/google/callback
 * Handle Google OAuth callback
 */
router.get('/google/callback', async (req: Request, res: Response) => {
  const frontendUrl = process.env.CORS_ORIGIN || 'http://localhost:3000';

  try {
    const { code, state, error } = req.query;

    // Handle OAuth errors (user denied access, etc.)
    if (error) {
      console.error('Google OAuth error:', error);
      res.redirect(`${frontendUrl}/auth/login?error=oauth_denied`);
      return;
    }

    // Validate required parameters
    if (!code || !state) {
      res.redirect(`${frontendUrl}/auth/login?error=invalid_callback`);
      return;
    }

    // Validate state parameter (CSRF protection)
    const { returnUrl } = googleAuthProvider.validateState(state as string);

    // Exchange code for access token
    const accessToken = await googleAuthProvider.exchangeCodeForToken(code as string);

    // Fetch user info from Google
    const googleUser = await googleAuthProvider.getUserInfo(accessToken);

    // Find or create user account
    const user = await findOrCreateOAuthUser({
      oauthProvider: 'google',
      oauthId: googleUser.id,
      email: googleUser.email,
      name: googleUser.name,
      pictureUrl: googleUser.picture,
      emailVerified: googleUser.verified_email,
    });

    // Generate JWT token for the app
    // @ts-expect-error - TypeScript strict typing for expiresIn
    const token = jwt.sign(
      { userId: user.id, email: user.email },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    // Redirect to frontend with token
    const redirectUrl = returnUrl || '/dashboard';
    res.redirect(`${frontendUrl}/auth/callback?token=${token}&returnUrl=${encodeURIComponent(redirectUrl)}`);
  } catch (error) {
    console.error('Google callback error:', error);
    const errorMessage = error instanceof Error ? error.message : 'oauth_failed';
    res.redirect(`${frontendUrl}/auth/login?error=${encodeURIComponent(errorMessage)}`);
  }
});

export default router;
