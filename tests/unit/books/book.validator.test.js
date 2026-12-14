const validationCases = require('../../fixtures/book-validation-cases.json');
const { GENRES, LANGUAGES, STATUSES } = require('../../../src/config/book-options');
const {
  validateCreateBookInput,
  validateUpdateBookInput,
  validateListQuery,
  validateBookId,
  isValidIsbnIssn,
} = require('../../../src/validators/book.validator');
const { AppError, ERROR_CODES, HTTP_STATUS } = require('../../../src/errors/app-error');

const CURRENT_YEAR = 2026;

function createValidPayload(overrides = {}) {
  return {
    id: 'B003',
    title: 'Manusia Setengah Salmon',
    genre: 'Komedi',
    author: 'Raditya Dika',
    publisher: 'Gagas Media',
    language: 'Indonesia',
    physicalDescription: 'Kondisi baik',
    publicationYear: 2011,
    isbnIssn: '978-979-780-530-2',
    stock: 4,
    synopsis: 'Kumpulan cerita humor.',
    ...overrides,
  };
}

describe('book-options', () => {
  test('exports frozen GENRES, LANGUAGES, and STATUSES', () => {
    expect(Object.isFrozen(GENRES)).toBe(true);
    expect(Object.isFrozen(LANGUAGES)).toBe(true);
    expect(Object.isFrozen(STATUSES)).toBe(true);
    expect(GENRES).toContain('Petualangan');
    expect(LANGUAGES).toContain('Indonesia');
    expect(STATUSES.AVAILABLE).toEqual({ value: 'AVAILABLE', label: 'Tersedia' });
    expect(STATUSES.UNAVAILABLE).toEqual({ value: 'UNAVAILABLE', label: 'Tidak Tersedia' });
  });
});

describe('isValidIsbnIssn', () => {
  test.each([
    ['979-3062-79-7', true],
    ['0-306-40615-2', true],
    ['0-8044-2957-X', true],
    ['0-8044-2957-x', true],
    ['978-602-7870-41-3', true],
    ['978-979-780-530-2', true],
    ['978-979-780-530-8', false],
    ['0317-8471', true],
    ['2049-3630', true],
    ['2434-561X', true],
    ['0317-8472', false],
    ['123456789', false],
    ['12345678901', false],
    ['123456789012', false],
    ['0-8044-X957-0', false],
    ['978-602-7870-41-X', false],
    ['', false],
    [12345678, false],
  ])('validates %p -> %s', (value, expected) => {
    expect(isValidIsbnIssn(value)).toBe(expected);
  });
});

