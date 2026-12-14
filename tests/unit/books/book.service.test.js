const { createBookService } = require('../../../src/services/book.service');
const { AppError, ERROR_CODES, HTTP_STATUS } = require('../../../src/errors/app-error');

function createStubRepository(overrides = {}) {
  return {
    findMany: jest.fn(),
    findById: jest.fn(),
    insert: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    ...overrides,
  };
}

describe('createBookService', () => {
  const fixedNow = new Date('2026-12-09T10:00:00.000Z');
  const clock = () => fixedNow;

  test('listBooks returns items and computed pagination meta', async () => {
    const repo = createStubRepository({
      findMany: jest.fn().mockResolvedValue({
        items: [{ id: 'B001', title: 'Laskar Pelangi' }],
        total: 25,
      }),
    });
    const service = createBookService({ bookRepository: repo, clock });

    const result = await service.listBooks({ q: 'Laskar', genre: null, page: 2, limit: 10 });

    expect(repo.findMany).toHaveBeenCalledWith({ q: 'Laskar', genre: null, page: 2, limit: 10 });
    expect(result).toEqual({
      items: [{ id: 'B001', title: 'Laskar Pelangi' }],
      meta: {
        page: 2,
        limit: 10,
        totalItems: 25,
        totalPages: 3,
      },
    });
  });

  test('listBooks sets totalPages to 1 when totalItems is 0', async () => {
    const repo = createStubRepository({
      findMany: jest.fn().mockResolvedValue({ items: [], total: 0 }),
    });
    const service = createBookService({ bookRepository: repo, clock });

    const result = await service.listBooks({ q: null, genre: null, page: 5, limit: 10 });

    expect(result).toEqual({
      items: [],
      meta: {
        page: 5,
        limit: 10,
        totalItems: 0,
        totalPages: 1,
      },
    });
  });

  test('getBook returns book when found and throws 404 BOOK_NOT_FOUND when missing', async () => {
    const book = { id: 'B001', title: 'Laskar Pelangi' };
    const repo = createStubRepository({
      findById: jest.fn().mockResolvedValueOnce(book).mockResolvedValueOnce(null),
    });
    const service = createBookService({ bookRepository: repo, clock });

    await expect(service.getBook('B001')).resolves.toEqual(book);
    await expect(service.getBook('B999')).rejects.toMatchObject({
      code: ERROR_CODES.BOOK_NOT_FOUND,
      status: HTTP_STATUS.NOT_FOUND,
    });
  });

  test('createBook passes clock timestamp to repository and propagates conflict errors', async () => {
    const input = { id: 'B003', title: 'Manusia Setengah Salmon' };
    const created = { ...input, createdAt: fixedNow, updatedAt: fixedNow };
    const conflictError = new AppError(
      ERROR_CODES.BOOK_ID_CONFLICT,
      HTTP_STATUS.CONFLICT,
      'ID buku sudah terdaftar di katalog'
    );
    const repo = createStubRepository({
      insert: jest.fn().mockResolvedValueOnce(created).mockRejectedValueOnce(conflictError),
    });
    const service = createBookService({ bookRepository: repo, clock });

    await expect(service.createBook(input)).resolves.toEqual(created);
    expect(repo.insert).toHaveBeenCalledWith(input, fixedNow);

    await expect(service.createBook(input)).rejects.toBe(conflictError);
  });

  test('updateBook passes id, input, and clock timestamp; throws 404 when missing', async () => {
    const input = { title: 'Updated' };
    const updated = { id: 'B001', ...input, updatedAt: fixedNow };
    const repo = createStubRepository({
      update: jest.fn().mockResolvedValueOnce(updated).mockResolvedValueOnce(null),
    });
    const service = createBookService({ bookRepository: repo, clock });

    await expect(service.updateBook('B001', input)).resolves.toEqual(updated);
    expect(repo.update).toHaveBeenCalledWith('B001', input, fixedNow);

    await expect(service.updateBook('B999', input)).rejects.toMatchObject({
      code: ERROR_CODES.BOOK_NOT_FOUND,
      status: HTTP_STATUS.NOT_FOUND,
    });
  });

  test('deleteBook returns previous coverFile and throws 404 when missing', async () => {
    const repo = createStubRepository({
      remove: jest
        .fn()
        .mockResolvedValueOnce({ removed: true, coverFile: 'cover.png' })
        .mockResolvedValueOnce({ removed: false, coverFile: null }),
    });
    const service = createBookService({ bookRepository: repo, clock });

    await expect(service.deleteBook('B001')).resolves.toEqual({ coverFile: 'cover.png' });
    await expect(service.deleteBook('B999')).rejects.toMatchObject({
      code: ERROR_CODES.BOOK_NOT_FOUND,
      status: HTTP_STATUS.NOT_FOUND,
    });
  });

  test('uses default UTC clock when clock dependency is omitted', async () => {
    const repo = createStubRepository({
      insert: jest.fn().mockImplementation(async (input, now) => ({ ...input, createdAt: now })),
    });
    const service = createBookService({ bookRepository: repo });

    const created = await service.createBook({ id: 'B001' });

    expect(created.createdAt).toBeInstanceOf(Date);
  });
});
