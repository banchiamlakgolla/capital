import crypto from 'node:crypto';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { query } from '../config/db.js';
import { ApiError } from '../utils/errors.js';
import { verifyPassword } from '../utils/password.js';
import { recordAuditLog } from '../utils/audit.js';
import { requireAdmin, signAdminToken } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many login attempts. Please wait and try again.' } },
});

const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or username is required').max(255).optional(),
  email: z.string().trim().max(255).optional(),
  username: z.string().trim().max(80).optional(),
  password: z.string().min(1, 'Password is required').max(255),
});

// POST /admin/auth/login
router.post('/login', loginLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const loginId = (req.body.identifier || req.body.email || req.body.username || '').trim().toLowerCase();
    if (!loginId) {
      return next(ApiError.validation('Email or username is required.', [{ field: 'identifier', issue: 'required' }]));
    }

    const userRes = await query(
      `SELECT u.admin_user_id, u.username, u.email, u.display_name, u.password_hash, u.status,
              COALESCE(array_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
       FROM admin_users u
       LEFT JOIN admin_user_roles ur ON ur.admin_user_id = u.admin_user_id
       LEFT JOIN roles r ON r.role_id = ur.role_id
       WHERE LOWER(u.email) = $1 OR LOWER(u.username) = $1
       GROUP BY u.admin_user_id`,
      [loginId]
    );

    if (userRes.rowCount === 0) {
      return next(ApiError.unauthorized('Invalid credentials.'));
    }
    const user = userRes.rows[0];
    if (user.status !== 'active') {
      return next(ApiError.forbidden('Account is disabled.'));
    }

    const valid = await verifyPassword(req.body.password, user.password_hash);
    if (!valid) {
      return next(ApiError.unauthorized('Invalid credentials.'));
    }

    const jti = crypto.randomUUID();
    const token = signAdminToken({
      adminUserId: user.admin_user_id,
      username: user.username,
      email: user.email,
      roles: user.roles,
      jti,
    });

    await query('UPDATE admin_users SET last_login_at = NOW(), updated_at = NOW() WHERE admin_user_id = $1', [
      user.admin_user_id,
    ]);

    await recordAuditLog({
      adminUserId: user.admin_user_id,
      action: 'admin_login',
      entityType: 'admin_user',
      entityId: user.admin_user_id,
      req,
    });

    return res.json({
      access_token: token,
      token_type: 'Bearer',
      user: {
        id: user.admin_user_id,
        username: user.username,
        email: user.email,
        display_name: user.display_name,
        roles: user.roles,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// POST /admin/auth/logout
router.post('/logout', requireAdmin, async (req, res, next) => {
  try {
    if (req.admin.jti && req.admin.exp) {
      const expiresAt = new Date(req.admin.exp * 1000);
      await query(
        `INSERT INTO revoked_tokens (jti, admin_user_id, expires_at)
         VALUES ($1, $2, $3)
         ON CONFLICT (jti) DO NOTHING`,
        [req.admin.jti, req.admin.id, expiresAt]
      );
    }
    await recordAuditLog({
      adminUserId: req.admin.id,
      action: 'admin_logout',
      entityType: 'admin_user',
      entityId: req.admin.id,
      req,
    });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

// GET /admin/auth/me
router.get('/me', requireAdmin, (req, res) => {
  return res.json({
    id: req.admin.id,
    username: req.admin.username,
    email: req.admin.email,
    display_name: req.admin.displayName,
    roles: req.admin.roles,
  });
});

export default router;
