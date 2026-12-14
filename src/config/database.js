const mysql = require('mysql2/promise');

const UTC_TIMEZONE = 'Z';
const QUEUE_LIMIT_MESSAGE = 'Queue limit reached';

const UNAVAILABLE_ERROR_CODES = new Set([
  'ECONNREFUSED',
  'PROTOCOL_CONNECTION_LOST',
  'ER_CON_COUNT_ERROR',
  'ETIMEDOUT',
  'ENOTFOUND',
  'ECONNRESET',
]);

function createDbPool(config) {
  return mysql.createPool({
    host: config.db.host,
    port: config.db.port,
    user: config.db.user,
    password: config.db.password,
    database: config.db.name,
    waitForConnections: true,
    connectionLimit: config.db.connectionLimit,
    queueLimit: config.db.queueLimit,
    timezone: UTC_TIMEZONE,
  });
}

function isUnavailableError(err) {
  if (!err || typeof err !== 'object') {
    return false;
  }
  if (typeof err.code === 'string' && UNAVAILABLE_ERROR_CODES.has(err.code)) {
    return true;
  }
  if (typeof err.message === 'string' && err.message.includes(QUEUE_LIMIT_MESSAGE)) {
    return true;
  }
  return false;
}

module.exports = {
  createDbPool,
  isUnavailableError,
};
