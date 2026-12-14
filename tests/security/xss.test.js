const request = require('supertest');
const { useSecurityApp } = require('../helpers/security-app');
const { buildBookInput } = require('../helpers/book-factory');
const { TEST_API_KEY } = require('../helpers/test-config');
const { XSS_PAYLOADS } = require('../helpers/security-payloads');

describe('XSS remains literal JSON data', () => {
  const ctx = useSecurityApp();
  test.each(XSS_PAYLOADS)('returns %s as JSON on create, update, list and detail', async (payload) => {
    const input = buildBookInput({ title: payload, synopsis: payload });
    const created = await request(ctx.app).post('/api/books').set('x-api-key', TEST_API_KEY).send(input);
    expect(created.status).toBe(201);
    const { id, ...update } = input;
    const updated = await request(ctx.app).put(`/api/books/${id}`).set('x-api-key', TEST_API_KEY).send(update);
    expect(updated.status).toBe(200);
    const detail = await request(ctx.app).get(`/api/books/${id}`);
    expect(detail.status).toBe(200);
    for (const res of [created, updated, detail]) {
      expect(res.headers['content-type']).toMatch(/^application\/json\b/);
      expect(res.body.data).toMatchObject({ title: payload, synopsis: payload });
    }
    const listed = await request(ctx.app).get('/api/books').query({ q: payload });
    expect(listed.status).toBe(200);
    expect(listed.headers['content-type']).toMatch(/^application\/json\b/);
    expect(listed.body.data).toHaveLength(1);
    expect(listed.body.data[0]).toMatchObject({ id, title: payload, synopsis: payload });
    expect(await ctx.repository.findById(id)).toMatchObject({ title: payload, synopsis: payload });
  });
});
