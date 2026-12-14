const request = require('supertest');
const { createApiKeyAuth } = require('../../src/middlewares/api-key-auth');
const { useSecurityApp } = require('../helpers/security-app');
const { buildBookInput } = require('../helpers/book-factory');
const { TEST_API_KEY } = require('../helpers/test-config');
const { PNG_BUFFER } = require('../fixtures/covers/samples');

describe('Unauthorized writes and mass assignment', () => {
  const ctx = useSecurityApp();
  const operations = ['create', 'update', 'delete', 'cover'];
  const invalidKeys = [
    ['missing', undefined], ['empty', ''], ['wrong', 'incorrect-key'],
    ['embedded space', `${TEST_API_KEY} extra`],
    ['nonbreaking space', `${TEST_API_KEY}\u00a0`],
    ['duplicate', `${TEST_API_KEY}, ${TEST_API_KEY}`],
  ];

  test.each(operations.flatMap((operation) =>
    invalidKeys.map(([label, key]) => [operation, label, key])))('%s rejects %s key without side effects', async (operation, _label, key) => {
    const uploaded = await request(ctx.app).put('/api/books/B001/cover')
      .set('x-api-key', TEST_API_KEY).attach('cover', PNG_BUFFER, 'existing.png');
    expect(uploaded.status).toBe(200);
    const before = await ctx.snapshot();
    const update = { ...ctx.input };
    delete update.id;
    let req;
    if (operation === 'create') req = request(ctx.app).post('/api/books').send(buildBookInput());
    if (operation === 'update') req = request(ctx.app).put('/api/books/B001').send({ ...update, title: 'Changed' });
    if (operation === 'delete') req = request(ctx.app).delete('/api/books/B001');
    if (operation === 'cover') req = request(ctx.app).put('/api/books/B001/cover').attach('cover', PNG_BUFFER, 'new.png');
    if (key !== undefined) req.set('x-api-key', key);
    const res = await req;
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(await ctx.snapshot()).toEqual(before);
  });

  test.each(['createdAt', 'updatedAt', 'coverUrl', 'coverFile'])('rejects create mass assignment of %s', async (field) => {
    const before = await ctx.snapshot();
    const res = await request(ctx.app).post('/api/books').set('x-api-key', TEST_API_KEY)
      .send(buildBookInput({ [field]: 'attacker-controlled' }));
    expect(res.status).toBe(400);
    expect(res.body.error.details).toContainEqual({ field, message: 'Field tidak diizinkan.' });
    expect(await ctx.snapshot()).toEqual(before);
  });

  test('rejects an ID replacement through PUT', async () => {
    const before = await ctx.snapshot();
    const res = await request(ctx.app).put('/api/books/B001').set('x-api-key', TEST_API_KEY)
      .send({ ...ctx.input, id: 'STOLEN' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toContainEqual({ field: 'id', message: 'Field tidak diizinkan.' });
    expect(await ctx.snapshot()).toEqual(before);
  });

  test.each([` ${TEST_API_KEY}`, `${TEST_API_KEY} `])('middleware rejects ASCII-padded keys before transport normalization (%p)', (key) => {
    const auth = createApiKeyAuth({ apiKey: TEST_API_KEY });
    expect(() => auth({ get: () => key }, {}, () => {
      throw new Error('Authentication must not succeed');
    })).toThrow(expect.objectContaining({ status: 401, code: 'UNAUTHORIZED' }));
  });

  test('HTTP normalizes surrounding ASCII header whitespace before authentication', async () => {
    const input = buildBookInput();
    const res = await request(ctx.app).post('/api/books')
      .set('x-api-key', ` ${TEST_API_KEY} `).send(input);
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBe(input.id);
    expect(await ctx.repository.findById(input.id)).toMatchObject(input);
  });
});
