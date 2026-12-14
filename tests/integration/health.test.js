const express = require('express');
const request = require('supertest');
const { createApp } = require('../../src/app');
const { createHealthRouter } = require('../../src/routes/health.routes');
const { createTestPool, getTestConfig } = require('../helpers/test-db');
const { createTestAppConfig } = require('../helpers/test-config');

const TEST_CONFIG = createTestAppConfig({ BODY_LIMIT: '1kb' });

describe('GET /api/health with database check', () => {
  test('returns 200 with database up when checkDatabase succeeds against real pool', async () => {
    const pool = createTestPool();
    const app = createApp({
      config: TEST_CONFIG,
      logger: { error: jest.fn() },
      checkDatabase: async () => {
        await pool.query('SELECT 1');
      },
    });

    try {
      const response = await request(app).get('/api/health');
      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        data: { status: 'ok', database: 'up' },
      });
    } finally {
      await pool.end();
    }
  });

  test('returns 503 SERVICE_UNAVAILABLE when checkDatabase fails', async () => {
    const logger = { error: jest.fn() };
    const app = createApp({
      config: TEST_CONFIG,
      logger,
      checkDatabase: async () => {
        const err = new Error('connect ECONNREFUSED 127.0.0.1:3306');
        err.code = 'ECONNREFUSED';
        throw err;
      },
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Layanan sedang sibuk. Coba lagi.',
      },
    });
  });

  test('returns 503 SERVICE_UNAVAILABLE even when checkDatabase throws a non-Error string', async () => {
    const app = createApp({
      config: TEST_CONFIG,
      logger: { error: jest.fn() },
      checkDatabase: async () => {
        throw 'connection dropped';
      },
    });

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });

  test('createHealthRouter works with default arguments when no checkDatabase is supplied', async () => {
    const app = express();
    app.use('/api/health', createHealthRouter());

    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { status: 'ok' } });
  });

  test('test-db helper refuses non-test database names', () => {
    const originalDbName = process.env.DB_NAME;
    process.env.DB_NAME = 'get_the_book';
    try {
      expect(() => getTestConfig()).toThrow(/non-test database/);
    } finally {
      if (originalDbName === undefined) {
        delete process.env.DB_NAME;
      } else {
        process.env.DB_NAME = originalDbName;
      }
    }
  });
});
