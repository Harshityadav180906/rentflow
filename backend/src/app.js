const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const routes = require('./routes');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { ensureDir } = require('./services/storageService');

const createApp = () => {
  const app = express();

  ensureDir(env.paths.uploadsDir);
  ensureDir(env.paths.receiptsDir);

  app.set('trust proxy', 1);

  // Security headers (allow cross-origin images/PDFs for web/mobile clients)
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  // CORS
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || !env.isProd) return callback(null, true);
        if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'x-iot-api-key'],
    })
  );

  // Logging
  app.use(morgan(env.isProd ? 'combined' : 'dev'));

  // Parsers
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Static files for local fallback uploads and generated PDF receipts
  app.use('/uploads', express.static(env.paths.uploadsDir));
  app.use('/receipts', express.static(env.paths.receiptsDir));

  // Root info
  app.get('/', (_req, res) => {
    res.json({
      success: true,
      name: `${env.appName} API`,
      version: '1.0.0',
      docs: '/api/health',
    });
  });

  // API routes with rate limiting
  app.use('/api', apiLimiter, routes);

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
};

module.exports = createApp;
