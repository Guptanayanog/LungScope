const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const env = require('../config/env');
const AppError = require('../utils/AppError');

function ensureDir(dirPath) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function assertSafeLocalPath(baseDir, storageKey) {
  // Prevent path traversal attacks
  const cleanKey = path.basename(storageKey);
  if (!cleanKey || cleanKey !== storageKey || cleanKey.includes('..')) {
    throw new AppError(400, 'Invalid storage key.', 'INVALID_STORAGE_KEY');
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, cleanKey);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new AppError(403, 'Path traversal detected.', 'FORBIDDEN_PATH');
  }
  return resolvedTarget;
}

class StorageService {
  constructor() {
    this.provider = env.storageProvider;
    ensureDir(env.localUploadDir);
    ensureDir(env.localReportDir);
  }

  _getBaseDir(bucketType) {
    return bucketType === 'report' ? env.localReportDir : env.localUploadDir;
  }

  async saveBuffer(buffer, extension, bucketType = 'upload') {
    const safeExt = String(extension || '').replace(/[^a-zA-Z0-9.]/g, '').toLowerCase();
    const key = `${uuidv4()}${safeExt.startsWith('.') ? safeExt : `.${safeExt}`}`;

    if (this.provider === 's3') {
      if (!env.s3.bucket || !env.s3.accessKeyId || !env.s3.secretAccessKey) {
        throw new AppError(
          500,
          'S3 storage provider selected but S3 credentials are not configured.',
          'STORAGE_NOT_CONFIGURED'
        );
      }
      // Production hook: plug @aws-sdk/client-s3 PutObjectCommand with ServerSideEncryption: 'AES256'
      throw new AppError(
        501,
        'External S3 SDK integration requires @aws-sdk/client-s3 installation and valid bucket credentials. Use STORAGE_PROVIDER=local for secure local private storage.',
        'S3_NOT_INSTALLED'
      );
    }

    const baseDir = this._getBaseDir(bucketType);
    ensureDir(baseDir);
    const targetPath = assertSafeLocalPath(baseDir, key);
    await fs.promises.writeFile(targetPath, buffer);
    return key;
  }

  async readBuffer(storageKey, bucketType = 'upload') {
    const baseDir = this._getBaseDir(bucketType);
    const targetPath = assertSafeLocalPath(baseDir, storageKey);
    if (!fs.existsSync(targetPath)) {
      throw new AppError(404, 'Stored medical file could not be found.', 'FILE_NOT_FOUND');
    }
    return fs.promises.readFile(targetPath);
  }

  async deleteFile(storageKey, bucketType = 'upload') {
    if (!storageKey) return;
    try {
      const baseDir = this._getBaseDir(bucketType);
      const targetPath = assertSafeLocalPath(baseDir, storageKey);
      if (fs.existsSync(targetPath)) {
        await fs.promises.unlink(targetPath);
      }
    } catch (err) {
      console.error('Storage delete warning:', err.message);
    }
  }
}

module.exports = new StorageService();
