const {
  AppError,
  ERROR_CODES,
  ERROR_MESSAGES,
  HTTP_STATUS,
} = require('../errors/app-error');

const PARSE_ERROR_TYPE = 'entity.parse.failed';
const TOO_LARGE_ERROR_TYPE = 'entity.too.large';

function toAppError(err) {
  if (err instanceof AppError) {
    return err;
  }
  if (err && err.type === PARSE_ERROR_TYPE) {
    return new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      HTTP_STATUS.BAD_REQUEST,
      ERROR_MESSAGES.INVALID_JSON
    );
  }
  if (err && err.type === TOO_LARGE_ERROR_TYPE) {
    return new AppError(
      ERROR_CODES.PAYLOAD_TOO_LARGE,
      HTTP_STATUS.PAYLOAD_TOO_LARGE,
      ERROR_MESSAGES.PAYLOAD_TOO_LARGE
    );
  }
  return null;
}

function createErrorHandler({ logger = console } = {}) {
  return function errorHandler(err, req, res, _next) {
    const appError = toAppError(err);
    if (appError) {
      const errorPayload = {
        code: appError.code,
        message: appError.message,
      };
      if (Array.isArray(appError.details) && appError.details.length > 0) {
        errorPayload.details = appError.details;
      }
      return res.status(appError.status).json({ error: errorPayload });
    }

    logger.error('Unhandled server error', {
      method: req.method,
      path: req.originalUrl,
      error: err instanceof Error ? err.stack || err.message : String(err),
    });

    return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
      error: {
        code: ERROR_CODES.INTERNAL_ERROR,
        message: ERROR_MESSAGES.INTERNAL_ERROR,
      },
    });
  };
}

module.exports = { createErrorHandler };
