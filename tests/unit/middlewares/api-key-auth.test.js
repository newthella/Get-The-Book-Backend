const { createApiKeyAuth } = require('../../../src/middlewares/api-key-auth');
const { AppError, ERROR_CODES, HTTP_STATUS } = require('../../../src/errors/app-error');

const VALID_KEY = 'a'.repeat(32);

function createMockReq(headerValue) {
  return {
    get(name) {
      if (name.toLowerCase() === 'x-api-key') {
        return headerValue;
      }
      return undefined;
    },
  };
}

describe('createApiKeyAuth', () => {
  const middleware = createApiKeyAuth({ apiKey: VALID_KEY });

  test('calls next() when x-api-key matches exactly', () => {
    const next = jest.fn();
    middleware(createMockReq(VALID_KEY), {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  test.each([
    undefined,
    '',
    '   ',
    'b'.repeat(32),
    'a'.repeat(31),
    'a'.repeat(33),
    ` ${VALID_KEY} `,
    'x'.repeat(100000),
    `${VALID_KEY}, ${VALID_KEY}`,
  ])('throws 401 UNAUTHORIZED when x-api-key is invalid (%p)', (provided) => {
    const next = jest.fn();
    let caught;
    try {
      middleware(createMockReq(provided), {}, next);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppError);
    expect(caught.code).toBe(ERROR_CODES.UNAUTHORIZED);
    expect(caught.status).toBe(HTTP_STATUS.UNAUTHORIZED);
    expect(caught.message).toBe('Akses ditolak.');
    expect(next).not.toHaveBeenCalled();
  });
});
