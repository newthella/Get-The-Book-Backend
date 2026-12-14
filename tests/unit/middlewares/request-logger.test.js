const { EventEmitter } = require('node:events');
const { createRequestLogger } = require('../../../src/middlewares/request-logger');

describe('createRequestLogger', () => {
  test('logs one line on finish with METHOD path status durationMs and never logs body or x-api-key', () => {
    const logger = { info: jest.fn() };
    const middleware = createRequestLogger({ logger });
    const req = {
      method: 'POST',
      originalUrl: '/api/books?q=salmon',
      body: { secretBody: 'should-not-appear' },
      headers: { 'x-api-key': 'super-secret-api-key-123456789012' },
    };
    const res = new EventEmitter();
    res.statusCode = 201;
    const next = jest.fn();

    middleware(req, res, next);
    expect(next).toHaveBeenCalledTimes(1);

    res.emit('finish');

    expect(logger.info).toHaveBeenCalledTimes(1);
    const logLine = logger.info.mock.calls[0][0];
    expect(logLine).toMatch(/^POST \/api\/books\?q=salmon 201 \d+ms$/);
    expect(logLine).not.toContain('should-not-appear');
    expect(logLine).not.toContain('super-secret-api-key');
  });

  test('uses console.info by default when logger is omitted', () => {
    const spy = jest.spyOn(console, 'info').mockImplementation(() => {});
    const middleware = createRequestLogger();
    const res = new EventEmitter();
    res.statusCode = 200;

    middleware({ method: 'GET', originalUrl: '/api/health' }, res, jest.fn());
    res.emit('finish');

    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});
