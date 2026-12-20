import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/db.js';
import { ApiError } from '../utils/errors.js';

export function signAdminToken({ adminUserId, username, email, roles, jti }) {
  return jwt.sign(
    {
      sub: adminUserId,
      username,
      email,
      roles,
      jti,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

export async function requireAdmin(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(ApiError.unauthorized('Missing or invalid Authorization header.'));
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(ApiError.unauthorized('Missing bearer token.'));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      return next(ApiError.unauthorized('Invalid or expired token.'));
    }

    if (payload.jti) {
      const revoked = await query('SELECT 1 FROM revoked_tokens WHERE jti = $1', [payload.jti]);
      if (revoked.rowCount > 0) {
        return next(ApiError.unauthorized('Token has been revoked.'));
      }
    }

    const userRes = await query(
      `SELECT u.admin_user_id, u.username, u.email, u.display_name, u.status,
              COALESCE(array_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
       FROM admin_users u
       LEFT JOIN admin_user_roles ur ON ur.admin_user_id = u.admin_user_id
       LEFT JOIN roles r ON r.role_id = ur.role_id
       WHERE u.admin_user_id = $1
       GROUP BY u.admin_user_id`,
      [payload.sub]
    );

    if (userRes.rowCount === 0 || userRes.rows[0].status !== 'active') {
      return next(ApiError.unauthorized('Admin account is inactive or no longer exists.'));
    }

    req.admin = {
      id: userRes.rows[0].admin_user_id,
      username: userRes.rows[0].username,
      email: userRes.rows[0].email,
      displayName: userRes.rows[0].display_name,
      roles: userRes.rows[0].roles || [],
      jti: payload.jti || null,
      exp: payload.exp || null,
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.admin) {
      return next(ApiError.unauthorized());
    }
    const hasRole = req.admin.roles.some((r) => allowedRoles.includes(r));
    if (!hasRole) {
      return next(ApiError.forbidden(`Requires one of roles: ${allowedRoles.join(', ')}.`));
    }
    return next();
  };
}
