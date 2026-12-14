const { performance } = require('node:perf_hooks');
const request = require('supertest');
const { useSecurityApp } = require('../helpers/security-app');
const { buildBookInput } = require('../helpers/book-factory');
const { TEST_API_KEY } = require('../helpers/test-config');
const { SQL_INJECTION_PAYLOADS, TEXT_FIELDS, SECURITY_LIMITS } = require('../helpers/security-payloads');

describe('SQL injection across every text entrypoint', () => {
  const ctx = useSecurityApp();

  test.each(SQL_INJECTION_PAYLOADS)('matches q literally without executing %s', async (payload) => {
    const before = await ctx.snapshot();
    const start = performance.now();
    const empty = await request(ctx.app).get('/api/books').query({ q: payload });
    expect(performance.now() - start).toBeLessThan(SECURITY_LIMITS.SLEEP_RESPONSE_MS);
    expect(empty.status).toBe(200);
    expect(empty.body.data).toEqual([]);
    expect(empty.body.meta.totalItems).toBe(0);
    expect(await ctx.snapshot()).toEqual(before);
    const input = buildBookInput({ title: payload });
    const created = await request(ctx.app).post('/api/books').set('x-api-key', TEST_API_KEY).send(input);
    expect(created.status).toBe(201);
    const found = await request(ctx.app).get('/api/books').query({ q: payload });
    expect(found.status).toBe(200);
    expect(found.body.data.map((book) => book.id)).toEqual([input.id]);
    expect(found.body.meta.totalItems).toBe(1);
    expect((await ctx.snapshot()).rows).toHaveLength(before.rows.length + 1);
    expect(ctx.errors).toEqual([]);
  });

  test.each(SQL_INJECTION_PAYLOADS.flatMap((payload) =>
    ['genre', 'id', 'page', 'limit'].map((field) => [field, payload])))('rejects %s payload %s', async (field, payload) => {
    const before = await ctx.snapshot();
    const req = field === 'id'
      ? request(ctx.app).get(`/api/books/${encodeURIComponent(payload)}`)
      : request(ctx.app).get('/api/books').query({ [field]: payload });
    const res = await req;
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(await ctx.snapshot()).toEqual(before);
    expect(ctx.errors).toEqual([]);
  });

  test.each(SQL_INJECTION_PAYLOADS.flatMap((payload) =>
    TEXT_FIELDS.map((field) => [field, payload])))('persists %s as literal text: %s', async (field, payload) => {
    const input = buildBookInput({ [field]: payload });
    const start = performance.now();
    const created = await request(ctx.app).post('/api/books').set('x-api-key', TEST_API_KEY).send(input);
    expect(performance.now() - start).toBeLessThan(SECURITY_LIMITS.SLEEP_RESPONSE_MS);
    expect(created.status).toBe(201);
    expect(created.body.data[field]).toBe(payload);
    expect((await ctx.repository.findById(input.id))[field]).toBe(payload);
    const { id, ...update } = input;
    const updated = await request(ctx.app).put(`/api/books/${id}`).set('x-api-key', TEST_API_KEY).send(update);
    expect(updated.status).toBe(200);
    expect(updated.body.data[field]).toBe(payload);
    const fetched = await request(ctx.app).get(`/api/books/${id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.data[field]).toBe(payload);
    expect((await ctx.snapshot()).rows).toHaveLength(2);
    expect(ctx.errors).toEqual([]);
  });
});
