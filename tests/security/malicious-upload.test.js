const fs = require('node:fs/promises');
const path = require('node:path');
const request = require('supertest');
const { useSecurityApp } = require('../helpers/security-app');
const { TEST_API_KEY } = require('../helpers/test-config');
const { PNG_BUFFER, JPEG_BUFFER, WEBP_BUFFER } = require('../fixtures/covers/samples');
const { SECURITY_LIMITS } = require('../helpers/security-payloads');

describe('Malicious uploads and static path containment', () => {
  const ctx = useSecurityApp();
  test.each(['fake.png', 'vector.svg', 'script.png.exe'])('rejects disguised %s without changing storage or DB', async (fixture) => {
    const before = await ctx.snapshot();
    const res = await request(ctx.app).put('/api/books/B001/cover').set('x-api-key', TEST_API_KEY)
      .attach('cover', path.join(__dirname, '../fixtures/covers', fixture), {
        filename: 'picture.png', contentType: 'image/png',
      });
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('COVER_UNSUPPORTED_TYPE');
    expect(await ctx.snapshot()).toEqual(before);
  });

  test.each([
    ['png', PNG_BUFFER, 'image/png'],
    ['jpg', JPEG_BUFFER, 'image/jpeg'],
    ['webp', WEBP_BUFFER, 'image/webp'],
  ])('generates a safe %s name for traversal filenames and serves nosniff', async (ext, bytes, mime) => {
    const res = await request(ctx.app).put('/api/books/B001/cover').set('x-api-key', TEST_API_KEY)
      .attach('cover', bytes, { filename: '../../.env.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
    const file = path.basename(res.body.data.coverUrl);
    expect(file).toMatch(new RegExp(`^[0-9a-f-]{36}\\.${ext}$`));
    expect(await fs.readdir(ctx.uploadDir)).toEqual([file]);
    expect(await fs.readFile(path.join(ctx.uploadDir, file))).toEqual(bytes);
    expect((await ctx.repository.findById('B001')).coverFile).toBe(file);
    const served = await request(ctx.app).get(res.body.data.coverUrl);
    expect(served.status).toBe(200);
    expect(served.headers['x-content-type-options']).toBe('nosniff');
    expect(served.headers['content-type']).toContain(mime);
    expect(served.body).toEqual(bytes);
  });

  test.each(['/uploads/covers/..%2F..%2F.env', '/uploads/covers/.env', '/uploads/covers/%2eenv'])('does not serve sensitive path %s', async (url) => {
    await fs.writeFile(path.join(ctx.uploadDir, '.env'), 'SECURITY_TEST_SENTINEL');
    const before = await ctx.snapshot();
    const res = await request(ctx.app).get(url);
    expect(res.status).toBe(404);
    expect(res.text).not.toContain('SECURITY_TEST_SENTINEL');
    expect(await ctx.snapshot()).toEqual(before);
  });

  test('rejects a 2 MB plus one byte file', async () => {
    const before = await ctx.snapshot();
    const bytes = Buffer.alloc(SECURITY_LIMITS.COVER_BYTES + 1);
    PNG_BUFFER.copy(bytes);
    const res = await request(ctx.app).put('/api/books/B001/cover').set('x-api-key', TEST_API_KEY)
      .attach('cover', bytes, 'large.png');
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('COVER_TOO_LARGE');
    expect(await ctx.snapshot()).toEqual(before);
  });
});
