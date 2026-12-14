const HTTP_STATUS = Object.freeze({
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  CONFLICT: 409,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
});

const ERROR_CODES = Object.freeze({
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  COVER_REQUIRED: 'COVER_REQUIRED',
  UNAUTHORIZED: 'UNAUTHORIZED',
  BOOK_NOT_FOUND: 'BOOK_NOT_FOUND',
  ROUTE_NOT_FOUND: 'ROUTE_NOT_FOUND',
  BOOK_ID_CONFLICT: 'BOOK_ID_CONFLICT',
  ISBN_CONFLICT: 'ISBN_CONFLICT',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  COVER_TOO_LARGE: 'COVER_TOO_LARGE',
  COVER_UNSUPPORTED_TYPE: 'COVER_UNSUPPORTED_TYPE',
  RATE_LIMITED: 'RATE_LIMITED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
});

const ERROR_MESSAGES = Object.freeze({
  INVALID_JSON: 'Format JSON tidak valid.',
  VALIDATION_ERROR: 'Data buku belum valid.',
  COVER_REQUIRED: 'Pilih berkas gambar sampul.',
  UNAUTHORIZED: 'Akses ditolak.',
  BOOK_NOT_FOUND: 'Buku tidak ditemukan.',
  ROUTE_NOT_FOUND: 'Alamat tidak ditemukan.',
  BOOK_ID_CONFLICT: 'ID buku sudah terdaftar di katalog',
  ISBN_CONFLICT: 'ISBN/ISSN sudah terdaftar di katalog',
  STOCK_ZERO_STATUS: "Status harus 'Tidak Tersedia' bila stok 0.",
  PAYLOAD_TOO_LARGE: 'Data terlalu besar.',
  COVER_TOO_LARGE: 'Ukuran gambar maksimal 2 MB.',
  COVER_UNSUPPORTED_TYPE: 'Format gambar harus JPG, PNG, atau WebP.',
  RATE_LIMITED: 'Terlalu banyak permintaan. Coba lagi sebentar.',
  INTERNAL_ERROR: 'Terjadi kesalahan pada server.',
  SERVICE_UNAVAILABLE: 'Layanan sedang sibuk. Coba lagi.',
});

class AppError extends Error {
  constructor(code, status, message, details = null) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

module.exports = {
  AppError,
  HTTP_STATUS,
  ERROR_CODES,
  ERROR_MESSAGES,
};
