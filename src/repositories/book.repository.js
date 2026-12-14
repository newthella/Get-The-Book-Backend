const {
  AppError,
  ERROR_CODES,
  ERROR_MESSAGES,
  HTTP_STATUS,
} = require('../errors/app-error');
const { STATUSES } = require('../config/book-options');
const { isUnavailableError } = require('../config/database');

const BOOK_COLUMNS = [
  'id',
  'title',
  'genre',
  'author',
  'publisher',
  'language',
  'physical_description',
  'publication_year',
  'isbn_issn',
  'stock',
  'synopsis',
  'cover_file',
  'created_at',
  'updated_at',
].join(', ');

const MATCHING_CLAUSE = "(? IS NULL OR title LIKE ? ESCAPE '\\\\') AND (? IS NULL OR genre = ?)";
const SELECT_PAGE_SQL = `SELECT ${BOOK_COLUMNS} FROM books WHERE ${MATCHING_CLAUSE} ORDER BY id ASC LIMIT ? OFFSET ?`;
const COUNT_MATCHING_SQL = `SELECT COUNT(*) AS total FROM books WHERE ${MATCHING_CLAUSE}`;
const SELECT_BY_ID_SQL = `SELECT ${BOOK_COLUMNS} FROM books WHERE id = ?`;
const INSERT_BOOK_SQL = `
  INSERT INTO books (
    id, title, genre, author, publisher, language,
    physical_description, publication_year, isbn_issn,
    stock, synopsis, cover_file, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
`;
const UPDATE_BOOK_SQL = `
  UPDATE books
  SET title = ?, genre = ?, author = ?, publisher = ?, language = ?,
      physical_description = ?, publication_year = ?, isbn_issn = ?,
      stock = ?, synopsis = ?, updated_at = ?
  WHERE id = ?
`;
const UPDATE_COVER_SQL = 'UPDATE books SET cover_file = ?, updated_at = ? WHERE id = ?';
const SELECT_FOR_DELETE_SQL = 'SELECT cover_file FROM books WHERE id = ? FOR UPDATE';
const DELETE_BOOK_SQL = 'DELETE FROM books WHERE id = ?';

const DB_ERROR_CODES = Object.freeze({
  DUP_ENTRY: 'ER_DUP_ENTRY',
  CHECK_VIOLATED: 'ER_CHECK_CONSTRAINT_VIOLATED',
});
const CHECK_VIOLATED_ERRNO = 3819;
const ISBN_INDEX_NAME = 'uq_books_isbn_issn';
const PRIMARY_KEY_NAME = 'PRIMARY';

function toLikePattern(query) {
  const escaped = query
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_');
  return `%${escaped}%`;
}

