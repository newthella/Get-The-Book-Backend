const {
  AppError,
  ERROR_CODES,
  ERROR_MESSAGES,
  HTTP_STATUS,
} = require('../errors/app-error');

const MIN_TOTAL_PAGES = 1;

function createBookNotFoundError() {
  return new AppError(
    ERROR_CODES.BOOK_NOT_FOUND,
    HTTP_STATUS.NOT_FOUND,
    ERROR_MESSAGES.BOOK_NOT_FOUND
  );
}

function createBookService({ bookRepository, coverService, clock = () => new Date() }) {
  async function listBooks({ q, genre, page, limit }) {
    const { items, total } = await bookRepository.findMany({ q, genre, page, limit });
    const totalPages = Math.max(MIN_TOTAL_PAGES, Math.ceil(total / limit));
    return {
      items,
      meta: {
        page,
        limit,
        totalItems: total,
        totalPages,
      },
    };
  }

  async function getBook(id) {
    const book = await bookRepository.findById(id);
    if (!book) {
      throw createBookNotFoundError();
    }
    return book;
  }

  async function createBook(input) {
    const now = clock();
    return bookRepository.insert(input, now);
  }

  async function updateBook(id, input) {
    const now = clock();
    const updated = await bookRepository.update(id, input, now);
    if (!updated) {
      throw createBookNotFoundError();
    }
    return updated;
  }

  async function deleteBook(id) {
    const { removed, coverFile } = await bookRepository.remove(id);
    if (!removed) {
      throw createBookNotFoundError();
    }
    if (coverFile && coverService) {
      await coverService.removeFile(coverFile);
    }
    return { coverFile };
  }

  return {
    listBooks,
    getBook,
    createBook,
    updateBook,
    deleteBook,
  };
}

module.exports = { createBookService };
