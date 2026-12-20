import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';

fs.mkdirSync(env.uploadDir, { recursive: true });

const MIME_TO_EXT = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
  ['video/mp4', '.mp4'],
  ['video/webm', '.webm'],
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  filename: (_req, file, cb) => {
    const ext = MIME_TO_EXT.get(file.mimetype) || path.extname(file.originalname).toLowerCase().replace(/[^a-z0-9.]/g, '');
    const unique = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

export const uploadSingleMedia = multer({
  storage,
  limits: {
    fileSize: env.maxUploadBytes,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!MIME_TO_EXT.has(file.mimetype)) {
      return cb(
        ApiError.badRequest(
          'Unsupported file type. Allowed: JPEG, PNG, WebP, GIF images and MP4, WebM videos.'
        )
      );
    }
    cb(null, true);
  },
}).single('file');
