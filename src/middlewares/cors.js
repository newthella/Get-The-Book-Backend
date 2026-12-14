const cors = require('cors');

const ALLOWED_METHODS = Object.freeze(['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS']);
const ALLOWED_HEADERS = Object.freeze(['Content-Type', 'x-api-key']);

function createCors({ origins }) {
  const allowedOrigins = new Set(origins);

  return cors({
    origin(requestOrigin, callback) {
      if (!requestOrigin || allowedOrigins.has(requestOrigin)) {
        callback(null, true);
        return;
      }
      callback(null, false);
    },
    methods: ALLOWED_METHODS,
    allowedHeaders: ALLOWED_HEADERS,
  });
}

module.exports = { createCors };
