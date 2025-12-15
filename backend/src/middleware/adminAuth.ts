import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import pool from '../config/database';

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

export interface AdminRequest extends Request {
  user?: {
    userId: string;
    email: string;
    role: 'admin' | 'viewer';
  };
}

/**
 * Middleware to verify JWT token AND check for admin/viewer role
 * This middleware combines authentication and authorization checks
 */
export async function requireAdmin(
  req: AdminRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Step 1: Verify JWT token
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

    let decoded: { userId: string; email: string };
    try {
      decoded = jwt.verify(token, JWT_SECRET) as { userId: string; email: string };
    } catch (err) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid or expired token',
        },
      });
      return;
    }

    // Step 2: Fetch user role from database
    const userResult = await pool.query(
      'SELECT id, email, role FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userResult.rows.length === 0) {
      res.status(401).json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'User not found',
        },
      });
      return;
    }

    const user = userResult.rows[0];
    const role = user.role;

    // Step 3: Check if user has admin or viewer role
    if (!role || !['admin', 'viewer'].includes(role)) {
      res.status(403).json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Admin access required',
        },
      });
      return;
    }

    // Step 4: Attach user info (including role) to request
    req.user = {
      userId: user.id,
      email: user.email,
      role: role as 'admin' | 'viewer',
    };

    next();
  } catch (error) {
    console.error('Admin auth middleware error:', error);
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Authentication check failed',
      },
    });
  }
}

/**
 * Middleware to verify user has write permissions (admin role only, not viewer)
 * This should be used AFTER requireAdmin middleware
 * Usage: router.post('/endpoint', requireAdmin, requireAdminWrite, handler)
 */
export function requireAdminWrite(
  req: AdminRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      },
    });
    return;
  }

  if (req.user.role !== 'admin') {
    res.status(403).json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Admin write access required. Viewer role has read-only access.',
      },
    });
    return;
  }

  next();
}
