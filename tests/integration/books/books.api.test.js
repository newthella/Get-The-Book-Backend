const request = require('supertest');
const { createApp } = require('../../../src/app');
const { createBookRepository } = require('../../../src/repositories/book.repository');
const { createBookService } = require('../../../src/services/book.service');
const { createTestPool, resetBooksTable } = require('../../helpers/test-db');
const { buildBookInput, resetBookFactory } = require('../../helpers/book-factory');
const { createTestAppConfig, TEST_API_KEY } = require('../../helpers/test-config');

const TEST_CONFIG = createTestAppConfig();

function createValidBody(overrides = {}) {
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
    synopsis: 'Cerita humor.',
    ...overrides,
  };
}

describe('Books REST API integration', () => {
  let pool;
  let app;

  beforeAll(() => {
    pool = createTestPool();
    const bookRepository = createBookRepository({ pool });
    const bookService = createBookService({ bookRepository });
    app = createApp({
      config: TEST_CONFIG,
      logger: { error: jest.fn() },
      bookService,
    });
  });

  beforeEach(async () => {
    resetBookFactory();
    await resetBooksTable(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  describe('POST /api/books', () => {
    test('creates a book and returns 201 with Location header and BookResponse', async () => {
      const response = await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody());

      expect(response.status).toBe(201);
      expect(response.headers.location).toBe('/api/books/B003');
      expect(response.body.data).toMatchObject({
        id: 'B003',
        title: 'Manusia Setengah Salmon',
        coverUrl: null,
      });
      expect(response.body.data.coverFile).toBeUndefined();
      expect(response.body.data.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
      expect(response.body.data.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T.*Z$/);
    });

    test('returns 401 UNAUTHORIZED when x-api-key is missing on POST', async () => {
      const response = await request(app)
        .post('/api/books')
        .send(createValidBody());

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    test('returns 409 BOOK_ID_CONFLICT with exact message on duplicate ID', async () => {
      await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ id: 'B003' }));

      const response = await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ id: 'b003', isbnIssn: '979-3062-79-7' }));

      expect(response.status).toBe(409);
      expect(response.body.error).toEqual({
        code: 'BOOK_ID_CONFLICT',
        message: 'ID buku sudah terdaftar di katalog',
        details: [{ field: 'id', message: 'ID buku sudah terdaftar di katalog' }],
      });
    });

    test('returns 409 ISBN_CONFLICT on duplicate ISBN', async () => {
      await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ id: 'B003' }));

      const response = await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ id: 'B004', isbnIssn: '9789797805302' }));

      expect(response.status).toBe(409);
      expect(response.body.error.code).toBe('ISBN_CONFLICT');
    });

    test('derives status UNAVAILABLE when stock is 0 and rejects unknown status field', async () => {
      const zeroStockRes = await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ id: 'B008', isbnIssn: '978-602-06-3317-6', stock: 0 }));

      expect(zeroStockRes.status).toBe(201);
      expect(zeroStockRes.body.data.status).toBe('UNAVAILABLE');

      const response = await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ stock: 0, status: 'AVAILABLE' }));

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.error.details).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: 'status' })])
      );
    });
  });

  describe('GET /api/books', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(
          buildBookInput({
            id: 'B001',
            title: 'Laskar Pelangi',
            genre: 'Petualangan',
            isbnIssn: '979-3062-79-7',
          })
        );
      await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(
          buildBookInput({
            id: 'B002',
            title: 'Dilan 1990',
            genre: 'Romantis',
            isbnIssn: '978-602-7870-41-3',
          })
        );
    });

    test('lists books with pagination meta and supports q and genre filters', async () => {
      const allRes = await request(app).get('/api/books');
      expect(allRes.status).toBe(200);
      expect(allRes.body.data).toHaveLength(2);
      expect(allRes.body.meta).toEqual({
        page: 1,
        limit: 10,
        totalItems: 2,
        totalPages: 1,
      });

      const qRes = await request(app).get('/api/books?q=pelangi');
      expect(qRes.status).toBe(200);
      expect(qRes.body.data.map((item) => item.id)).toEqual(['B001']);

      const genreRes = await request(app).get('/api/books?genre=Romantis');
      expect(genreRes.status).toBe(200);
      expect(genreRes.body.data.map((item) => item.id)).toEqual(['B002']);

      const combinedRes = await request(app).get('/api/books?q=dilan&genre=Romantis&page=1&limit=5');
      expect(combinedRes.status).toBe(200);
      expect(combinedRes.body.data.map((item) => item.id)).toEqual(['B002']);
    });

    test('returns 400 on invalid genre or invalid page', async () => {
      const invalidGenre = await request(app).get('/api/books?genre=Tidak%20Ada');
      expect(invalidGenre.status).toBe(400);
      expect(invalidGenre.body.error.code).toBe('VALIDATION_ERROR');

      const invalidPage = await request(app).get('/api/books?page=abc');
      expect(invalidPage.status).toBe(400);
      expect(invalidPage.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/books/:id', () => {
    test('returns book case-insensitively and handles 404 and 400', async () => {
      await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ id: 'B001' }));

      const foundRes = await request(app).get('/api/books/b001');
      expect(foundRes.status).toBe(200);
      expect(foundRes.body.data.id).toBe('B001');

      const notFoundRes = await request(app).get('/api/books/B999');
      expect(notFoundRes.status).toBe(404);
      expect(notFoundRes.body.error.code).toBe('BOOK_NOT_FOUND');

      const invalidIdRes = await request(app).get('/api/books/INVALID_ID!');
      expect(invalidIdRes.status).toBe(400);
      expect(invalidIdRes.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('PUT /api/books/:id', () => {
    test('replaces 10 mutable fields and rejects id in body or missing book', async () => {
      await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ id: 'B001' }));

      const updateBody = createValidBody({ title: 'Judul Diperbarui', stock: 0 });
      delete updateBody.id;

      const updatedRes = await request(app)
        .put('/api/books/b001')
        .set('x-api-key', TEST_API_KEY)
        .send(updateBody);
      expect(updatedRes.status).toBe(200);
      expect(updatedRes.body.data.title).toBe('Judul Diperbarui');
      expect(updatedRes.body.data.coverUrl).toBeNull();

      const withIdRes = await request(app)
        .put('/api/books/B001')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ id: 'B001' }));
      expect(withIdRes.status).toBe(400);
      expect(withIdRes.body.error.code).toBe('VALIDATION_ERROR');

      const missingRes = await request(app)
        .put('/api/books/B999')
        .set('x-api-key', TEST_API_KEY)
        .send(updateBody);
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe('BOOK_NOT_FOUND');
    });
  });

  describe('DELETE /api/books/:id', () => {
    test('deletes book returning 204 with empty body and 404 when missing', async () => {
      await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ id: 'B001' }));

      const deleteRes = await request(app)
        .delete('/api/books/b001')
        .set('x-api-key', TEST_API_KEY);
      expect(deleteRes.status).toBe(204);
      expect(deleteRes.text).toBe('');

      const getAfterDelete = await request(app).get('/api/books/B001');
      expect(getAfterDelete.status).toBe(404);

      const deleteAgain = await request(app)
        .delete('/api/books/B001')
        .set('x-api-key', TEST_API_KEY);
      expect(deleteAgain.status).toBe(404);
      expect(deleteAgain.body.error.code).toBe('BOOK_NOT_FOUND');
    });
  });

  describe('Hunt Loop extreme API cases', () => {
    test('handles OPTIONS as valid ID, trailing slash, encoded invalid IDs, repeated query params, text/plain POST, concurrent POST, and coverUrl serialization', async () => {
      await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .send(createValidBody({ id: 'OPTIONS' }));
      const optionsIdRes = await request(app).get('/api/books/OPTIONS');
      expect(optionsIdRes.status).toBe(200);
      expect(optionsIdRes.body.data.id).toBe('OPTIONS');

      await pool.execute("UPDATE books SET cover_file = 'sample.jpg' WHERE id = 'OPTIONS'");
      const withCoverRes = await request(app).get('/api/books/OPTIONS');
      expect(withCoverRes.status).toBe(200);
      expect(withCoverRes.body.data.coverUrl).toBe('/uploads/covers/sample.jpg');
      expect(withCoverRes.body.data.coverFile).toBeUndefined();

      const trailingSlash = await request(app).get('/api/books/');
      expect(trailingSlash.status).toBe(200);

      const spaceId = await request(app).get('/api/books/%20');
      expect(spaceId.status).toBe(400);

      const encodedSlashId = await request(app).get('/api/books/B%2F001');
      expect(encodedSlashId.status).toBe(400);

      const longId = await request(app).get(`/api/books/${'A'.repeat(21)}`);
      expect(longId.status).toBe(400);

      const repeatedPage = await request(app).get('/api/books?page=1&page=2');
      expect(repeatedPage.status).toBe(400);

      const emptyGenre = await request(app).get('/api/books?genre=');
      expect(emptyGenre.status).toBe(200);

      const lowercaseGenre = await request(app).get('/api/books?genre=komedi');
      expect(lowercaseGenre.status).toBe(400);

      const textPlainPost = await request(app)
        .post('/api/books')
        .set('x-api-key', TEST_API_KEY)
        .set('Content-Type', 'text/plain')
        .send('plain text');
      expect(textPlainPost.status).toBe(400);

      const [resA, resB] = await Promise.all([
        request(app)
          .post('/api/books')
          .set('x-api-key', TEST_API_KEY)
          .send(createValidBody({ id: 'RACE1', isbnIssn: '979-3062-79-7' })),
        request(app)
          .post('/api/books')
          .set('x-api-key', TEST_API_KEY)
          .send(createValidBody({ id: 'RACE1', isbnIssn: '979-3062-79-7' })),
      ]);
      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);
    });
  });
});
