const request = require('supertest');
const { createApp } = require('../../src/app');
const { createTestAppConfig } = require('../helpers/test-config');

const TEST_CONFIG = createTestAppConfig({ BODY_LIMIT: '1kb' });

describe('App foundation integration', () => {
  const logger = { error: jest.fn() };
  const app = createApp({ config: TEST_CONFIG, logger });

  test('GET /api/health returns 200 ok and hides X-Powered-By', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { status: 'ok' } });
    expect(response.headers['x-powered-by']).toBeUndefined();
  });

  test('unknown route returns 404 ROUTE_NOT_FOUND', async () => {
    const response = await request(app).get('/api/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Alamat tidak ditemukan.',
      },
    });
  });

  test('malformed JSON returns 400 VALIDATION_ERROR', async () => {
    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send('{"broken":');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('payload exceeding BODY_LIMIT returns 413 PAYLOAD_TOO_LARGE', async () => {
    const oversizedPayload = JSON.stringify({ data: 'x'.repeat(2048) });
    const response = await request(app)
      .post('/api/health')
      .set('Content-Type', 'application/json')
      .send(oversizedPayload);

    expect(response.status).toBe(413);
    expect(response.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  test('payload at exact 1kb BODY_LIMIT passes body parser to 404', async () => {
    const prefix = '{"d":"';
    const suffix = '"}';
    const exactPayload = `${prefix}${'x'.repeat(1024 - prefix.length - suffix.length)}${suffix}`;
    const response = await request(app)
      .post('/api/does-not-exist')
      .set('Content-Type', 'application/json')
      .send(exactPayload);

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  test('HEAD and PATCH to unknown route return 404 and OPTIONS is handled by CORS with 204', async () => {
    const headRes = await request(app).head('/api/unknown-head');
    const patchRes = await request(app).patch('/api/unknown-patch');
    const optionsRes = await request(app).options('/api/unknown-options');

    expect(headRes.status).toBe(404);
    expect(patchRes.status).toBe(404);
    expect(patchRes.body.error.code).toBe('ROUTE_NOT_FOUND');
    expect(optionsRes.status).toBe(204);
  });

  test('unicode and encoded null byte path returns 404 ROUTE_NOT_FOUND', async () => {
    const response = await request(app).get('/api/buku-%F0%9F%93%9A%00');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });

  test('JSON array body passes parser and hits 404 on unknown route', async () => {
    const response = await request(app)
      .post('/api/unknown-array')
      .set('Content-Type', 'application/json')
      .send('[1, 2, 3]');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
