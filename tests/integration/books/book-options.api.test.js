const request = require('supertest');
const { createApp } = require('../../../src/app');
const { GENRES, LANGUAGES, STATUSES } = require('../../../src/config/book-options');
const { createTestAppConfig } = require('../../helpers/test-config');

const TEST_CONFIG = createTestAppConfig();

describe('GET /api/book-options', () => {
  const app = createApp({
    config: TEST_CONFIG,
    logger: { error: jest.fn() },
  });

  test('returns 200 with genres, languages, and statuses array', async () => {
    const response = await request(app).get('/api/book-options');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: {
        genres: [...GENRES],
        languages: [...LANGUAGES],
        statuses: [STATUSES.AVAILABLE, STATUSES.UNAVAILABLE],
      },
    });
  });
});
