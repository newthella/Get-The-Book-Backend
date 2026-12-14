const SQL_INJECTION_PAYLOADS = Object.freeze([
  "' OR 1=1 --",
  '1; DROP TABLE books',
  '" OR ""="',
  'UNION SELECT',
  'SLEEP(5)',
]);
const XSS_PAYLOADS = Object.freeze([
  '<script>alert(1)</script>',
  '<img src=x onerror=alert(1)>',
]);
const TEXT_FIELDS = Object.freeze([
  'title', 'author', 'publisher', 'physicalDescription', 'synopsis',
]);
const SECURITY_LIMITS = Object.freeze({
  JSON_BYTES: 200 * 1024,
  COVER_BYTES: 2 * 1024 * 1024,
  SLEEP_RESPONSE_MS: 1000,
  RATE_MAX: 5,
});

module.exports = { SQL_INJECTION_PAYLOADS, XSS_PAYLOADS, TEXT_FIELDS, SECURITY_LIMITS };
