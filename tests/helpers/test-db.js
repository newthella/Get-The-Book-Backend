const { loadConfig } = require('../../src/config/env');
const { createDbPool } = require('../../src/config/database');

const TEST_ENV_DEFAULTS = Object.freeze({
  NODE_ENV: 'test',
  DB_HOST: '127.0.0.1',
  DB_PORT: '3306',
  DB_USER: 'root',
  DB_PASSWORD: '',
  DB_NAME: 'get_the_book_test',
  API_KEY: 'test-api-key-minimum-32-characters-long',
});

function getTestConfig() {
  const merged = {
    ...TEST_ENV_DEFAULTS,
    ...(process.env.DB_HOST ? { DB_HOST: process.env.DB_HOST } : {}),
    ...(process.env.DB_PORT ? { DB_PORT: process.env.DB_PORT } : {}),
    ...(process.env.DB_USER ? { DB_USER: process.env.DB_USER } : {}),
    ...(process.env.DB_PASSWORD !== undefined ? { DB_PASSWORD: process.env.DB_PASSWORD } : {}),
    ...(process.env.DB_NAME ? { DB_NAME: process.env.DB_NAME } : {}),
  };

  const config = loadConfig(merged);
  if (!config.db.name.endsWith('_test')) {
    throw new Error(`Refusing to run test DB helper on non-test database: ${config.db.name}`);
  }
  return config;
}

function createTestPool() {
  return createDbPool(getTestConfig());
}

async function resetBooksTable(pool) {
  await pool.execute('TRUNCATE TABLE books');
}

module.exports = {
  getTestConfig,
  createTestPool,
  resetBooksTable,
};
