const path = require('node:path');

const ALLOWED_NODE_ENVS = new Set(['development', 'test', 'production']);
const DB_NAME_PATTERN = /^[A-Za-z0-9_]+$/;
const INTEGER_PATTERN = /^-?\d+$/;
const BODY_LIMIT_PATTERN = /^(\d+(?:\.\d+)?)(b|kb|mb|gb)?$/i;

const DEFAULTS = Object.freeze({
  NODE_ENV: 'development',
  PORT: 3000,
  DB_PORT: 3306,
  DB_PASSWORD: '',
  DB_CONNECTION_LIMIT: 10,
  DB_QUEUE_LIMIT: 100,
  CORS_ORIGINS: 'http://localhost:5173',
  RATE_LIMIT_WINDOW_MS: 60000,
  RATE_LIMIT_MAX: 300,
  BODY_LIMIT: '100kb',
  UPLOAD_DIR: 'uploads/covers',
  COVER_MAX_BYTES: 2097152,
});

const LIMITS = Object.freeze({
  MIN_PORT: 1,
  MAX_PORT: 65535,
  MIN_DB_CONNECTION_LIMIT: 1,
  MAX_DB_CONNECTION_LIMIT: 100,
  MIN_DB_QUEUE_LIMIT: 1,
  MIN_API_KEY_LENGTH: 32,
  MIN_RATE_LIMIT_WINDOW_MS: 1000,
  MIN_RATE_LIMIT_MAX: 1,
  MIN_COVER_MAX_BYTES: 1,
  MAX_COVER_MAX_BYTES: 10485760,
});

function createConfigError(key, reason) {
  return new Error(`[Configuration Error] Invalid environment variable ${key}: ${reason}`);
}

function getOptionalString(source, key, defaultValue) {
  const raw = source[key];
  if (raw === undefined || String(raw).trim() === '') {
    return defaultValue;
  }
  return String(raw).trim();
}

function getRequiredString(source, key) {
  const raw = source[key];
  if (raw === undefined || String(raw).trim() === '') {
    throw createConfigError(key, 'value is required');
  }
  return String(raw).trim();
}

function getBoundedInteger(source, key, defaultValue, min, max = Number.MAX_SAFE_INTEGER) {
  const raw = source[key];
  if (raw === undefined || String(raw).trim() === '') {
    return defaultValue;
  }
  const trimmed = String(raw).trim();
  if (!INTEGER_PATTERN.test(trimmed)) {
    throw createConfigError(key, 'must be an integer');
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw createConfigError(key, `must be between ${min} and ${max}`);
  }
  return parsed;
}

function parseNodeEnv(source) {
  const value = getOptionalString(source, 'NODE_ENV', DEFAULTS.NODE_ENV);
  if (!ALLOWED_NODE_ENVS.has(value)) {
    throw createConfigError('NODE_ENV', 'must be development, test, or production');
  }
  return value;
}

function parseDbPassword(source, nodeEnv) {
  const raw = source.DB_PASSWORD;
  const password = raw === undefined ? DEFAULTS.DB_PASSWORD : String(raw);
  if (nodeEnv === 'production' && password.trim() === '') {
    throw createConfigError('DB_PASSWORD', 'cannot be empty in production');
  }
  return password;
}

function parseDbName(source) {
  const dbName = getRequiredString(source, 'DB_NAME');
  if (!DB_NAME_PATTERN.test(dbName)) {
    throw createConfigError('DB_NAME', 'must contain only letters, numbers, and underscores');
  }
  return dbName;
}

function parseApiKey(source) {
  const apiKey = getRequiredString(source, 'API_KEY');
  if (apiKey.length < LIMITS.MIN_API_KEY_LENGTH) {
    throw createConfigError('API_KEY', `must be at least ${LIMITS.MIN_API_KEY_LENGTH} characters`);
  }
  return apiKey;
}

function parseCorsOrigins(source) {
  const raw = getOptionalString(source, 'CORS_ORIGINS', DEFAULTS.CORS_ORIGINS);
  const origins = raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);

  for (const origin of origins) {
    let parsedUrl;
    try {
      parsedUrl = new URL(origin);
    } catch {
      throw createConfigError('CORS_ORIGINS', 'contains an invalid URL');
    }
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      throw createConfigError('CORS_ORIGINS', 'only http and https origins are allowed');
    }
  }
  return Object.freeze(origins);
}

function parseBodyLimit(source) {
  const limit = getOptionalString(source, 'BODY_LIMIT', DEFAULTS.BODY_LIMIT);
  const match = BODY_LIMIT_PATTERN.exec(limit);
  if (!match || Number(match[1]) <= 0) {
    throw createConfigError('BODY_LIMIT', 'must be a valid positive size format');
  }
  return limit;
}

function parseUploadDir(source) {
  const uploadDir = getOptionalString(source, 'UPLOAD_DIR', DEFAULTS.UPLOAD_DIR);
  if (path.isAbsolute(uploadDir) || uploadDir.split(/[\\/]/).includes('..')) {
    throw createConfigError('UPLOAD_DIR', 'must be a relative path without parent traversal');
  }
  return uploadDir;
}

function loadConfig(source) {
  if (!source || typeof source !== 'object') {
    throw new Error('[Configuration Error] Environment source object is required');
  }

  const nodeEnv = parseNodeEnv(source);
  const db = Object.freeze({
    host: getRequiredString(source, 'DB_HOST'),
    port: getBoundedInteger(source, 'DB_PORT', DEFAULTS.DB_PORT, LIMITS.MIN_PORT, LIMITS.MAX_PORT),
    user: getRequiredString(source, 'DB_USER'),
    password: parseDbPassword(source, nodeEnv),
    name: parseDbName(source),
    connectionLimit: getBoundedInteger(
      source,
      'DB_CONNECTION_LIMIT',
      DEFAULTS.DB_CONNECTION_LIMIT,
      LIMITS.MIN_DB_CONNECTION_LIMIT,
      LIMITS.MAX_DB_CONNECTION_LIMIT
    ),
    queueLimit: getBoundedInteger(
      source,
      'DB_QUEUE_LIMIT',
      DEFAULTS.DB_QUEUE_LIMIT,
      LIMITS.MIN_DB_QUEUE_LIMIT
    ),
  });

  return Object.freeze({
    nodeEnv,
    port: getBoundedInteger(source, 'PORT', DEFAULTS.PORT, LIMITS.MIN_PORT, LIMITS.MAX_PORT),
    db,
    apiKey: parseApiKey(source),
    corsOrigins: parseCorsOrigins(source),
    rateLimitWindowMs: getBoundedInteger(
      source,
      'RATE_LIMIT_WINDOW_MS',
      DEFAULTS.RATE_LIMIT_WINDOW_MS,
      LIMITS.MIN_RATE_LIMIT_WINDOW_MS
    ),
    rateLimitMax: getBoundedInteger(
      source,
      'RATE_LIMIT_MAX',
      DEFAULTS.RATE_LIMIT_MAX,
      LIMITS.MIN_RATE_LIMIT_MAX
    ),
    bodyLimit: parseBodyLimit(source),
    uploadDir: parseUploadDir(source),
    coverMaxBytes: getBoundedInteger(
      source,
      'COVER_MAX_BYTES',
      DEFAULTS.COVER_MAX_BYTES,
      LIMITS.MIN_COVER_MAX_BYTES,
      LIMITS.MAX_COVER_MAX_BYTES
    ),
  });
}

module.exports = { loadConfig };
