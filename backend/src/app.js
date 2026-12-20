import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { checkDbConnection } from './config/db.js';
import publicRoutes from './routes/public.routes.js';
import adminAuthRoutes from './routes/admin.auth.routes.js';
import adminContentRoutes from './routes/admin.content.routes.js';
import adminConfigRoutes from './routes/admin.config.routes.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }, // Allow uploaded media on web/mobile clients
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
    })
  );

  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.isProd ? 'combined' : 'dev'));
  }

  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Serve local uploaded media safely (no directory listing)
  app.use('/uploads', express.static(env.uploadDir, { fallthrough: false, maxAge: '7d' }));

  // Health check
  app.get(`${env.apiPrefix}/health`, async (_req, res) => {
    try {
      const dbTime = await checkDbConnection();
      return res.json({ status: 'ok', service: 'capital-platform-api', version: '1.0.0', db_time: dbTime });
    } catch (err) {
      return res.status(503).json({ status: 'degraded', error: 'Database unavailable' });
    }
  });

  // Public REST API
  app.use(env.apiPrefix, publicRoutes);

  // Admin REST API
  app.use(`${env.apiPrefix}/admin/auth`, adminAuthRoutes);
  app.use(`${env.apiPrefix}/admin`, adminContentRoutes);
  app.use(`${env.apiPrefix}/admin`, adminConfigRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
