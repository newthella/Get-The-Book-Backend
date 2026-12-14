const path = require('node:path');
const express = require('express');
const { createRequestLogger } = require('./middlewares/request-logger');
const { createCors } = require('./middlewares/cors');
const { createRateLimiter } = require('./middlewares/rate-limiter');
const { createApiKeyAuth } = require('./middlewares/api-key-auth');
const { createCoverUpload } = require('./middlewares/cover-upload');
const { createHealthRouter } = require('./routes/health.routes');
const { createBookOptionsRouter, createBookRouter } = require('./routes/book.routes');
const { notFound } = require('./middlewares/not-found');
const { createErrorHandler } = require('./middlewares/error-handler');

const TEST_NODE_ENV = 'test';
const COVER_CACHE_CONTROL = 'public, max-age=86400';

function createApp({ config, logger, bookService, coverService, checkDatabase }) {
  const app = express();
  app.disable('x-powered-by');
  if (config.nodeEnv !== TEST_NODE_ENV) {
    app.use(createRequestLogger({ logger }));
  }
  app.use(createCors({ origins: config.corsOrigins }));
  app.use(
    createRateLimiter({
      windowMs: config.rateLimitWindowMs,
      max: config.rateLimitMax,
    })
  );
  app.use(
    '/uploads/covers',
    express.static(path.resolve(config.uploadDir), {
      dotfiles: 'deny',
      index: false,
      fallthrough: true,
      setHeaders(res) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', COVER_CACHE_CONTROL);
      },
    })
  );
  app.use(express.json({ limit: config.bodyLimit }));
  app.use('/api/health', createHealthRouter({ checkDatabase }));
  app.use('/api/book-options', createBookOptionsRouter());
  if (bookService) {
    const apiKeyAuth = createApiKeyAuth({ apiKey: config.apiKey });
    const coverUpload = createCoverUpload({ maxBytes: config.coverMaxBytes });
    app.use(
      '/api/books',
      createBookRouter({ bookService, coverService, apiKeyAuth, coverUpload })
    );
  }
  app.use(notFound);
  app.use(createErrorHandler({ logger }));
  return app;
}

module.exports = { createApp };
