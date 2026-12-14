const fs = require('node:fs/promises');
const path = require('node:path');
const request = require('supertest');
const { createApp } = require('../../src/app');
const { createBookRepository } = require('../../src/repositories/book.repository');
const { createBookService } = require('../../src/services/book.service');
const { createCoverService } = require('../../src/services/cover.service');
const { createTestPool, resetBooksTable } = require('./test-db');
const { createTestAppConfig, TEST_API_KEY } = require('./test-config');
const { buildBookInput, resetBookFactory } = require('./book-factory');
const { createTempUploadDir, removeTempUploadDir } = require('./temp-upload-dir');

function useSecurityApp() {
  const context = {};
  beforeAll(async () => {
    context.pool = createTestPool();
    context.uploadDir = await createTempUploadDir();
    context.repository = createBookRepository({ pool: context.pool });
    context.coverService = createCoverService({
      bookRepository: context.repository, dir: context.uploadDir,
    });
    context.bookService = createBookService({
      bookRepository: context.repository, coverService: context.coverService,
    });
    context.makeApp = (overrides = {}) => createApp({
      config: { ...createTestAppConfig(overrides), uploadDir: context.uploadDir },
      bookService: context.bookService,
      coverService: context.coverService,
      logger: context.logger,
    });
    context.snapshot = async () => {
      const [rows] = await context.pool.execute('SELECT * FROM books ORDER BY id');
      const names = (await fs.readdir(context.uploadDir)).sort();
      const files = await Promise.all(names.map(async (name) => ({
        name, bytes: await fs.readFile(path.join(context.uploadDir, name)),
      })));
      return { rows, files };
    };
  });
  beforeEach(async () => {
    await resetBooksTable(context.pool);
    resetBookFactory();
    for (const name of await fs.readdir(context.uploadDir)) {
      await fs.unlink(path.join(context.uploadDir, name));
    }
    context.errors = [];
    context.logger = { error: (...args) => context.errors.push(args) };
    context.app = context.makeApp();
    context.input = buildBookInput({ id: 'B001' });
    const seeded = await request(context.app).post('/api/books')
      .set('x-api-key', TEST_API_KEY).send(context.input);
    expect(seeded.status).toBe(201);
  });
  afterAll(async () => {
    await context.pool.end();
    await removeTempUploadDir(context.uploadDir);
  });
  return context;
}

module.exports = { useSecurityApp };
