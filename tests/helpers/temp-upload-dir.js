const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');

async function createTempUploadDir() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'gtb-covers-'));
}

async function removeTempUploadDir(dirPath) {
  if (dirPath) {
    await fs.rm(dirPath, { recursive: true, force: true });
  }
}

module.exports = {
  createTempUploadDir,
  removeTempUploadDir,
};
