const multer = require('multer');
const {
  AppError,
  ERROR_CODES,
  ERROR_MESSAGES,
  HTTP_STATUS,
} = require('../errors/app-error');

const COVER_FIELD_NAME = 'cover';
const MAX_FILES = 1;
const MAX_NON_FILE_FIELDS = 0;
const MAX_MULTIPART_PARTS = 1;
const LIMIT_FILE_SIZE_CODE = 'LIMIT_FILE_SIZE';

function createCoverUpload({ maxBytes }) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      files: MAX_FILES,
      fileSize: maxBytes,
      fields: MAX_NON_FILE_FIELDS,
      parts: MAX_MULTIPART_PARTS,
    },
  }).single(COVER_FIELD_NAME);

  return function coverUpload(req, res, next) {
    upload(req, res, (err) => {
      if (err) {
        if (err.code === LIMIT_FILE_SIZE_CODE) {
          next(
            new AppError(
              ERROR_CODES.COVER_TOO_LARGE,
              HTTP_STATUS.PAYLOAD_TOO_LARGE,
              ERROR_MESSAGES.COVER_TOO_LARGE
            )
          );
          return;
        }
        next(
          new AppError(
            ERROR_CODES.COVER_REQUIRED,
            HTTP_STATUS.BAD_REQUEST,
            ERROR_MESSAGES.COVER_REQUIRED
          )
        );
        return;
      }

      if (!req.file) {
        next(
          new AppError(
            ERROR_CODES.COVER_REQUIRED,
            HTTP_STATUS.BAD_REQUEST,
            ERROR_MESSAGES.COVER_REQUIRED
          )
        );
        return;
      }

      next();
    });
  };
}

module.exports = { createCoverUpload };
