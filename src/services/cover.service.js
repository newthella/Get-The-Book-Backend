const { randomUUID } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const {
  AppError,
  ERROR_CODES,
  ERROR_MESSAGES,
  HTTP_STATUS,
} = require('../errors/app-error');

const MIN_HEADER_BYTES = 12;
const JPEG_BYTE_0 = 0xff;
const JPEG_BYTE_1 = 0xd8;
const JPEG_BYTE_2 = 0xff;
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const WEBP_RIFF_END = 4;
const WEBP_TAG_START = 8;
const WEBP_TAG_END = 12;
const SAFE_COVER_FILENAME_PATTERN = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;
const ENOENT_CODE = 'ENOENT';

const IMAGE_SIGNATURES = Object.freeze([
  {
    ext: 'jpg',
    matches: (buffer) =>
      buffer[0] === JPEG_BYTE_0 &&
      buffer[1] === JPEG_BYTE_1 &&
      buffer[2] === JPEG_BYTE_2,
  },
  {
    ext: 'png',
    matches: (buffer) => buffer.subarray(0, PNG_MAGIC.length).equals(PNG_MAGIC),
  },
  {
    ext: 'webp',
    matches: (buffer) =>
      buffer.toString('ascii', 0, WEBP_RIFF_END) === 'RIFF' &&
      buffer.toString('ascii', WEBP_TAG_START, WEBP_TAG_END) === 'WEBP',
  },
]);

function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < MIN_HEADER_BYTES) {
    return null;
  }
  const matched = IMAGE_SIGNATURES.find((signature) => signature.matches(buffer));
  return matched ? matched.ext : null;
}

function createCoverService({
  bookRepository,
  dir,
  logger = console,
  clock = () => new Date(),
}) {
  async function removeFile(fileName) {
    if (typeof fileName !== 'string' || !SAFE_COVER_FILENAME_PATTERN.test(fileName)) {
      return;
    }
    try {
      await fs.unlink(path.join(dir, fileName));
    } catch (err) {
      if (err && err.code === ENOENT_CODE) {
        return;
      }
      logger.error('Failed to remove cover file', {
        fileName,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async function replaceCover(id, buffer) {
    const ext = detectImageType(buffer);
    if (!ext) {
      throw new AppError(
        ERROR_CODES.COVER_UNSUPPORTED_TYPE,
        HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE,
        ERROR_MESSAGES.COVER_UNSUPPORTED_TYPE
      );
    }

    const existing = await bookRepository.findById(id);
    if (!existing) {
      throw new AppError(
        ERROR_CODES.BOOK_NOT_FOUND,
        HTTP_STATUS.NOT_FOUND,
        ERROR_MESSAGES.BOOK_NOT_FOUND
      );
    }

    const newFile = `${randomUUID()}.${ext}`;
    await fs.writeFile(path.join(dir, newFile), buffer, { flag: 'wx' });

    let updated;
    try {
      updated = await bookRepository.updateCoverFile(id, newFile, clock());
    } catch (err) {
      await removeFile(newFile);
      throw err;
    }

    if (!updated) {
      await removeFile(newFile);
      throw new AppError(
        ERROR_CODES.BOOK_NOT_FOUND,
        HTTP_STATUS.NOT_FOUND,
        ERROR_MESSAGES.BOOK_NOT_FOUND
      );
    }

    if (existing.coverFile) {
      await removeFile(existing.coverFile);
    }

    return updated;
  }

  return {
    replaceCover,
    removeFile,
  };
}

module.exports = {
  detectImageType,
  createCoverService,
};