describe('shared validation fixture cases', () => {
  test.each(validationCases)('$name', ({ input, expectedErrors }) => {
    if (expectedErrors.length === 0) {
      const normalized = validateCreateBookInput(input, CURRENT_YEAR);
      expect(normalized.id).toBe('B003');
      expect(normalized.title).toBe('Manusia Setengah Salmon');
      expect(normalized.synopsis).toBeNull();
      return;
    }

    let caught;
    try {
      validateCreateBookInput(input, CURRENT_YEAR);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(AppError);
    expect(caught.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    expect(caught.status).toBe(HTTP_STATUS.BAD_REQUEST);
    expect(caught.details.map((item) => item.field)).toEqual(
      expect.arrayContaining(expectedErrors)
    );
  });
});

describe('validateCreateBookInput & validateUpdateBookInput', () => {
  test.each([null, undefined, [], 'string', 123])(
    'rejects non-object body (%p)',
    (body) => {
      expect(() => validateCreateBookInput(body, CURRENT_YEAR)).toThrow(AppError);
      expect(() => validateUpdateBookInput(body, CURRENT_YEAR)).toThrow(AppError);
    }
  );

  test('normalizes ISBN spaces and trailing x to X, and empty optional fields to null', () => {
    const result = validateCreateBookInput(
      createValidPayload({
        isbnIssn: ' 0-8044-2957-x ',
        physicalDescription: '   ',
        synopsis: undefined,
      }),
      CURRENT_YEAR
    );

    expect(result.isbnIssn).toBe('0-8044-2957-X');
    expect(result.physicalDescription).toBeNull();
    expect(result.synopsis).toBeNull();
  });

  test('allows stock 0 and custom free-text language up to 50 chars', () => {
    const zeroStock = validateCreateBookInput(
      createValidPayload({ stock: 0, language: '  Bahasa Jawa  ' }),
      CURRENT_YEAR
    );
    expect(zeroStock.stock).toBe(0);
    expect(zeroStock.language).toBe('Bahasa Jawa');

    expect(() =>
      validateCreateBookInput(
        createValidPayload({ language: 'L'.repeat(51) }),
        CURRENT_YEAR
      )
    ).toThrow(AppError);
  });

  test('validates boundary lengths and numeric ranges', () => {
    const minValid = validateCreateBookInput(
      createValidPayload({
        id: 'A',
        title: 'T',
        author: 'A',
        publisher: 'P',
        publicationYear: 1000,
        stock: 0,
        physicalDescription: null,
        synopsis: null,
      }),
      CURRENT_YEAR
    );
    expect(minValid.publicationYear).toBe(1000);

    const maxValid = validateCreateBookInput(
      createValidPayload({
        id: 'A'.repeat(20),
        title: 'T'.repeat(255),
        author: 'A'.repeat(255),
        publisher: 'P'.repeat(255),
        publicationYear: CURRENT_YEAR,
        stock: 9999,
        physicalDescription: 'D'.repeat(500),
        synopsis: 'S'.repeat(2000),
      }),
      CURRENT_YEAR
    );
    expect(maxValid.stock).toBe(9999);

    expect(() =>
      validateCreateBookInput(
        createValidPayload({
          id: 'A'.repeat(21),
          title: 'T'.repeat(256),
          author: 'A'.repeat(256),
          publisher: 'P'.repeat(256),
          publicationYear: CURRENT_YEAR + 1,
          stock: 10000,
          physicalDescription: 'D'.repeat(501),
          synopsis: 'S'.repeat(2001),
        }),
        CURRENT_YEAR
      )
    ).toThrow(AppError);
  });

  test('rejects non-string optional fields and non-integer year/stock', () => {
    let caught;
    try {
      validateCreateBookInput(
        createValidPayload({
          physicalDescription: 123,
          synopsis: {},
          publicationYear: '2011',
          stock: 4.5,
        }),
        CURRENT_YEAR
      );
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppError);
    expect(caught.details.map((item) => item.field)).toEqual(
      expect.arrayContaining(['physicalDescription', 'synopsis', 'publicationYear', 'stock'])
    );
  });

  test('validateUpdateBookInput accepts 10 fields and rejects id or unknown fields', () => {
    const payload = createValidPayload();
    delete payload.id;

    const updated = validateUpdateBookInput(payload, CURRENT_YEAR);
    expect(updated.id).toBeUndefined();
    expect(updated.title).toBe('Manusia Setengah Salmon');

    expect(() =>
      validateUpdateBookInput(createValidPayload(), CURRENT_YEAR)
    ).toThrow(AppError);
  });

  test('rejects __proto__ key parsed from JSON', () => {
    const parsed = JSON.parse(
      JSON.stringify(createValidPayload()).replace('{', '{"__proto__":{"admin":true},')
    );
    expect(() => validateCreateBookInput(parsed, CURRENT_YEAR)).toThrow(AppError);
  });

  test('Hunt Loop: rejects control chars, boolean stock, non-string required text, SQLi genre, and uses default currentYear', () => {
    const validDefaultYear = validateCreateBookInput(createValidPayload());
    expect(validDefaultYear.id).toBe('B003');

    const updatePayload = createValidPayload();
    delete updatePayload.id;
    expect(validateUpdateBookInput(updatePayload).title).toBe('Manusia Setengah Salmon');

    let caught;
    try {
      validateCreateBookInput(
        createValidPayload({
          id: 'B001\u0000',
          title: 123,
          author: 'Author\u0007',
          genre: "'; DROP TABLE books; --",
          language: 'Lang\u0007',
          stock: true,
        }),
        CURRENT_YEAR
      );
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(AppError);
    expect(caught.details.map((item) => item.field)).toEqual(
      expect.arrayContaining(['id', 'title', 'author', 'genre', 'language', 'stock'])
    );
  });
});

describe('validateBookId', () => {
  test('trims and uppercases valid IDs', () => {
    expect(validateBookId(' b-001 ')).toBe('B-001');
  });

  test.each(['', '   ', 'A'.repeat(21), 'B 001', 'B/001', '../x', null, 123])(
    'rejects invalid ID %p',
    (id) => {
      expect(() => validateBookId(id)).toThrow(AppError);
    }
  );
});

describe('validateListQuery', () => {
  test('returns defaults when query is empty', () => {
    expect(validateListQuery({})).toEqual({
      q: null,
      genre: null,
      page: 1,
      limit: 10,
    });
  });

  test('normalizes valid q, genre, page, and limit', () => {
    expect(
      validateListQuery({
        q: '  salmon  ',
        genre: 'Komedi',
        page: '2',
        limit: '50',
      })
    ).toEqual({
      q: 'salmon',
      genre: 'Komedi',
      page: 2,
      limit: 50,
    });
  });

  test('treats empty q and genre strings as null', () => {
    expect(validateListQuery({ q: '   ', genre: '' })).toEqual({
      q: null,
      genre: null,
      page: 1,
      limit: 10,
    });
  });

  test.each([
    { q: 'x'.repeat(101) },
    { q: ['a', 'b'] },
    { genre: 'Unknown' },
    { genre: ['Komedi'] },
    { page: '0' },
    { page: '-1' },
    { page: '1.5' },
    { page: '1e2' },
    { page: 'abc' },
    { page: ['1', '2'] },
    { page: '9007199254740993' },
    { limit: '0' },
    { limit: '101' },
    { limit: '1.5' },
    { limit: ['10'] },
  ])('rejects invalid query %p', (query) => {
    expect(() => validateListQuery(query)).toThrow(AppError);
  });
});
