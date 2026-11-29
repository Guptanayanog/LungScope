const path = require('path');

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.dcm']);
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'application/dicom',
  'application/octet-stream', // common browser MIME for .dcm
]);

function detectFileSignature(buffer) {
  if (!buffer || buffer.length < 4) return 'UNKNOWN';
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'JPEG';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'PNG';
  }
  // DICOM: "DICM" at byte offset 128
  if (
    buffer.length >= 132 &&
    buffer[128] === 0x44 &&
    buffer[129] === 0x49 &&
    buffer[130] === 0x43 &&
    buffer[131] === 0x4d
  ) {
    return 'DICOM';
  }
  return 'UNKNOWN';
}

function validateUploadedXrayFile(file) {
  if (!file || !file.buffer || file.buffer.length === 0) {
    return { valid: false, code: 'EMPTY_FILE', message: 'No image file was uploaded.' };
  }

  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      code: 'UNSUPPORTED_EXTENSION',
      message: 'Unsupported file extension. Allowed formats: JPG, JPEG, PNG, and DICOM (.dcm).',
    };
  }

  const mime = (file.mimetype || '').toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    return {
      valid: false,
      code: 'UNSUPPORTED_MIME',
      message: `Unsupported MIME type '${file.mimetype}'.`,
    };
  }

  const signature = detectFileSignature(file.buffer);
  if (signature === 'UNKNOWN') {
    return {
      valid: false,
      code: 'INVALID_FILE_SIGNATURE',
      message: 'File signature does not match a valid JPEG, PNG, or DICOM medical image.',
    };
  }

  if (ext === '.dcm' && signature !== 'DICOM') {
    return {
      valid: false,
      code: 'INVALID_DICOM_SIGNATURE',
      message: 'File has .dcm extension but lacks valid DICOM Part 10 header.',
    };
  }

  if ((ext === '.jpg' || ext === '.jpeg') && signature !== 'JPEG') {
    return {
      valid: false,
      code: 'SIGNATURE_MISMATCH',
      message: 'File extension does not match its binary JPEG signature.',
    };
  }

  if (ext === '.png' && signature !== 'PNG') {
    return {
      valid: false,
      code: 'SIGNATURE_MISMATCH',
      message: 'File extension does not match its binary PNG signature.',
    };
  }

  return { valid: true, signature, extension: ext };
}

function sanitizeFileName(name) {
  const base = path.basename(name || 'scan');
  return base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
}

module.exports = {
  detectFileSignature,
  validateUploadedXrayFile,
  sanitizeFileName,
};
