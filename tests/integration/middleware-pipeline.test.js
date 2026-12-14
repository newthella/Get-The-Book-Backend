const request = require('supertest');
const { createApp } = require('../../src/app');
const { createTestAppConfig, TEST_API_KEY } = require('../helpers/test-config');

describe('Cross-cutting middleware pipeline integration', () => {
  test('allows whitelisted CORS origin with x-api-key and omits header for disallowed origins', async () => {
    const app = createApp({
      config: createTestAppConfig({ CORS_ORIGINS: 'http://localhost:5173,https://app.example.com' }),
      logger: { error: jest.fn(), info: jest.fn() },
      bookService: {
        listBooks: jest.fn().mockResolvedValue({ items: [], meta: { page: 1, limit: 10, totalItems: 0, totalPages: 1 } }),
      },
    });

    const allowedRes = await request(app)
      .get('/api/books')
      .set('Origin', 'http://localhost:5173');
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const preflightRes = await request(app)
      .options('/api/books')
      .set('Origin', 'https://app.example.com')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,x-api-key');
    expect(preflightRes.status).toBe(204);
    expect(preflightRes.headers['access-control-allow-origin']).toBe('https://app.example.com');
    expect(preflightRes.headers['access-control-allow-headers']).toContain('x-api-key');

    const disallowedRes = await request(app)
      .get('/api/books')
      .set('Origin', 'http://evil.test');
    expect(disallowedRes.status).toBe(200);
    expect(disallowedRes.headers['access-control-allow-origin']).toBeUndefined();

    const nullOriginRes = await request(app)
      .get('/api/books')
      .set('Origin', 'null');
    expect(nullOriginRes.status).toBe(200);
    expect(nullOriginRes.headers['access-control-allow-origin']).toBeUndefined();

    const trailingSlashOriginRes = await request(app)
      .get('/api/books')
      .set('Origin', 'http://localhost:5173/');
    expect(trailingSlashOriginRes.headers['access-control-allow-origin']).toBeUndefined();

    const wrongPortOriginRes = await request(app)
      .get('/api/books')
      .set('Origin', 'http://localhost:5174');
    expect(wrongPortOriginRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('enforces rate limiter before api-key-auth (429 precedes 401) and includes Retry-After', async () => {
    const app = createApp({
      config: createTestAppConfig({ RATE_LIMIT_MAX: '2', RATE_LIMIT_WINDOW_MS: '60000' }),
      logger: { error: jest.fn(), info: jest.fn() },
      bookService: {
        listBooks: jest.fn().mockResolvedValue({ items: [], meta: { page: 1, limit: 10, totalItems: 0, totalPages: 1 } }),
      },
    });

    const first = await request(app).get('/api/books');
    expect(first.status).toBe(200);

    const second = await request(app).post('/api/books').send({});
    expect(second.status).toBe(401);

    const thirdWithoutKey = await request(app).post('/api/books').send({});
    expect(thirdWithoutKey.status).toBe(429);
    expect(thirdWithoutKey.headers['retry-after']).toBeDefined();
    expect(thirdWithoutKey.body).toEqual({
      error: {
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak permintaan. Coba lagi sebentar.',
      },
    });
  });

  test('disables request logger when NODE_ENV=test and enables it in development', async () => {
    const testLogger = { error: jest.fn(), info: jest.fn() };
    const testApp = createApp({
      config: createTestAppConfig({ NODE_ENV: 'test' }),
      logger: testLogger,
    });
    await request(testApp).get('/api/health');
    expect(testLogger.info).not.toHaveBeenCalled();

    const devLogger = { error: jest.fn(), info: jest.fn() };
    const devApp = createApp({
      config: createTestAppConfig({ NODE_ENV: 'development' }),
      logger: devLogger,
    });
    await request(devApp).get('/api/health');
    expect(devLogger.info).toHaveBeenCalledTimes(1);
  });

  test('keeps GET /api/books public while protecting POST/PUT/DELETE with x-api-key', async () => {
    const app = createApp({
      config: createTestAppConfig(),
      logger: { error: jest.fn(), info: jest.fn() },
      bookService: {
        listBooks: jest.fn().mockResolvedValue({ items: [], meta: { page: 1, limit: 10, totalItems: 0, totalPages: 1 } }),
        createBook: jest.fn(),
        updateBook: jest.fn(),
        deleteBook: jest.fn(),
      },
    });

    const getRes = await request(app).get('/api/books');
    expect(getRes.status).toBe(200);

    const postNoKey = await request(app).post('/api/books').send({});
    expect(postNoKey.status).toBe(401);

    const putNoKey = await request(app).put('/api/books/B001').send({});
    expect(putNoKey.status).toBe(401);

    const deleteNoKey = await request(app).delete('/api/books/B001');
    expect(deleteNoKey.status).toBe(401);

    const postWithKeyInvalidBody = await request(app)
      .post('/api/books')
      .set('X-API-KEY', TEST_API_KEY)
      .send({});
    expect(postWithKeyInvalidBody.status).toBe(400);
  });
});
