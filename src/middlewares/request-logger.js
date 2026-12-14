const NANOSECONDS_PER_MILLISECOND = 1_000_000n;

function createRequestLogger({ logger = console } = {}) {
  return function requestLogger(req, res, next) {
    const startNs = process.hrtime.bigint();
    res.on('finish', () => {
      const durationMs = Number((process.hrtime.bigint() - startNs) / NANOSECONDS_PER_MILLISECOND);
      logger.info(`${req.method} ${req.originalUrl} ${res.statusCode} ${durationMs}ms`);
    });
    next();
  };
}

module.exports = { createRequestLogger };
