const request = require('supertest');
const { createApp } = require('../../src/app');
const { createBookService } = require('../../src/services/book.service');
const { createTestAppConfig, TEST_API_KEY } = require('../helpers/test-config');
const { buildBookInput } = require('../helpers/book-factory');
const { useSecurityApp } = require('../helpers/security-app');

describe('Information leakage', () => {
  const ctx = useSecurityApp();
  test('redacts a real MySQL failure while retaining server diagnostics', async () => {
    const before = await ctx.snapshot();
    const bookService = createBookService({
      bookRepository: ctx.repository,
      clock: () => 'invalid-date-security-probe',
    });
    const app = createApp({
      config: { ...createTestAppConfig(), uploadDir: ctx.uploadDir },
      bookService, coverService: ctx.coverService, logger: ctx.logger,
    });
    const res = await request(app).post('/api/books').set('x-api-key', TEST_API_KEY)
      .send(buildBookInput());
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: {
      code: 'INTERNAL_ERROR', message: 'Terjadi kesalahan pada server.',
    } });
    expect(res.headers['content-type']).toMatch(/^application\/json\b/);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.text).not.toMatch(/stack|SELECT|INSERT|mysql|sqlMessage|invalid-date-security-probe/i);
    expect(ctx.errors).toHaveLength(1);
    expect(ctx.errors[0][1].error).toMatch(/Incorrect datetime value/);
    expect(await ctx.snapshot()).toEqual(before);
  });

  test.each(['/api/books', '/api/books/B001', '/api/book-options', '/missing'])('omits framework headers on %s', async (url) => {
    const res = await request(ctx.app).get(url);
    expect(res.status).toBe(url === '/missing' ? 404 : 200);
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['content-type']).toMatch(/^application\/json\b/);
  });
});
