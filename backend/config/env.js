const path = require('path');
require('dotenv').config();

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lungscope_ai',

  jwtAccessSecret:
    process.env.JWT_ACCESS_SECRET || 'dev-lungscope-access-secret-change-in-production',
  jwtRefreshSecret:
    process.env.JWT_REFRESH_SECRET || 'dev-lungscope-refresh-secret-change-in-production',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
  jwtRefreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',

  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',

  aiServiceUrl: process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000',
  aiServiceApiKey: process.env.AI_SERVICE_API_KEY || '',
  aiTimeoutMs: parseInt(process.env.AI_TIMEOUT_MS || '35000', 10),

  storageProvider: process.env.STORAGE_PROVIDER || 'local',
  localUploadDir: path.resolve(
    __dirname,
    '..',
    process.env.LOCAL_UPLOAD_DIR || './storage/private_uploads'
  ),
  localReportDir: path.resolve(
    __dirname,
    '..',
    process.env.LOCAL_REPORT_DIR || './storage/private_reports'
  ),
  maxFileSizeBytes: parseInt(process.env.MAX_FILE_SIZE_MB || '25', 10) * 1024 * 1024,

  s3: {
    bucket: process.env.S3_BUCKET || '',
    region: process.env.S3_REGION || '',
    endpoint: process.env.S3_ENDPOINT || '',
    accessKeyId: process.env.S3_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || '',
  },
};

module.exports = env;
