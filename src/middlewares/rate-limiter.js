const rateLimit = require('express-rate-limit');
const {
  AppError,
  ERROR_CODES,
  ERROR_MESSAGES,
  HTTP_STATUS,
} = require('../errors/app-error');

const STANDARD_HEADERS_VERSION = 'draft-7';

function createRateLimiter({ windowMs, max }) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: STANDARD_HEADERS_VERSION,
    legacyHeaders: false,
    handler(req, res, next) {
      next(
        new AppError(
          ERROR_CODES.RATE_LIMITED,
          HTTP_STATUS.TOO_MANY_REQUESTS,
          ERROR_MESSAGES.RATE_LIMITED
        )
      );
    },
  });
}

module.exports = { createRateLimiter };
