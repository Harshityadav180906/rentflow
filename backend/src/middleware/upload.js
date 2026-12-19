const multer = require('multer');
const ApiError = require('../utils/ApiError');

const IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

const DOC_MIME_TYPES = new Set([
  ...IMAGE_MIME_TYPES,
  'application/pdf',
]);

const MAX_FILE_SIZE = 8 * 1024 * 1024; // 8 MB

const memoryStorage = multer.memoryStorage();

const createFileFilter = (allowedTypes, label) => (_req, file, cb) => {
  if (allowedTypes.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(ApiError.badRequest(`Unsupported file format (${file.mimetype}). Allowed: ${label}.`));
  }
};

const uploadImage = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: createFileFilter(IMAGE_MIME_TYPES, 'JPEG, PNG, WEBP, HEIC'),
});

const uploadImages = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_FILE_SIZE, files: 5 },
  fileFilter: createFileFilter(IMAGE_MIME_TYPES, 'JPEG, PNG, WEBP, HEIC'),
});

const uploadDocument = multer({
  storage: memoryStorage,
  limits: { fileSize: MAX_FILE_SIZE, files: 1 },
  fileFilter: createFileFilter(DOC_MIME_TYPES, 'PDF, JPEG, PNG, WEBP, HEIC'),
});

module.exports = {
  uploadImage,
  uploadImages,
  uploadDocument,
};
