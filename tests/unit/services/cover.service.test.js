const fs = require('node:fs/promises');
const path = require('node:path');
const { detectImageType, createCoverService } = require('../../../src/services/cover.service');
const { ERROR_CODES, HTTP_STATUS } = require('../../../src/errors/app-error');
const { JPEG_BUFFER, PNG_BUFFER, WEBP_BUFFER } = require('../../fixtures/covers/samples');
const { createTempUploadDir, removeTempUploadDir } = require('../../helpers/temp-upload-dir');

describe('detectImageType', () => {
  test('detects jpg, png, and webp from magic bytes', () => {
    expect(detectImageType(JPEG_BUFFER)).toBe('jpg');
    expect(detectImageType(PNG_BUFFER)).toBe('png');
    expect(detectImageType(WEBP_BUFFER)).toBe('webp');
  });

  test('returns null for HTML, SVG, short buffers, non-Buffer, and broken WebP headers', () => {
    expect(detectImageType(Buffer.from('<html><body>x</body></html>'))).toBeNull();
    expect(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(detectImageType(Buffer.alloc(0))).toBeNull();
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff]))).toBeNull();
    expect(detectImageType(Buffer.from('RIFF1234AVI ', 'ascii'))).toBeNull();
    expect(detectImageType(null)).toBeNull();
  });
});

describe('createCoverService', () => {
  let uploadDir;

  beforeEach(async () => {
    uploadDir = await createTempUploadDir();
  });

  afterEach(async () => {
    jest.restoreAllMocks();
    await removeTempUploadDir(uploadDir);
  });

  test.each([new Error('Disk permission denied'), 'Disk unavailable', null])(
    'logs removal failures without rejecting: %s',
    async (failure) => {
      const logger = { error: jest.fn() };
      const service = createCoverService({ bookRepository: {}, dir: uploadDir, logger });
      jest.spyOn(fs, 'unlink').mockRejectedValueOnce(failure);
      const fileName = '11111111-1111-4111-8111-111111111111.jpg';
      await expect(service.removeFile(fileName)).resolves.toBeUndefined();
      expect(logger.error).toHaveBeenCalledWith('Failed to remove cover file', {
        fileName,
        error: failure instanceof Error ? failure.message : String(failure),
      });
    }
  );

  test('replaceCover rejects unsupported file type with 415 COVER_UNSUPPORTED_TYPE without writing to disk', async () => {
    const repo = { findById: jest.fn(), updateCoverFile: jest.fn() };
    const service = createCoverService({ bookRepository: repo, dir: uploadDir });

    await expect(
      service.replaceCover('B001', Buffer.from('<html>not an image</html>'))
    ).rejects.toMatchObject({
      code: ERROR_CODES.COVER_UNSUPPORTED_TYPE,
      status: HTTP_STATUS.UNSUPPORTED_MEDIA_TYPE,
    });

    expect(await fs.readdir(uploadDir)).toEqual([]);
    expect(repo.findById).not.toHaveBeenCalled();
  });

  test('replaceCover throws 404 BOOK_NOT_FOUND when book does not exist and writes nothing', async () => {
    const repo = { findById: jest.fn().mockResolvedValue(null), updateCoverFile: jest.fn() };
    const service = createCoverService({ bookRepository: repo, dir: uploadDir });

    await expect(service.replaceCover('B999', JPEG_BUFFER)).rejects.toMatchObject({
      code: ERROR_CODES.BOOK_NOT_FOUND,
      status: HTTP_STATUS.NOT_FOUND,
    });
    expect(await fs.readdir(uploadDir)).toEqual([]);
  });

  test('replaceCover writes UUID file, updates DB, and deletes previous cover file', async () => {
    const oldFile = '11111111-1111-4111-8111-111111111111.jpg';
    await fs.writeFile(path.join(uploadDir, oldFile), JPEG_BUFFER);

    const fixedNow = new Date('2026-12-09T10:00:00.000Z');
    const repo = {
      findById: jest.fn().mockResolvedValue({ id: 'B001', coverFile: oldFile }),
      updateCoverFile: jest.fn().mockImplementation(async (id, newFile) => ({
        id,
        coverFile: newFile,
      })),
    };
    const service = createCoverService({
      bookRepository: repo,
      dir: uploadDir,
      clock: () => fixedNow,
    });

    const updated = await service.replaceCover('B001', PNG_BUFFER);

    expect(updated.coverFile).toMatch(/^[0-9a-f-]{36}\.png$/);
    expect(repo.updateCoverFile).toHaveBeenCalledWith('B001', updated.coverFile, fixedNow);
    const files = await fs.readdir(uploadDir);
    expect(files).toEqual([updated.coverFile]);
  });

  test('replaceCover removes newly written file when DB update fails or returns null', async () => {
    const repoError = {
      findById: jest.fn().mockResolvedValue({ id: 'B001', coverFile: null }),
      updateCoverFile: jest.fn().mockRejectedValue(new Error('DB write failed')),
    };
    const serviceError = createCoverService({ bookRepository: repoError, dir: uploadDir });

    await expect(serviceError.replaceCover('B001', JPEG_BUFFER)).rejects.toThrow('DB write failed');
    expect(await fs.readdir(uploadDir)).toEqual([]);

    const repoMissingOnUpdate = {
      findById: jest.fn().mockResolvedValue({ id: 'B001', coverFile: null }),
      updateCoverFile: jest.fn().mockResolvedValue(null),
    };
    const serviceMissing = createCoverService({ bookRepository: repoMissingOnUpdate, dir: uploadDir });

    await expect(serviceMissing.replaceCover('B001', JPEG_BUFFER)).rejects.toMatchObject({
      code: ERROR_CODES.BOOK_NOT_FOUND,
      status: HTTP_STATUS.NOT_FOUND,
    });
    expect(await fs.readdir(uploadDir)).toEqual([]);
  });

  test('removeFile rejects path traversal patterns and ignores ENOENT', async () => {
    const logger = { error: jest.fn() };
    const service = createCoverService({
      bookRepository: {},
      dir: uploadDir,
      logger,
    });

    await service.removeFile('../.env');
    await service.removeFile('invalid.jpg');
    await service.removeFile(null);
    await service.removeFile('11111111-1111-4111-8111-111111111111.jpg');

    expect(logger.error).not.toHaveBeenCalled();
  });
});
