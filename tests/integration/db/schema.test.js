const { createTestPool, resetBooksTable } = require('../../helpers/test-db');

const INSERT_BOOK_SQL = `
  INSERT INTO books (
    id, title, genre, author, publisher, language,
    physical_description, publication_year, isbn_issn,
    stock, synopsis, cover_file, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`;

function createBookParams(overrides = {}) {
  const now = new Date('2026-12-09T10:00:00.000Z');
  const data = {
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
    synopsis: null,
    coverFile: null,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
  return [
    data.id,
    data.title,
    data.genre,
    data.author,
    data.publisher,
    data.language,
    data.physicalDescription,
    data.publicationYear,
    data.isbnIssn,
    data.stock,
    data.synopsis,
    data.coverFile,
    data.createdAt,
    data.updatedAt,
  ];
}

describe('books table schema constraints', () => {
  let pool;

  beforeAll(() => {
    pool = createTestPool();
  });

  beforeEach(async () => {
    await resetBooksTable(pool);
  });

  afterAll(async () => {
    await pool.end();
  });

  test('rejects duplicate primary key case-insensitively', async () => {
    await pool.execute(INSERT_BOOK_SQL, createBookParams({ id: 'B001' }));

    await expect(
      pool.execute(
        INSERT_BOOK_SQL,
        createBookParams({ id: 'b001', isbnIssn: '978-602-7870-41-3' })
      )
    ).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' });
  });

  test('rejects duplicate ISBN regardless of hyphen formatting', async () => {
    await pool.execute(
      INSERT_BOOK_SQL,
      createBookParams({ id: 'B001', isbnIssn: '978-602-7870-41-3' })
    );

    await expect(
      pool.execute(
        INSERT_BOOK_SQL,
        createBookParams({ id: 'B002', isbnIssn: '9786027870413' })
      )
    ).rejects.toMatchObject({ code: 'ER_DUP_ENTRY' });
  });

  test('allows stock = 0 and preserves UTC DATETIME(3)', async () => {
    const utcDate = new Date('2026-12-09T12:34:56.789Z');
    await pool.execute(
      INSERT_BOOK_SQL,
      createBookParams({
        id: 'B008',
        stock: 0,
        createdAt: utcDate,
        updatedAt: utcDate,
      })
    );

    const [rows] = await pool.execute('SELECT stock, created_at, updated_at FROM books WHERE id = ?', ['B008']);
    expect(rows).toHaveLength(1);
    expect(rows[0].stock).toBe(0);
    expect(rows[0].created_at.toISOString()).toBe('2026-12-09T12:34:56.789Z');
  });

  test('stores and retrieves Unicode titles with utf8mb4', async () => {
    const unicodeTitle = 'Café & Buku — 日本語 📚';
    await pool.execute(
      INSERT_BOOK_SQL,
      createBookParams({ id: 'B099', title: unicodeTitle })
    );

    const [rows] = await pool.execute('SELECT title FROM books WHERE id = ?', ['B099']);
    expect(rows[0].title).toBe(unicodeTitle);
  });

  test('enforces SMALLINT UNSIGNED upper bound on stock', async () => {
    await pool.execute(
      INSERT_BOOK_SQL,
      createBookParams({ id: 'B098', stock: 65535 })
    );

    await expect(
      pool.execute(
        INSERT_BOOK_SQL,
        createBookParams({
          id: 'B099',
          isbnIssn: '978-602-7870-41-3',
          stock: 65536,
        })
      )
    ).rejects.toMatchObject({ errno: 1264 });
  });
});
