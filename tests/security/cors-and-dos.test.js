const request = require('supertest');
const { useSecurityApp } = require('../helpers/security-app');
const { TEST_API_KEY } = require('../helpers/test-config');
const { PNG_BUFFER } = require('../fixtures/covers/samples');
const { SECURITY_LIMITS } = require('../helpers/security-payloads');

describe('CORS, bounded requests and security hunt', () => {
  const ctx = useSecurityApp();
  test.each(['https://untrusted.example', 'http://localhost:5173.attacker.example', 'null'])('does not allow foreign origin %s', async (origin) => {
    for (const method of ['get', 'options']) {
      const res = await request(ctx.app)[method]('/api/books').set('Origin', origin)
        .set('Access-Control-Request-Method', 'POST');
      expect(res.headers['access-control-allow-origin']).toBeUndefined();
      expect(res.headers['x-powered-by']).toBeUndefined();
    }
  });

  test('allows the configured origin as a positive control', async () => {
    const res = await request(ctx.app).get('/api/books').set('Origin', 'http://localhost:5173');
    expect(res.status).toBe(200);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  test('rejects 200 KB JSON without changing data', async () => {
    const before = await ctx.snapshot();
    const res = await request(ctx.app).post('/api/books').set('x-api-key', TEST_API_KEY)
      .send({ ...ctx.input, synopsis: 'x'.repeat(SECURITY_LIMITS.JSON_BYTES) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(await ctx.snapshot()).toEqual(before);
  });

  test('enforces the exact rate quota and rejects the next request', async () => {
    const before = await ctx.snapshot();
    const app = ctx.makeApp({ RATE_LIMIT_MAX: String(SECURITY_LIMITS.RATE_MAX) });
    for (let index = 0; index < SECURITY_LIMITS.RATE_MAX; index += 1) {
      const allowed = await request(app).get('/api/books');
      expect(allowed.status).toBe(200);
    }
    const blocked = await request(app).post('/api/books').set('x-api-key', TEST_API_KEY).send(ctx.input);
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe('RATE_LIMITED');
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(await ctx.snapshot()).toEqual(before);
  });

  test.each([
    ['oversized limit', 'limit=1000'],
    ['integer overflow', 'page=9007199254740992'],
    ['repeated q', 'q=one&q=two'],
    ['repeated genre', 'genre=Komedi&genre=Romantis'],
    ['negative page', 'page=-1'],
    ['fractional limit', 'limit=1.5'],
  ])('hunt rejects %s', async (_label, query) => {
    const before = await ctx.snapshot();
    const res = await request(ctx.app).get(`/api/books?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await ctx.snapshot()).toEqual(before);
  });

  test.each(['%', '_', '\\'])('hunt escapes LIKE wildcard %s', async (q) => {
    const res = await request(ctx.app).get('/api/books').query({ q });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.meta.totalItems).toBe(0);
  });

  test.each([
    ['malformed JSON', '{'],
    ['array JSON', '[]'],
    ['prototype pollution', '{"__proto__":{"polluted":true}}'],
    ['constructor assignment', '{"constructor":{"prototype":{"polluted":true}}}'],
  ])('hunt rejects %s without side effects', async (_label, body) => {
    const before = await ctx.snapshot();
    const res = await request(ctx.app).post('/api/books').set('x-api-key', TEST_API_KEY)
      .set('Content-Type', 'application/json').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect({}.polluted).toBeUndefined();
    expect(await ctx.snapshot()).toEqual(before);
  });

  test('hunt rejects multipart text fields before storing a file', async () => {
    const before = await ctx.snapshot();
    const res = await request(ctx.app).put('/api/books/B001/cover').set('x-api-key', TEST_API_KEY)
      .field('coverFile', '../../.env').attach('cover', PNG_BUFFER, 'cover.png');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('COVER_REQUIRED');
    expect(await ctx.snapshot()).toEqual(before);
  });

  test('hunt rejects empty image bytes', async () => {
    const before = await ctx.snapshot();
    const res = await request(ctx.app).put('/api/books/B001/cover').set('x-api-key', TEST_API_KEY)
      .attach('cover', Buffer.alloc(0), 'empty.png');
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('COVER_UNSUPPORTED_TYPE');
    expect(await ctx.snapshot()).toEqual(before);
  });
});
