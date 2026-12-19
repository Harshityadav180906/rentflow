const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { cloudinary, isCloudinaryConfigured } = require('../config/cloudinary');
const env = require('../config/env');

const ensureDir = (dirPath) => {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
};

const getSafeExtension = (originalName = '', mimeType = '') => {
  const extFromName = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  if (extFromName && extFromName.length <= 6) return extFromName;

  const map = {
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/heic': '.heic',
    'image/heif': '.heif',
    'application/pdf': '.pdf',
  };
  return map[mimeType] || '.bin';
};

const uploadToCloudinary = (buffer, folder, originalName, mimeType) => {
  return new Promise((resolve, reject) => {
    const resourceType = mimeType === 'application/pdf' ? 'raw' : 'image';
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${env.cloudinary.folder}/${folder}`,
        resource_type: resourceType,
        use_filename: false,
        unique_filename: true,
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve({
          url: result.secure_url,
          publicId: result.public_id,
          fileName: originalName || result.original_filename || 'file',
          mimeType,
          storage: 'cloudinary',
        });
      }
    );
    stream.end(buffer);
  });
};

const saveToLocalDisk = async (buffer, folder, originalName, mimeType) => {
  const safeFolder = String(folder || 'general').replace(/[^a-z0-9_-]/gi, '');
  const targetDir = path.join(env.paths.uploadsDir, safeFolder);
  ensureDir(targetDir);

  const ext = getSafeExtension(originalName, mimeType);
  const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
  const fullPath = path.join(targetDir, uniqueName);

  await fs.promises.writeFile(fullPath, buffer);

  return {
    url: `${env.publicBaseUrl}/uploads/${safeFolder}/${uniqueName}`,
    publicId: `local:${safeFolder}/${uniqueName}`,
    fileName: originalName || uniqueName,
    mimeType,
    storage: 'local',
  };
};

/**
 * Unified file upload helper.
 * Uses Cloudinary when configured, otherwise safely writes to local /uploads.
 */
const uploadFile = async (file, folder = 'general') => {
  if (!file || !file.buffer) return null;

  if (isCloudinaryConfigured) {
    return uploadToCloudinary(file.buffer, folder, file.originalname, file.mimetype);
  }
  return saveToLocalDisk(file.buffer, folder, file.originalname, file.mimetype);
};

const deleteFile = async (publicId, mimeType = '') => {
  if (!publicId) return;

  try {
    if (publicId.startsWith('local:')) {
      const relative = publicId.slice('local:'.length);
      const resolved = path.resolve(env.paths.uploadsDir, relative);
      // Prevent path traversal outside uploadsDir
      if (resolved.startsWith(env.paths.uploadsDir) && fs.existsSync(resolved)) {
        await fs.promises.unlink(resolved);
      }
      return;
    }

    if (isCloudinaryConfigured) {
      const resourceType = mimeType === 'application/pdf' ? 'raw' : 'image';
      await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
    }
  } catch (err) {
    console.warn(`[Storage] Failed to delete file ${publicId}:`, err.message);
  }
};

module.exports = {
  ensureDir,
  uploadFile,
  deleteFile,
};
