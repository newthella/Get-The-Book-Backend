const { loadConfig } = require('../../src/config/env');

const TEST_API_KEY = 'test-api-key-minimum-32-characters-long';

function createTestAppConfig(overrides = {}) {
  return loadConfig({
    NODE_ENV: 'test',
    DB_HOST: '127.0.0.1',
    DB_PORT: '3306',
    DB_USER: 'root',
    DB_PASSWORD: '',
    DB_NAME: 'get_the_book_test',
    API_KEY: TEST_API_KEY,
    CORS_ORIGINS: 'http://localhost:5173',
    RATE_LIMIT_WINDOW_MS: '60000',
    RATE_LIMIT_MAX: '300',
    BODY_LIMIT: '100kb',
    ...overrides,
  });
}

module.exports = {
  TEST_API_KEY,
  createTestAppConfig,
};