function toBook(row) {
  return {
    id: row.id,
    title: row.title,
    genre: row.genre,
    author: row.author,
    publisher: row.publisher,
    language: row.language,
    physicalDescription: row.physical_description,
    publicationYear: row.publication_year,
    isbnIssn: row.isbn_issn,
    stock: row.stock,
    status: row.stock > 0 ? STATUSES.AVAILABLE.value : STATUSES.UNAVAILABLE.value,
    synopsis: row.synopsis,
    coverFile: row.cover_file,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function translateDbError(err) {
  if (isUnavailableError(err)) {
    return new AppError(
      ERROR_CODES.SERVICE_UNAVAILABLE,
      HTTP_STATUS.SERVICE_UNAVAILABLE,
      ERROR_MESSAGES.SERVICE_UNAVAILABLE
    );
  }
  if (err && err.code === DB_ERROR_CODES.DUP_ENTRY) {
    const message = String(err.sqlMessage || err.message || '');
    if (message.includes(ISBN_INDEX_NAME)) {
      return new AppError(
        ERROR_CODES.ISBN_CONFLICT,
        HTTP_STATUS.CONFLICT,
        ERROR_MESSAGES.ISBN_CONFLICT,
        [{ field: 'isbnIssn', message: ERROR_MESSAGES.ISBN_CONFLICT }]
      );
    }
    if (message.includes(PRIMARY_KEY_NAME)) {
      return new AppError(
        ERROR_CODES.BOOK_ID_CONFLICT,
        HTTP_STATUS.CONFLICT,
        ERROR_MESSAGES.BOOK_ID_CONFLICT,
        [{ field: 'id', message: ERROR_MESSAGES.BOOK_ID_CONFLICT }]
      );
    }
  }
  if (err && (err.code === DB_ERROR_CODES.CHECK_VIOLATED || err.errno === CHECK_VIOLATED_ERRNO)) {
    return new AppError(
      ERROR_CODES.VALIDATION_ERROR,
      HTTP_STATUS.BAD_REQUEST,
      ERROR_MESSAGES.VALIDATION_ERROR,
      [{ field: 'status', message: ERROR_MESSAGES.STOCK_ZERO_STATUS }]
    );
  }
  return err;
}

function createBookRepository({ pool }) {
  async function findMany({ q, genre, page, limit }) {
    const pattern = q ? toLikePattern(q) : null;
    const genreFilter = genre || null;
    const filterParams = [pattern, pattern, genreFilter, genreFilter];
    const offset = (page - 1) * limit;

    try {
      const [rows] = await pool.execute(SELECT_PAGE_SQL, [
        ...filterParams,
        String(limit),
        String(offset),
      ]);
      const [[{ total }]] = await pool.execute(COUNT_MATCHING_SQL, filterParams);
      return {
        items: rows.map(toBook),
        total,
      };
    } catch (err) {
      throw translateDbError(err);
    }
  }

  async function findById(id) {
    try {
      const [rows] = await pool.execute(SELECT_BY_ID_SQL, [id]);
      if (rows.length === 0) {
        return null;
      }
      return toBook(rows[0]);
    } catch (err) {
      throw translateDbError(err);
    }
  }

  async function insert(input, now) {
    try {
      await pool.execute(INSERT_BOOK_SQL, [
        input.id,
        input.title,
        input.genre,
        input.author,
        input.publisher,
        input.language,
        input.physicalDescription ?? null,
        input.publicationYear,
        input.isbnIssn,
        input.stock,
        input.synopsis ?? null,
        now,
        now,
      ]);
      return await findById(input.id);
    } catch (err) {
      throw translateDbError(err);
    }
  }

  async function update(id, input, now) {
    try {
      const [result] = await pool.execute(UPDATE_BOOK_SQL, [
        input.title,
        input.genre,
        input.author,
        input.publisher,
        input.language,
        input.physicalDescription ?? null,
        input.publicationYear,
        input.isbnIssn,
        input.stock,
        input.synopsis ?? null,
        now,
        id,
      ]);
      if (result.affectedRows === 0) {
        return null;
      }
      return await findById(id);
    } catch (err) {
      throw translateDbError(err);
    }
  }

  async function updateCoverFile(id, coverFile, now) {
    try {
      const [result] = await pool.execute(UPDATE_COVER_SQL, [coverFile, now, id]);
      if (result.affectedRows === 0) {
        return null;
      }
      return await findById(id);
    } catch (err) {
      throw translateDbError(err);
    }
  }

  async function remove(id) {
    let connection;
    try {
      connection = await pool.getConnection();
      await connection.beginTransaction();
      const [rows] = await connection.execute(SELECT_FOR_DELETE_SQL, [id]);
      if (rows.length === 0) {
        await connection.commit();
        return { removed: false, coverFile: null };
      }
      const coverFile = rows[0].cover_file;
      await connection.execute(DELETE_BOOK_SQL, [id]);
      await connection.commit();
      return { removed: true, coverFile };
    } catch (err) {
      if (connection) {
        await connection.rollback();
      }
      throw translateDbError(err);
    } finally {
      if (connection) {
        connection.release();
      }
    }
  }

  return {
    findMany,
    findById,
    insert,
    update,
    updateCoverFile,
    remove,
  };
}

module.exports = { createBookRepository };
