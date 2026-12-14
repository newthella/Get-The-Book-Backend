const { GENRES, LANGUAGES, STATUSES } = require('../config/book-options');
const { HTTP_STATUS } = require('../errors/app-error');
const {
  validateBookId,
  validateCreateBookInput,
  validateListQuery,
  validateUpdateBookInput,
} = require('../validators/book.validator');

const COVER_URL_PREFIX = '/uploads/covers';

function toBookResponse(book) {
  return {
    id: book.id,
    title: book.title,
    genre: book.genre,
    author: book.author,
    publisher: book.publisher,
    language: book.language,
    physicalDescription: book.physicalDescription,
    publicationYear: book.publicationYear,
    isbnIssn: book.isbnIssn,
    stock: book.stock,
    status: book.status,
    synopsis: book.synopsis,
    coverUrl: book.coverFile ? `${COVER_URL_PREFIX}/${book.coverFile}` : null,
    createdAt: book.createdAt.toISOString(),
    updatedAt: book.updatedAt.toISOString(),
  };
}

function getBookOptions(req, res) {
  res.status(HTTP_STATUS.OK).json({
    data: {
      genres: [...GENRES],
      languages: [...LANGUAGES],
      statuses: [STATUSES.AVAILABLE, STATUSES.UNAVAILABLE],
    },
  });
}

function createBookController({ bookService, coverService }) {
  return {
    async list(req, res) {
      const query = validateListQuery(req.query);
      const { items, meta } = await bookService.listBooks(query);
      res.status(HTTP_STATUS.OK).json({
        data: items.map(toBookResponse),
        meta,
      });
    },

    async getById(req, res) {
      const id = validateBookId(req.params.id);
      const book = await bookService.getBook(id);
      res.status(HTTP_STATUS.OK).json({
        data: toBookResponse(book),
      });
    },

    async create(req, res) {
      const input = validateCreateBookInput(req.body);
      const book = await bookService.createBook(input);
      res
        .status(HTTP_STATUS.CREATED)
        .location(`/api/books/${encodeURIComponent(book.id)}`)
        .json({ data: toBookResponse(book) });
    },

    async update(req, res) {
      const id = validateBookId(req.params.id);
      const input = validateUpdateBookInput(req.body);
      const book = await bookService.updateBook(id, input);
      res.status(HTTP_STATUS.OK).json({
        data: toBookResponse(book),
      });
    },

    async remove(req, res) {
      const id = validateBookId(req.params.id);
      await bookService.deleteBook(id);
      res.status(HTTP_STATUS.NO_CONTENT).end();
    },

    async replaceCover(req, res) {
      const id = validateBookId(req.params.id);
      const book = await coverService.replaceCover(id, req.file.buffer);
      res.status(HTTP_STATUS.OK).json({
        data: toBookResponse(book),
      });
    },
  };
}

module.exports = {
  toBookResponse,
  getBookOptions,
  createBookController,
};
