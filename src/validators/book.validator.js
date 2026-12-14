const { GENRES } = require('../config/book-options');
const {
  AppError,
  ERROR_CODES,
  ERROR_MESSAGES,
  HTTP_STATUS,
} = require('../errors/app-error');

const BOOK_ID_PATTERN = /^[A-Z0-9-]{1,20}$/;
const ISBN_CHARS_PATTERN = /^[\d-]+X?$/;
const POSITIVE_INT_PATTERN = /^[1-9]\d*$/;
const ASCII_CONTROL_MAX = 31;
const ASCII_DEL_CODE = 127;

function hasControlChars(text) {
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code <= ASCII_CONTROL_MAX || code === ASCII_DEL_CODE) {
      return true;
    }
  }
  return false;
}

const LIMITS = Object.freeze({
  MAX_ID_LENGTH: 20,
  MAX_LANGUAGE_LENGTH: 50,
  MAX_TEXT_LENGTH: 255,
  MAX_PHYSICAL_DESC_LENGTH: 500,
  MAX_SYNOPSIS_LENGTH: 2000,
  MIN_PUBLICATION_YEAR: 1000,
  MIN_STOCK: 0,
  MAX_STOCK: 9999,
  ISSN_LENGTH: 8,
  ISBN10_LENGTH: 10,
  ISBN13_LENGTH: 13,
  ISSN_MOD: 11,
  ISBN10_MOD: 11,
  ISBN13_MOD: 10,
  MAX_QUERY_LENGTH: 100,
  DEFAULT_PAGE: 1,
  DEFAULT_LIMIT: 10,
  MAX_LIMIT: 100,
});

const VALIDATION_MESSAGES = Object.freeze({
  BODY_MUST_BE_OBJECT: 'Body permintaan harus berupa objek JSON.',
  UNKNOWN_FIELD: 'Field tidak diizinkan.',
  INVALID_ID: 'ID buku hanya boleh huruf, angka, dan tanda hubung (maks. 20).',
  REQUIRED_TITLE: 'Judul buku wajib diisi.',
  MAX_TITLE: 'Judul buku maksimal 255 karakter.',
  INVALID_GENRE: 'Pilih genre dari daftar.',
  REQUIRED_AUTHOR: 'Nama penulis wajib diisi.',
  MAX_AUTHOR: 'Nama penulis maksimal 255 karakter.',
  REQUIRED_PUBLISHER: 'Nama penerbit wajib diisi.',
  MAX_PUBLISHER: 'Nama penerbit maksimal 255 karakter.',
  REQUIRED_LANGUAGE: 'Bahasa wajib diisi.',
  MAX_LANGUAGE: 'Bahasa maksimal 50 karakter.',
  INVALID_PHYSICAL_DESC: 'Deskripsi fisik harus berupa teks.',
  MAX_PHYSICAL_DESC: 'Deskripsi fisik maksimal 500 karakter.',
  INVALID_PUBLICATION_YEAR: (maxYear) =>
    `Tahun terbit harus antara ${LIMITS.MIN_PUBLICATION_YEAR} dan ${maxYear}.`,
  INVALID_ISBN_ISSN: 'ISBN/ISSN tidak valid. Periksa kembali digit terakhir.',
  INVALID_STOCK: `Stok harus bilangan bulat ${LIMITS.MIN_STOCK}–${LIMITS.MAX_STOCK}.`,
  INVALID_SYNOPSIS: 'Sinopsis harus berupa teks.',
  MAX_SYNOPSIS: 'Sinopsis maksimal 2000 karakter.',
  INVALID_QUERY_TEXT: 'Kata kunci pencarian harus berupa teks (maks. 100 karakter).',
  INVALID_PAGE: 'Parameter page harus bilangan bulat >= 1.',
  INVALID_LIMIT: `Parameter limit harus bilangan bulat 1–${LIMITS.MAX_LIMIT}.`,
});

const UPDATE_FIELDS = Object.freeze([
  'title',
  'genre',
  'author',
  'publisher',
  'language',
  'physicalDescription',
  'publicationYear',
  'isbnIssn',
  'stock',
  'synopsis',
]);
const CREATE_FIELDS = Object.freeze(['id', ...UPDATE_FIELDS]);

const ALLOWED_GENRES = new Set(GENRES);

