jest.mock('mysql2/promise', () => ({
  createPool: jest.fn(() => ({ query: jest.fn(), end: jest.fn() })),
}));

const mysql = require('mysql2/promise');
const { createDbPool, isUnavailableError } = require('../../../src/config/database');

describe('createDbPool', () => {
  beforeEach(() => {
    mysql.createPool.mockClear();
  });

  test('creates mysql2 pool with UTC timezone and config limits', () => {
    const config = {
      db: {
        host: '127.0.0.1',
        port: 3306,
        user: 'root',
        password: '',
        name: 'get_the_book',
        connectionLimit: 10,
        queueLimit: 100,
      },
    };

    createDbPool(config);

    expect(mysql.createPool).toHaveBeenCalledWith({
      host: '127.0.0.1',
      port: 3306,
      user: 'root',
      password: '',
      database: 'get_the_book',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 100,
      timezone: 'Z',
    });
  });
});

describe('isUnavailableError', () => {
  test.each([
    { code: 'ECONNREFUSED' },
    { code: 'PROTOCOL_CONNECTION_LOST' },
    { code: 'ER_CON_COUNT_ERROR' },
    { code: 'ETIMEDOUT' },
    { code: 'ENOTFOUND' },
    { code: 'ECONNRESET' },
    new Error('Queue limit reached'),
  ])('returns true for unavailable error %p', (err) => {
    expect(isUnavailableError(err)).toBe(true);
  });

  test.each([
    null,
    undefined,
    'string-error',
    123,
    { code: 'ER_DUP_ENTRY' },
    { code: 123, message: 'other' },
    new Error('Syntax error'),
  ])('returns false for non-unavailable error %p', (err) => {
    expect(isUnavailableError(err)).toBe(false);
  });
});
