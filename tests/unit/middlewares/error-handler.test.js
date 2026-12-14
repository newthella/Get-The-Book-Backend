const { AppError, ERROR_CODES, HTTP_STATUS } = require('../../../src/errors/app-error');
const { createErrorHandler } = require('../../../src/middlewares/error-handler');

function createMockRes() {
  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe('createErrorHandler', () => {
  test('maps AppError without details to uniform error response', () => {
    const logger = { error: jest.fn() };
    const handler = createErrorHandler({ logger });
    const req = { method: 'GET', originalUrl: '/api/missing' };
    const res = createMockRes();
    const err = new AppError(
      ERROR_CODES.ROUTE_NOT_FOUND,
      HTTP_STATUS.NOT_FOUND,
      'Alamat tidak ditemukan.'
    );

    handler(err, req, res, jest.fn());

    expect(res.statusCode).toBe(404);
    expect(res.body).toEqual({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Alamat tidak ditemukan.',
      },
    });
    expect(logger.error).not.toHaveBeenCalled();
  });

  test('includes details when AppError has details array', () => {
    const logger = { error: jest.fn() };
    const handler = createErrorHandler({ logger });
    const res = createMockRes();
    const details = [{ field: 'title', message: 'Judul buku wajib diisi.' }];
    const err = new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      HTTP_STATUS.BAD_REQUEST,
      'Data buku belum valid.',
      details
    );

    handler(err, { method: 'POST', originalUrl: '/api/books' }, res, jest.fn());

    expect(res.statusCode).toBe(400);
    expect(res.body).toEqual({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Data buku belum valid.',
        details,
      },
    });
  });

  test('maps entity.parse.failed to 400 VALIDATION_ERROR', () => {
    const logger = { error: jest.fn() };
    const handler = createErrorHandler({ logger });
    const res = createMockRes();
    const err = Object.assign(new SyntaxError('Unexpected token'), {
      type: 'entity.parse.failed',
      status: 400,
    });

    handler(err, { method: 'POST', originalUrl: '/api/books' }, res, jest.fn());

    expect(res.statusCode).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(logger.error).not.toHaveBeenCalled();
  });

  test('maps entity.too.large to 413 PAYLOAD_TOO_LARGE', () => {
    const logger = { error: jest.fn() };
    const handler = createErrorHandler({ logger });
    const res = createMockRes();
    const err = Object.assign(new Error('request entity too large'), {
      type: 'entity.too.large',
      status: 413,
    });

    handler(err, { method: 'POST', originalUrl: '/api/books' }, res, jest.fn());

    expect(res.statusCode).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
    expect(logger.error).not.toHaveBeenCalled();
  });

  test('maps unexpected Error to 500 INTERNAL_ERROR without leaking stack or message', () => {
    const logger = { error: jest.fn() };
    const handler = createErrorHandler({ logger });
    const res = createMockRes();
    const err = new Error('SELECT * FROM secret_table failed');

    handler(err, { method: 'GET', originalUrl: '/api/health' }, res, jest.fn());

    expect(res.statusCode).toBe(500);
    expect(res.body).toEqual({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Terjadi kesalahan pada server.',
      },
    });
    expect(JSON.stringify(res.body)).not.toContain('secret_table');
    expect(res.body.error.stack).toBeUndefined();
    expect(logger.error).toHaveBeenCalledTimes(1);
  });

  test.each([null, undefined, 'raw-string-error', 42])(
    'handles non-Error thrown value (%p) safely as 500 INTERNAL_ERROR',
    (thrownValue) => {
      const logger = { error: jest.fn() };
      const handler = createErrorHandler({ logger });
      const res = createMockRes();

      handler(thrownValue, { method: 'GET', originalUrl: '/api/health' }, res, jest.fn());

      expect(res.statusCode).toBe(500);
      expect(res.body.error.code).toBe('INTERNAL_ERROR');
      expect(logger.error).toHaveBeenCalledTimes(1);
    }
  );

  test('logs err.message when Error has no stack and uses default console logger', () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const handler = createErrorHandler();
    const res = createMockRes();
    const err = new Error('no stack trace');
    delete err.stack;

    handler(err, { method: 'GET', originalUrl: '/api/health' }, res, jest.fn());

    expect(res.statusCode).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(consoleSpy).toHaveBeenCalledTimes(1);
    consoleSpy.mockRestore();
  });
});