function validationError(details) {
  return new AppError(
    ERROR_CODES.VALIDATION_ERROR,
    HTTP_STATUS.BAD_REQUEST,
    ERROR_MESSAGES.VALIDATION_ERROR,
    details
  );
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizeIsbnInput(value) {
  return value.replace(/\s+/g, '').replace(/x$/, 'X');
}

function isValidIssn(digits) {
  let sum = 0;
  for (let i = 0; i < LIMITS.ISSN_LENGTH - 1; i += 1) {
    sum += Number(digits[i]) * (LIMITS.ISSN_LENGTH - i);
  }
  const check = (LIMITS.ISSN_MOD - (sum % LIMITS.ISSN_MOD)) % LIMITS.ISSN_MOD;
  const expected = check === LIMITS.ISSN_MOD - 1 ? 'X' : String(check);
  return expected === digits[LIMITS.ISSN_LENGTH - 1];
}

function isValidIsbn10(digits) {
  let sum = 0;
  for (let i = 0; i < LIMITS.ISBN10_LENGTH - 1; i += 1) {
    sum += Number(digits[i]) * (LIMITS.ISBN10_LENGTH - i);
  }
  const check = (LIMITS.ISBN10_MOD - (sum % LIMITS.ISBN10_MOD)) % LIMITS.ISBN10_MOD;
  const expected = check === LIMITS.ISBN10_MOD - 1 ? 'X' : String(check);
  return expected === digits[LIMITS.ISBN10_LENGTH - 1];
}

function isValidIsbn13(digits) {
  if (digits.endsWith('X')) {
    return false;
  }
  let sum = 0;
  for (let i = 0; i < LIMITS.ISBN13_LENGTH - 1; i += 1) {
    const weight = i % 2 === 0 ? 1 : 3;
    sum += Number(digits[i]) * weight;
  }
  const expected = (LIMITS.ISBN13_MOD - (sum % LIMITS.ISBN13_MOD)) % LIMITS.ISBN13_MOD;
  return expected === Number(digits[LIMITS.ISBN13_LENGTH - 1]);
}

function isValidIsbnIssn(rawValue) {
  if (typeof rawValue !== 'string') {
    return false;
  }
  const normalized = normalizeIsbnInput(rawValue);
  if (!ISBN_CHARS_PATTERN.test(normalized)) {
    return false;
  }
  const digits = normalized.replace(/-/g, '');
  if (digits.length === LIMITS.ISSN_LENGTH) {
    return isValidIssn(digits);
  }
  if (digits.length === LIMITS.ISBN10_LENGTH) {
    return isValidIsbn10(digits);
  }
  if (digits.length === LIMITS.ISBN13_LENGTH) {
    return isValidIsbn13(digits);
  }
  return false;
}

function validateRequiredText(
  value,
  field,
  requiredMsg,
  maxMsg,
  details,
  maxLength = LIMITS.MAX_TEXT_LENGTH
) {
  if (typeof value !== 'string') {
    details.push({ field, message: requiredMsg });
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0 || hasControlChars(trimmed)) {
    details.push({ field, message: requiredMsg });
    return null;
  }
  if (trimmed.length > maxLength) {
    details.push({ field, message: maxMsg });
    return null;
  }
  return trimmed;
}

function validateOptionalText(value, field, maxLength, typeMsg, maxMsg, details) {
  if (value === undefined || value === null) {
    return null;
  }
  if (typeof value !== 'string') {
    details.push({ field, message: typeMsg });
    return null;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (trimmed.length > maxLength) {
    details.push({ field, message: maxMsg });
    return null;
  }
  return trimmed;
}

function validateBookIdValue(value, details) {
  if (typeof value !== 'string' || hasControlChars(value)) {
    details.push({ field: 'id', message: VALIDATION_MESSAGES.INVALID_ID });
    return null;
  }
  const normalized = value.trim().toUpperCase();
  if (!BOOK_ID_PATTERN.test(normalized)) {
    details.push({ field: 'id', message: VALIDATION_MESSAGES.INVALID_ID });
    return null;
  }
  return normalized;
}

function validateBoundedIntegerField(value, field, min, max, message, details) {
  if (!Number.isInteger(value) || value < min || value > max) {
    details.push({ field, message });
    return null;
  }
  return value;
}

function validateEnumField(value, field, allowedSet, message, details) {
  if (typeof value !== 'string' || !allowedSet.has(value)) {
    details.push({ field, message });
    return null;
  }
  return value;
}

function normalizeBookFields(body, includeId, maxYear, details) {
  const normalized = {};
  if (includeId) {
    normalized.id = validateBookIdValue(body.id, details);
  }
  normalized.title = validateRequiredText(
    body.title,
    'title',
    VALIDATION_MESSAGES.REQUIRED_TITLE,
    VALIDATION_MESSAGES.MAX_TITLE,
    details
  );
  normalized.genre = validateEnumField(
    body.genre,
    'genre',
    ALLOWED_GENRES,
    VALIDATION_MESSAGES.INVALID_GENRE,
    details
  );
  normalized.author = validateRequiredText(
    body.author,
    'author',
    VALIDATION_MESSAGES.REQUIRED_AUTHOR,
    VALIDATION_MESSAGES.MAX_AUTHOR,
    details
  );
  normalized.publisher = validateRequiredText(
    body.publisher,
    'publisher',
    VALIDATION_MESSAGES.REQUIRED_PUBLISHER,
    VALIDATION_MESSAGES.MAX_PUBLISHER,
    details
  );
  normalized.language = validateRequiredText(
    body.language,
    'language',
    VALIDATION_MESSAGES.REQUIRED_LANGUAGE,
    VALIDATION_MESSAGES.MAX_LANGUAGE,
    details,
    LIMITS.MAX_LANGUAGE_LENGTH
  );
  normalized.physicalDescription = validateOptionalText(
    body.physicalDescription,
    'physicalDescription',
    LIMITS.MAX_PHYSICAL_DESC_LENGTH,
    VALIDATION_MESSAGES.INVALID_PHYSICAL_DESC,
    VALIDATION_MESSAGES.MAX_PHYSICAL_DESC,
    details
  );
  normalized.publicationYear = validateBoundedIntegerField(
    body.publicationYear,
    'publicationYear',
    LIMITS.MIN_PUBLICATION_YEAR,
    maxYear,
    VALIDATION_MESSAGES.INVALID_PUBLICATION_YEAR(maxYear),
    details
  );

  if (isValidIsbnIssn(body.isbnIssn)) {
    normalized.isbnIssn = normalizeIsbnInput(body.isbnIssn);
  } else {
    details.push({ field: 'isbnIssn', message: VALIDATION_MESSAGES.INVALID_ISBN_ISSN });
  }

  normalized.stock = validateBoundedIntegerField(
    body.stock,
    'stock',
    LIMITS.MIN_STOCK,
    LIMITS.MAX_STOCK,
    VALIDATION_MESSAGES.INVALID_STOCK,
    details
  );
  normalized.synopsis = validateOptionalText(
    body.synopsis,
    'synopsis',
    LIMITS.MAX_SYNOPSIS_LENGTH,
    VALIDATION_MESSAGES.INVALID_SYNOPSIS,
    VALIDATION_MESSAGES.MAX_SYNOPSIS,
    details
  );

  return normalized;
}

function validateBookBody(body, allowedFields, includeId, maxYear) {
  if (!isPlainObject(body)) {
    throw validationError([{ field: 'body', message: VALIDATION_MESSAGES.BODY_MUST_BE_OBJECT }]);
  }

  const allowedSet = new Set(allowedFields);
  const details = Object.keys(body)
    .filter((key) => !allowedSet.has(key))
    .map((key) => ({ field: key, message: VALIDATION_MESSAGES.UNKNOWN_FIELD }));

  const normalized = normalizeBookFields(body, includeId, maxYear, details);
  if (details.length > 0) {
    throw validationError(details);
  }
  return normalized;
}

function validateCreateBookInput(body, currentYear = new Date().getUTCFullYear()) {
  return validateBookBody(body, CREATE_FIELDS, true, currentYear);
}

function validateUpdateBookInput(body, currentYear = new Date().getUTCFullYear()) {
  return validateBookBody(body, UPDATE_FIELDS, false, currentYear);
}

function validateBookId(param) {
  const details = [];
  const normalized = validateBookIdValue(param, details);
  if (details.length > 0) {
    throw validationError(details);
  }
  return normalized;
}

function parseQueryPositiveInt(raw, field, defaultValue, max, message, details) {
  if (raw === undefined || raw === '') {
    return defaultValue;
  }
  if (typeof raw !== 'string' || !POSITIVE_INT_PATTERN.test(raw)) {
    details.push({ field, message });
    return defaultValue;
  }
  const parsed = Number(raw);
  if (!Number.isSafeInteger(parsed) || parsed > max) {
    details.push({ field, message });
    return defaultValue;
  }
  return parsed;
}

function validateListQuery(query) {
  const details = [];
  let q = null;
  if (query.q !== undefined) {
    if (typeof query.q !== 'string') {
      details.push({ field: 'q', message: VALIDATION_MESSAGES.INVALID_QUERY_TEXT });
    } else {
      const trimmed = query.q.trim();
      if (trimmed.length > LIMITS.MAX_QUERY_LENGTH) {
        details.push({ field: 'q', message: VALIDATION_MESSAGES.INVALID_QUERY_TEXT });
      } else if (trimmed.length > 0) {
        q = trimmed;
      }
    }
  }

  let genre = null;
  if (query.genre !== undefined && query.genre !== '') {
    if (typeof query.genre !== 'string' || !ALLOWED_GENRES.has(query.genre)) {
      details.push({ field: 'genre', message: VALIDATION_MESSAGES.INVALID_GENRE });
    } else {
      genre = query.genre;
    }
  }

  const page = parseQueryPositiveInt(
    query.page,
    'page',
    LIMITS.DEFAULT_PAGE,
    Number.MAX_SAFE_INTEGER,
    VALIDATION_MESSAGES.INVALID_PAGE,
    details
  );
  const limit = parseQueryPositiveInt(
    query.limit,
    'limit',
    LIMITS.DEFAULT_LIMIT,
    LIMITS.MAX_LIMIT,
    VALIDATION_MESSAGES.INVALID_LIMIT,
    details
  );

  if (details.length > 0) {
    throw validationError(details);
  }

  return { q, genre, page, limit };
}

module.exports = {
  validateCreateBookInput,
  validateUpdateBookInput,
  validateListQuery,
  validateBookId,
  isValidIsbnIssn,
};
