const {
  AppError,
  ERROR_CODES,
  ERROR_MESSAGES,
  HTTP_STATUS,
} = require('../errors/app-error');

function notFound(req, res, next) {
  next(
    new AppError(
      ERROR_CODES.ROUTE_NOT_FOUND,
      HTTP_STATUS.NOT_FOUND,
      ERROR_MESSAGES.ROUTE_NOT_FOUND
    )
  );
}

module.exports = { notFound };
