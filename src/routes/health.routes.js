const express = require('express');
const {
  AppError,
  ERROR_CODES,
  ERROR_MESSAGES,
  HTTP_STATUS,
} = require('../errors/app-error');

function createHealthRouter({ checkDatabase } = {}) {
  const router = express.Router();

  router.get('/', async (req, res) => {
    if (!checkDatabase) {
      return res.status(HTTP_STATUS.OK).json({ data: { status: 'ok' } });
    }

    try {
      await checkDatabase();
      return res.status(HTTP_STATUS.OK).json({
        data: { status: 'ok', database: 'up' },
      });
    } catch {
      throw new AppError(
        ERROR_CODES.SERVICE_UNAVAILABLE,
        HTTP_STATUS.SERVICE_UNAVAILABLE,
        ERROR_MESSAGES.SERVICE_UNAVAILABLE
      );
    }
  });

  return router;
}

module.exports = { createHealthRouter };
