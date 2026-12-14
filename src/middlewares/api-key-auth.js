const { createHash, timingSafeEqual } = require('node:crypto');
const {
  AppError,
  ERROR_CODES,
  ERROR_MESSAGES,
  HTTP_STATUS,
} = require('../errors/app-error');

const API_KEY_HEADER = 'x-api-key';
const HASH_ALGORITHM = 'sha256';

function digest(value) {
  return createHash(HASH_ALGORITHM).update(value).digest();
}

function createApiKeyAuth({ apiKey }) {
  const expectedDigest = digest(apiKey);

  return function apiKeyAuth(req, res, next) {
    const provided = req.get(API_KEY_HEADER);
    if (typeof provided !== 'string' || !timingSafeEqual(digest(provided), expectedDigest)) {
      throw new AppError(
        ERROR_CODES.UNAUTHORIZED,
        HTTP_STATUS.UNAUTHORIZED,
        ERROR_MESSAGES.UNAUTHORIZED
      );
    }
    next();
  };
}

module.exports = { createApiKeyAuth };
