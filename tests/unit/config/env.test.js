const { loadConfig } = require('../../../src/config/env');

const VALID_API_KEY = 'a'.repeat(32);

function createValidEnv(overrides = {}) {
  return {
    DB_HOST: '127.0.0.1',
    DB_USER: 'root',
    DB_NAME: 'get_the_book',
    API_KEY: VALID_API_KEY,
    ...overrides,
  };
}

describe('loadConfig', () => {
  test('loads defaults when only required variables are provided', () => {
    const config = loadConfig(createValidEnv());

    expect(config).toEqual({
      nodeEnv: 'development',
      port: 3000,
      db: {
        host: '127.0.0.1',
        port: 3306,
        user: 'root',
        password: '',
        name: 'get_the_book',
        connectionLimit: 10,
        queueLimit: 100,
      },
      apiKey: VALID_API_KEY,
      corsOrigins: ['http://localhost:5173'],
      rateLimitWindowMs: 60000,
      rateLimitMax: 300,
      bodyLimit: '100kb',
      uploadDir: 'uploads/covers',
      coverMaxBytes: 2097152,
    });
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.db)).toBe(true);
    expect(Object.isFrozen(config.corsOrigins)).toBe(true);
  });

  test('parses explicit valid values and boundary values', () => {
    const config = loadConfig(
      createValidEnv({
        NODE_ENV: 'production',
        PORT: '65535',
        DB_PORT: '1',
        DB_PASSWORD: 'secret-password',
        DB_CONNECTION_LIMIT: '100',
        DB_QUEUE_LIMIT: '1',
        CORS_ORIGINS: 'http://localhost:5173, https://example.com',
        RATE_LIMIT_WINDOW_MS: '1000',
        RATE_LIMIT_MAX: '1',
        BODY_LIMIT: '2mb',
        UPLOAD_DIR: 'tmp/covers',
        COVER_MAX_BYTES: '10485760',
      })
    );

    expect(config.nodeEnv).toBe('production');
    expect(config.port).toBe(65535);
    expect(config.db.port).toBe(1);
    expect(config.db.password).toBe('secret-password');
    expect(config.db.connectionLimit).toBe(100);
    expect(config.db.queueLimit).toBe(1);
    expect(config.corsOrigins).toEqual(['http://localhost:5173', 'https://example.com']);
    expect(config.rateLimitWindowMs).toBe(1000);
    expect(config.rateLimitMax).toBe(1);
    expect(config.bodyLimit).toBe('2mb');
    expect(config.uploadDir).toBe('tmp/covers');
    expect(config.coverMaxBytes).toBe(10485760);
  });

  test('defaults CORS_ORIGINS when empty string is provided', () => {
    const config = loadConfig(createValidEnv({ CORS_ORIGINS: '   ' }));
    expect(config.corsOrigins).toEqual(['http://localhost:5173']);
  });

  test.each([
    ['DB_HOST', { DB_HOST: '' }],
    ['DB_HOST', { DB_HOST: undefined }],
    ['DB_USER', { DB_USER: '   ' }],
    ['DB_NAME', { DB_NAME: undefined }],
    ['DB_NAME', { DB_NAME: 'a;b' }],
    ['DB_NAME', { DB_NAME: 'bad-name' }],
    ['API_KEY', { API_KEY: undefined }],
    ['API_KEY', { API_KEY: 'a'.repeat(31) }],
    ['NODE_ENV', { NODE_ENV: 'staging' }],
    ['PORT', { PORT: '0' }],
    ['PORT', { PORT: '-1' }],
    ['PORT', { PORT: '65536' }],
    ['PORT', { PORT: '3000abc' }],
    ['PORT', { PORT: 'abc' }],
    ['DB_PORT', { DB_PORT: '0' }],
    ['DB_PORT', { DB_PORT: '65536' }],
    ['DB_CONNECTION_LIMIT', { DB_CONNECTION_LIMIT: '0' }],
    ['DB_CONNECTION_LIMIT', { DB_CONNECTION_LIMIT: '101' }],
    ['DB_QUEUE_LIMIT', { DB_QUEUE_LIMIT: '0' }],
    ['CORS_ORIGINS', { CORS_ORIGINS: 'not-a-url' }],
    ['CORS_ORIGINS', { CORS_ORIGINS: 'ftp://example.com' }],
    ['RATE_LIMIT_WINDOW_MS', { RATE_LIMIT_WINDOW_MS: '999' }],
    ['RATE_LIMIT_MAX', { RATE_LIMIT_MAX: '0' }],
    ['BODY_LIMIT', { BODY_LIMIT: 'invalid' }],
    ['BODY_LIMIT', { BODY_LIMIT: '0kb' }],
    ['BODY_LIMIT', { BODY_LIMIT: '0b' }],
    ['UPLOAD_DIR', { UPLOAD_DIR: '../covers' }],
    ['UPLOAD_DIR', { UPLOAD_DIR: 'a/../b' }],
    ['UPLOAD_DIR', { UPLOAD_DIR: '/var/covers' }],
    ['API_KEY', { API_KEY: ` ${'a'.repeat(30)} ` }],
    ['COVER_MAX_BYTES', { COVER_MAX_BYTES: '0' }],
    ['COVER_MAX_BYTES', { COVER_MAX_BYTES: '10485761' }],
  ])('throws error mentioning %s without leaking value on invalid input', (key, override) => {
    const env = createValidEnv(override);
    let caught;
    try {
      loadConfig(env);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(Error);
    expect(caught.message).toContain(key);
    const rawValue = override[key];
    if (rawValue && rawValue.length >= 4) {
      expect(caught.message).not.toContain(rawValue);
    }
  });

  test('requires non-empty DB_PASSWORD in production without leaking secrets', () => {
    expect(() =>
      loadConfig(createValidEnv({ NODE_ENV: 'production', DB_PASSWORD: '' }))
    ).toThrow(/DB_PASSWORD/);
  });

  test('throws when source is missing or not an object', () => {
    expect(() => loadConfig()).toThrow();
  });
});
