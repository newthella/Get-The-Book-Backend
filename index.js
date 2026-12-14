const fs = require('node:fs');
const path = require('node:path');
const { loadConfig } = require('./src/config/env');
const { createDbPool } = require('./src/config/database');
const { createBookRepository } = require('./src/repositories/book.repository');
const { createBookService } = require('./src/services/book.service');
const { createCoverService } = require('./src/services/cover.service');
const { createApp } = require('./src/app');

function startServer() {
  const config = loadConfig(process.env);
  const uploadDirPath = path.resolve(config.uploadDir);
  fs.mkdirSync(uploadDirPath, { recursive: true });

  const pool = createDbPool(config);
  const bookRepository = createBookRepository({ pool });
  const coverService = createCoverService({
    bookRepository,
    dir: uploadDirPath,
    logger: console,
  });
  const bookService = createBookService({ bookRepository, coverService });
  const app = createApp({
    config,
    logger: console,
    bookService,
    coverService,
    checkDatabase: () => pool.query('SELECT 1'),
  });

  const server = app.listen(config.port, () => {
    console.log(`Server aktif di http://localhost:${config.port}`);
  });

  let isShuttingDown = false;
  function shutdown() {
    if (isShuttingDown) {
      return;
    }
    isShuttingDown = true;
    server.close(async () => {
      try {
        await pool.end();
        process.exit(0);
      } catch (err) {
        console.error('Error closing database pool', err);
        process.exit(1);
      }
    });
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
  return server;
}

startServer();
