const AppSettings = require('../models/AppSettings');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { uploadFile, deleteFile } = require('../services/storageService');

// GET /api/settings (Admin full settings)
const getSettings = asyncHandler(async (_req, res) => {
  const settings = await AppSettings.getSingleton();
  res.json({ success: true, data: settings });
});

// GET /api/settings/payment-info (Authenticated tenant + admin)
const getPaymentInfo = asyncHandler(async (_req, res) => {
  const settings = await AppSettings.getSingleton();
  res.json({
    success: true,
    data: {
      propertyBrandName: settings.propertyBrandName,
      landlordName: settings.landlordName,
      landlordPhone: settings.landlordPhone,
      landlordEmail: settings.landlordEmail,
      upiId: settings.upiId,
      upiPayeeName: settings.upiPayeeName,
      upiQrCodeUrl: settings.upiQrCode?.url || '',
      defaultElectricityRate: settings.defaultElectricityRate,
      defaultWaterRate: settings.defaultWaterRate,
      lateFee: settings.lateFee,
    },
  });
});

// PATCH /api/settings (Admin)
const updateSettings = asyncHandler(async (req, res) => {
  const settings = await AppSettings.getSingleton();

  const allowedFields = [
    'propertyBrandName',
    'landlordName',
    'landlordEmail',
    'landlordPhone',
    'landlordAddress',
    'upiId',
    'upiPayeeName',
    'defaultElectricityRate',
    'defaultWaterRate',
    'defaultDueDay',
    'receiptPrefix',
    'receiptTerms',
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      settings[field] = req.body[field];
    }
  }

  if (req.body.lateFee) {
    settings.lateFee = {
      enabled: req.body.lateFee.enabled ?? settings.lateFee.enabled,
      type: req.body.lateFee.type ?? settings.lateFee.type,
      amount:
        req.body.lateFee.amount !== undefined
          ? Number(req.body.lateFee.amount)
          : settings.lateFee.amount,
      graceDays:
        req.body.lateFee.graceDays !== undefined
          ? Number(req.body.lateFee.graceDays)
          : settings.lateFee.graceDays,
    };
  }

  await settings.save();
  res.json({
    success: true,
    message: 'Settings updated successfully.',
    data: settings,
  });
});

// POST /api/settings/upi-qr (Admin uploads UPI QR image)
const uploadUpiQr = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw ApiError.badRequest('Please attach a UPI QR code image.');
  }

  const settings = await AppSettings.getSingleton();
  const prevPublicId = settings.upiQrCode?.publicId;

  const uploaded = await uploadFile(req.file, 'settings');
  settings.upiQrCode = {
    url: uploaded.url,
    publicId: uploaded.publicId,
    fileName: uploaded.fileName,
  };
  await settings.save();

  if (prevPublicId) {
    deleteFile(prevPublicId).catch(() => {});
  }

  res.json({
    success: true,
    message: 'UPI QR code uploaded successfully.',
    data: settings,
  });
});

module.exports = {
  getSettings,
  getPaymentInfo,
  updateSettings,
  uploadUpiQr,
};
