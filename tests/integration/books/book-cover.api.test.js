const fs = require('node:fs/promises');
const path = require('node:path');
const request = require('supertest');
const { createApp } = require('../../../src/app');
const { createBookRepository } = require('../../../src/repositories/book.repository');
const { createBookService } = require('../../../src/services/book.service');
const { createCoverService } = require('../../../src/services/cover.service');
const { createTestPool, resetBooksTable } = require('../../helpers/test-db');
const { buildBookInput, resetBookFactory } = require('../../helpers/book-factory');
const { createTestAppConfig, TEST_API_KEY } = require('../../helpers/test-config');
const { createTempUploadDir, removeTempUploadDir } = require('../../helpers/temp-upload-dir');
const { JPEG_BUFFER, PNG_BUFFER, WEBP_BUFFER } = require('../../fixtures/covers/samples');

const FIXTURES_DIR = path.join(__dirname, '../../fixtures/covers');

describe('Book cover upload & serving integration', () => {
  let pool;
  let uploadDir;
  let app;

  beforeAll(async () => {
    pool = createTestPool();
    uploadDir = await createTempUploadDir();
    const config = {
      ...createTestAppConfig({
      COVER_MAX_BYTES: '1024',
      }),
      uploadDir,
    };
    const bookRepository = createBookRepository({ pool });
    const coverService = createCoverService({
      bookRepository,
      dir: uploadDir,
      logger: { error: jest.fn() },
    });
    const bookService = createBookService({ bookRepository, coverService });
    app = createApp({
      config,
      logger: { error: jest.fn(), info: jest.fn() },
      bookService,
      coverService,
    });
  });

  beforeEach(async () => {
    resetBookFactory();
    await resetBooksTable(pool);
    const files = await fs.readdir(uploadDir);
    await Promise.all(files.map((file) => fs.unlink(path.join(uploadDir, file))));
    await request(app)
      .post('/api/books')
      .set('x-api-key', TEST_API_KEY)
      .send(buildBookInput({ id: 'B001', isbnIssn: '979-3062-79-7' }));
  });

  afterAll(async () => {
    await pool.end();
    await removeTempUploadDir(uploadDir);
  });

  test('rejects upload without x-api-key with 401 and writes nothing', async () => {
    const res = await request(app)
      .put('/api/books/B001/cover')
      .attach('cover', JPEG_BUFFER, 'sampul.jpg');

    expect(res.status).toBe(401);
    expect(await fs.readdir(uploadDir)).toEqual([]);
  });

  test('uploads JPEG, serves it with nosniff, replaces with PNG removing old file, and supports WebP', async () => {
    const uploadJpg = await request(app)
      .put('/api/books/B001/cover')
      .set('x-api-key', TEST_API_KEY)
      .attach('cover', JPEG_BUFFER, '../../evil.jpg');

    expect(uploadJpg.status).toBe(200);
    expect(uploadJpg.body.data.coverUrl).toMatch(/^\/uploads\/covers\/[0-9a-f-]{36}\.jpg$/);

    const jpgRes = await request(app).get(uploadJpg.body.data.coverUrl);
    expect(jpgRes.status).toBe(200);
    expect(jpgRes.headers['content-type']).toMatch(/image\/jpeg/);
    expect(jpgRes.headers['x-content-type-options']).toBe('nosniff');

    const uploadPng = await request(app)
      .put('/api/books/B001/cover')
      .set('x-api-key', TEST_API_KEY)
      .attach('cover', PNG_BUFFER, 'cover.jpg');

    expect(uploadPng.status).toBe(200);
    expect(uploadPng.body.data.coverUrl).toMatch(/^\/uploads\/covers\/[0-9a-f-]{36}\.png$/);
    expect(await fs.readdir(uploadDir)).toHaveLength(1);

    const oldFileRes = await request(app).get(uploadJpg.body.data.coverUrl);
    expect(oldFileRes.status).toBe(404);

    const uploadWebp = await request(app)
      .put('/api/books/B001/cover')
      .set('x-api-key', TEST_API_KEY)
      .attach('cover', WEBP_BUFFER, 'cover.webp');

    expect(uploadWebp.status).toBe(200);
    expect(uploadWebp.body.data.coverUrl).toMatch(/\.webp$/);
  });

  test('rejects oversized file with 413 COVER_TOO_LARGE', async () => {
    const oversized = Buffer.concat([JPEG_BUFFER, Buffer.alloc(1025)]);
    const res = await request(app)
      .put('/api/books/B001/cover')
      .set('x-api-key', TEST_API_KEY)
      .attach('cover', oversized, 'big.jpg');

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('COVER_TOO_LARGE');
  });

  test('rejects missing file, wrong field name, and multiple files with 400 COVER_REQUIRED', async () => {
    const missing = await request(app)
      .put('/api/books/B001/cover')
      .set('x-api-key', TEST_API_KEY);
    expect(missing.status).toBe(400);
    expect(missing.body.error.code).toBe('COVER_REQUIRED');

    const wrongField = await request(app)
      .put('/api/books/B001/cover')
      .set('x-api-key', TEST_API_KEY)
      .attach('image', JPEG_BUFFER, 'sampul.jpg');
    expect(wrongField.status).toBe(400);
    expect(wrongField.body.error.code).toBe('COVER_REQUIRED');

    const twoFiles = await request(app)
      .put('/api/books/B001/cover')
      .set('x-api-key', TEST_API_KEY)
      .attach('cover', JPEG_BUFFER, 'a.jpg')
      .attach('cover', PNG_BUFFER, 'b.png');
    expect(twoFiles.status).toBe(400);
    expect(twoFiles.body.error.code).toBe('COVER_REQUIRED');
  });

  test('rejects fake.png (HTML), vector.svg, and script.png.exe with 415 COVER_UNSUPPORTED_TYPE', async () => {
    for (const fixtureName of ['fake.png', 'vector.svg', 'script.png.exe']) {
      const res = await request(app)
        .put('/api/books/B001/cover')
        .set('x-api-key', TEST_API_KEY)
        .attach('cover', path.join(FIXTURES_DIR, fixtureName));
      expect(res.status).toBe(415);
      expect(res.body.error.code).toBe('COVER_UNSUPPORTED_TYPE');
    }
    expect(await fs.readdir(uploadDir)).toEqual([]);
  });

  test('DELETE /api/books/:id also deletes cover file from disk', async () => {
    const uploaded = await request(app)
      .put('/api/books/B001/cover')
      .set('x-api-key', TEST_API_KEY)
      .attach('cover', JPEG_BUFFER, 'sampul.jpg');
    expect(uploaded.status).toBe(200);
    expect(await fs.readdir(uploadDir)).toHaveLength(1);

    const deleted = await request(app)
      .delete('/api/books/B001')
      .set('x-api-key', TEST_API_KEY);
    expect(deleted.status).toBe(204);
    expect(await fs.readdir(uploadDir)).toEqual([]);
  });

  test('blocks path traversal on static cover route with 404', async () => {
    const res = await request(app).get('/uploads/covers/..%2F.env');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
