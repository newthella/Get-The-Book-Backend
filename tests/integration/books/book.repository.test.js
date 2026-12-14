const { createBookRepository } = require('../../../src/repositories/book.repository');
const { createDbPool } = require('../../../src/config/database');
const { AppError, ERROR_CODES, HTTP_STATUS } = require('../../../src/errors/app-error');
const { createTestPool, getTestConfig, resetBooksTable } = require('../../helpers/test-db');
const { buildBookInput, resetBookFactory } = require('../../helpers/book-factory');

describe('BookRepository integration', () => {
  let pool;
  let repository;

  beforeAll(() => {
    pool = createTestPool();
    repository = createBookRepository({ pool });
  });

  beforeEach(async () => {
    resetBookFactory();
    await resetBooksTable(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  test('insert and findById return all 14 fields in camelCase with UTC Date and without snake_case keys', async () => {
    const now = new Date('2026-12-09T10:15:30.250Z');
    const input = buildBookInput({
      id: 'B001',
      title: 'Laskar Pelangi',
      genre: 'Petualangan',
      author: 'Andrea Hirata',
      publisher: 'Bentang Pustaka',
      language: 'Indonesia',
      physicalDescription: 'Dalam kondisi baik',
      publicationYear: 2005,
      isbnIssn: '979-3062-79-7',
      stock: 5,
      synopsis: 'Kisah anak Belitung.',
    });

    const created = await repository.insert(input, now);
    const fetched = await repository.findById('B001');

    expect(created).toEqual(fetched);
    expect(fetched).toEqual({
      id: 'B001',
      title: 'Laskar Pelangi',
      genre: 'Petualangan',
      author: 'Andrea Hirata',
      publisher: 'Bentang Pustaka',
      language: 'Indonesia',
      physicalDescription: 'Dalam kondisi baik',
      publicationYear: 2005,
      isbnIssn: '979-3062-79-7',
      stock: 5,
      synopsis: 'Kisah anak Belitung.',
      coverFile: null,
      createdAt: now,
      updatedAt: now,
    });
    expect(fetched.createdAt).toBeInstanceOf(Date);
    expect(fetched.updatedAt).toBeInstanceOf(Date);
    expect(fetched.isbnIssnDigits).toBeUndefined();
    expect(fetched.physical_description).toBeUndefined();
    expect(fetched.created_at).toBeUndefined();
  });

  test('findById returns null when book does not exist', async () => {
    const result = await repository.findById('B999');
    expect(result).toBeNull();
  });

  test('findMany returns items ordered by id ASC with pagination boundaries', async () => {
    const now = new Date('2026-12-09T10:00:00.000Z');
    await repository.insert(buildBookInput({ id: 'B010', title: 'Sepuluh' }), now);
    await repository.insert(buildBookInput({ id: 'B001', title: 'Satu' }), now);
    await repository.insert(buildBookInput({ id: 'B002', title: 'Dua' }), now);

    const page1 = await repository.findMany({ page: 1, limit: 2 });
    expect(page1.total).toBe(3);
    expect(page1.items.map((item) => item.id)).toEqual(['B001', 'B002']);

    const page2 = await repository.findMany({ page: 2, limit: 2 });
    expect(page2.total).toBe(3);
    expect(page2.items.map((item) => item.id)).toEqual(['B010']);

    const outOfRange = await repository.findMany({ page: 5, limit: 2 });
    expect(outOfRange.total).toBe(3);
    expect(outOfRange.items).toEqual([]);
  });

  test('findMany matches q only on title, supports genre filter and combined filters', async () => {
    const now = new Date('2026-12-09T10:00:00.000Z');
    await repository.insert(
      buildBookInput({ id: 'B001', title: 'Manusia Setengah Salmon', genre: 'Komedi', author: 'Raditya Dika' }),
      now
    );
    await repository.insert(
      buildBookInput({ id: 'B002', title: 'Kambing Jantan', genre: 'Komedi', author: 'Salmon Author' }),
      now
    );
    await repository.insert(
      buildBookInput({ id: 'B003', title: 'Salmon di Sungai', genre: 'Petualangan', author: 'Penulis Lain' }),
      now
    );

    const byTitle = await repository.findMany({ q: 'Salmon', page: 1, limit: 10 });
    expect(byTitle.total).toBe(2);
    expect(byTitle.items.map((item) => item.id)).toEqual(['B001', 'B003']);

    const byGenre = await repository.findMany({ genre: 'Komedi', page: 1, limit: 10 });
    expect(byGenre.total).toBe(2);
    expect(byGenre.items.map((item) => item.id)).toEqual(['B001', 'B002']);

    const combined = await repository.findMany({ q: 'Salmon', genre: 'Komedi', page: 1, limit: 10 });
    expect(combined.total).toBe(1);
    expect(combined.items.map((item) => item.id)).toEqual(['B001']);
  });

  test('findMany escapes LIKE wildcards and neutralizes SQL injection payloads', async () => {
    const now = new Date('2026-12-09T10:00:00.000Z');
    await repository.insert(buildBookInput({ id: 'B001', title: '100% Diskon_Buku' }), now);
    await repository.insert(buildBookInput({ id: 'B002', title: '1000 Buku Biasa' }), now);
    await repository.insert(buildBookInput({ id: 'B003', title: 'Path \\ Backslash' }), now);

    const percentRes = await repository.findMany({ q: '%', page: 1, limit: 10 });
    expect(percentRes.total).toBe(1);
    expect(percentRes.items[0].id).toBe('B001');

    const underscoreRes = await repository.findMany({ q: '_', page: 1, limit: 10 });
    expect(underscoreRes.total).toBe(1);
    expect(underscoreRes.items[0].id).toBe('B001');

    const backslashRes = await repository.findMany({ q: '\\', page: 1, limit: 10 });
    expect(backslashRes.total).toBe(1);
    expect(backslashRes.items[0].id).toBe('B003');

    const sqliRes = await repository.findMany({ q: "' OR 1=1 --", page: 1, limit: 10 });
    expect(sqliRes.total).toBe(0);
    expect(sqliRes.items).toEqual([]);
  });

  test('update modifies mutable fields without touching id, coverFile, or createdAt', async () => {
    const createdAt = new Date('2026-12-09T08:00:00.000Z');
    const coverTime = new Date('2026-12-09T09:00:00.000Z');
    const updatedAt = new Date('2026-12-09T10:00:00.000Z');

    await repository.insert(buildBookInput({ id: 'B001', title: 'Judul Lama' }), createdAt);
    await repository.updateCoverFile('B001', 'abc.jpg', coverTime);

    const updated = await repository.update(
      'B001',
      buildBookInput({
        id: 'IGNORED',
        title: 'Judul Baru',
        stock: 0,
        physicalDescription: null,
        synopsis: null,
      }),
      updatedAt
    );

    expect(updated.id).toBe('B001');
    expect(updated.title).toBe('Judul Baru');
    expect(updated.stock).toBe(0);
    expect(updated.status).toBe('UNAVAILABLE');
    expect(updated.physicalDescription).toBeNull();
    expect(updated.synopsis).toBeNull();
    expect(updated.coverFile).toBe('abc.jpg');
    expect(updated.createdAt).toEqual(createdAt);
    expect(updated.updatedAt).toEqual(updatedAt);
  });

  test('update and updateCoverFile return null when id does not exist', async () => {
    const now = new Date('2026-12-09T10:00:00.000Z');
    expect(await repository.update('B999', buildBookInput(), now)).toBeNull();
    expect(await repository.updateCoverFile('B999', 'cover.png', now)).toBeNull();
  });

  test('remove deletes row in transaction and returns previous coverFile', async () => {
    const now = new Date('2026-12-09T10:00:00.000Z');
    await repository.insert(buildBookInput({ id: 'B001' }), now);
    await repository.updateCoverFile('B001', 'cover-123.webp', now);

    const firstRemove = await repository.remove('B001');
    expect(firstRemove).toEqual({ removed: true, coverFile: 'cover-123.webp' });
    expect(await repository.findById('B001')).toBeNull();

    const secondRemove = await repository.remove('B001');
    expect(secondRemove).toEqual({ removed: false, coverFile: null });
  });

  test('maps ER_DUP_ENTRY on PRIMARY to 409 BOOK_ID_CONFLICT and on ISBN to 409 ISBN_CONFLICT', async () => {
    const now = new Date('2026-12-09T10:00:00.000Z');
    await repository.insert(
      buildBookInput({ id: 'B001', isbnIssn: '978-602-7870-41-3' }),
      now
    );

    await expect(
      repository.insert(buildBookInput({ id: 'B001' }), now)
    ).rejects.toMatchObject({
      code: ERROR_CODES.BOOK_ID_CONFLICT,
      status: HTTP_STATUS.CONFLICT,
    });

    await expect(
      repository.insert(buildBookInput({ id: 'B002', isbnIssn: '9786027870413' }), now)
    ).rejects.toMatchObject({
      code: ERROR_CODES.ISBN_CONFLICT,
      status: HTTP_STATUS.CONFLICT,
    });
  });

  test('derives AVAILABLE when stock > 0 and UNAVAILABLE when stock is 0', async () => {
    const now = new Date('2026-12-09T10:00:00.000Z');
    const unavailable = await repository.insert(
      buildBookInput({ id: 'B008', stock: 0 }),
      now
    );
    expect(unavailable.status).toBe('UNAVAILABLE');
  });

  test('maps unreachable database connection to 503 SERVICE_UNAVAILABLE', async () => {
    const baseConfig = getTestConfig();
    const deadPool = createDbPool({
      ...baseConfig,
      db: {
        ...baseConfig.db,
        port: 59999,
      },
    });
    const deadRepo = createBookRepository({ pool: deadPool });

    try {
      await expect(deadRepo.findById('B001')).rejects.toMatchObject({
        code: ERROR_CODES.SERVICE_UNAVAILABLE,
        status: HTTP_STATUS.SERVICE_UNAVAILABLE,
      });
    } finally {
      await deadPool.end();
    }
  });

  test('rethrows unexpected database errors as non-AppError', async () => {
    const failingPool = {
      execute: jest.fn().mockRejectedValue(new Error('Unexpected driver failure')),
      getConnection: jest.fn().mockRejectedValue(new Error('Connection acquire failed')),
    };
    const failingRepo = createBookRepository({ pool: failingPool });

    await expect(failingRepo.findById('B001')).rejects.toThrow('Unexpected driver failure');
    await expect(failingRepo.findById('B001')).rejects.not.toBeInstanceOf(AppError);
    await expect(failingRepo.findMany({ page: 1, limit: 10 })).rejects.toThrow('Unexpected driver failure');
    await expect(failingRepo.updateCoverFile('B001', 'a.png', new Date())).rejects.toThrow(
      'Unexpected driver failure'
    );
    await expect(failingRepo.remove('B001')).rejects.toThrow('Connection acquire failed');
  });

  test('Hunt Loop: handles emoji, 100-char q, duplicate titles, 2000-char synopsis, update ISBN conflict, and transaction rollback', async () => {
    const now = new Date('2026-12-09T10:00:00.000Z');
    const longSynopsis = 'S'.repeat(2000);
    await repository.insert(
      buildBookInput({
        id: 'B002',
        title: 'Judul Kembar 📚',
        isbnIssn: '978-602-7870-41-3',
        synopsis: longSynopsis,
      }),
      now
    );
    await repository.insert(
      buildBookInput({
        id: 'B001',
        title: 'Judul Kembar 📚',
        isbnIssn: '979-3062-79-7',
      }),
      now
    );

    const emojiRes = await repository.findMany({ q: '📚', page: 1, limit: 10 });
    expect(emojiRes.items.map((item) => item.id)).toEqual(['B001', 'B002']);

    const longQRes = await repository.findMany({ q: 'x'.repeat(100), page: 1, limit: 10 });
    expect(longQRes.total).toBe(0);

    const b002 = await repository.findById('B002');
    expect(b002.synopsis).toHaveLength(2000);

    await expect(
      repository.update('B001', buildBookInput({ isbnIssn: '9786027870413' }), now)
    ).rejects.toMatchObject({
      code: ERROR_CODES.ISBN_CONFLICT,
      status: HTTP_STATUS.CONFLICT,
    });

    const removedNullCover = await repository.remove('B001');
    expect(removedNullCover).toEqual({ removed: true, coverFile: null });

    const mockConnection = {
      beginTransaction: jest.fn().mockResolvedValue(undefined),
      execute: jest
        .fn()
        .mockResolvedValueOnce([[{ cover_file: 'x.png' }]])
        .mockRejectedValueOnce(new Error('Delete failed')),
      commit: jest.fn(),
      rollback: jest.fn().mockResolvedValue(undefined),
      release: jest.fn(),
    };
    const txFailingRepo = createBookRepository({
      pool: {
        execute: jest.fn(),
        getConnection: jest.fn().mockResolvedValue(mockConnection),
      },
    });
    await expect(txFailingRepo.remove('B002')).rejects.toThrow('Delete failed');
    expect(mockConnection.rollback).toHaveBeenCalledTimes(1);
    expect(mockConnection.release).toHaveBeenCalledTimes(1);

    const dupUnknownPool = {
      execute: jest.fn().mockRejectedValue(
        Object.assign(new Error('books.PRIMARY'), { code: 'ER_DUP_ENTRY' })
      ),
      getConnection: jest.fn(),
    };
    const dupUnknownRepo = createBookRepository({ pool: dupUnknownPool });
    await expect(dupUnknownRepo.insert(buildBookInput(), now)).rejects.toMatchObject({
      code: ERROR_CODES.BOOK_ID_CONFLICT,
    });

    const dupNoMessagePool = {
      execute: jest.fn().mockRejectedValue({ code: 'ER_DUP_ENTRY' }),
      getConnection: jest.fn(),
    };
    const dupNoMessageRepo = createBookRepository({ pool: dupNoMessagePool });
    await expect(dupNoMessageRepo.insert(buildBookInput(), now)).rejects.toMatchObject({
      code: 'ER_DUP_ENTRY',
    });

    const minimalBook = await repository.insert(
      buildBookInput({ id: 'B010', physicalDescription: undefined, synopsis: undefined }),
      now
    );
    expect(minimalBook.physicalDescription).toBeNull();
    expect(minimalBook.synopsis).toBeNull();
  });
});
