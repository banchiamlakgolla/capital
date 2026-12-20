import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

export function notFoundHandler(req, _res, next) {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ApiError) {
    const payload = {
      error: {
        code: err.code,
        message: err.message,
      },
    };
    if (err.details) payload.error.details = err.details;
    return res.status(err.status).json(payload);
  }

  // Multer upload errors
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      error: {
        code: 'FILE_TOO_LARGE',
        message: `Uploaded file exceeds maximum allowed size (${Math.round(env.maxUploadBytes / (1024 * 1024))} MB).`,
      },
    });
  }

  // PostgreSQL unique violation / FK violation / check violation
  if (err && err.code === '23505') {
    return res.status(409).json({
      error: {
        code: 'CONFLICT',
        message: 'A record with that unique value already exists.',
        details: err.detail ? [{ field: 'constraint', issue: err.constraint || 'unique' }] : undefined,
      },
    });
  }
  if (err && err.code === '23503') {
    return res.status(400).json({
      error: {
        code: 'INVALID_REFERENCE',
        message: 'Referenced record does not exist or cannot be removed while in use.',
      },
    });
  }
  if (err && err.code === '22P02') {
    return res.status(400).json({
      error: {
        code: 'BAD_REQUEST',
        message: 'Invalid identifier or input format.',
      },
    });
  }

  console.error('[error]', err);
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: env.isProd ? 'An unexpected server error occurred.' : err?.message || 'Internal server error.',
    },
  });
}
