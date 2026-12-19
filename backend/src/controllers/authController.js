const User = require('../models/User');
const TenantProfile = require('../models/TenantProfile');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../middleware/auth');
const { uploadFile } = require('../services/storageService');
const { isValidExpoToken } = require('../services/pushService');

const syncTokensOnUser = (user, { expoPushToken, fcmToken, platform = 'unknown', deviceId = '' }) => {
  if (expoPushToken) {
    user.upsertPushToken({ token: expoPushToken, type: 'expo', platform, deviceId });
  }
  if (fcmToken) {
    const inferredType = isValidExpoToken(fcmToken) ? 'expo' : 'fcm';
    user.upsertPushToken({ token: fcmToken, type: inferredType, platform, deviceId });
  }
};

// POST /api/auth/register-admin (one-time bootstrap if no admin exists)
const registerAdmin = asyncHandler(async (req, res) => {
  const existingAdmin = await User.exists({ role: 'admin' });
  if (existingAdmin) {
    throw ApiError.forbidden('An admin account already exists. Please log in.');
  }

  const { name, email, phone, password, expoPushToken, fcmToken, platform, deviceId } = req.body;

  const user = new User({
    name,
    email: email.toLowerCase(),
    phone: phone || '',
    password,
    role: 'admin',
  });

  syncTokensOnUser(user, { expoPushToken, fcmToken, platform, deviceId });
  user.lastLoginAt = new Date();
  await user.save();

  const token = signToken(user);

  res.status(201).json({
    success: true,
    message: 'Admin account created successfully.',
    data: {
      token,
      user: user.toJSON(),
      tenantProfile: null,
    },
  });
});

// POST /api/auth/login
const login = asyncHandler(async (req, res) => {
  const { email, password, expoPushToken, fcmToken, platform, deviceId } = req.body;

  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
  if (!user) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Account is deactivated. Please contact the landlord.');
  }

  syncTokensOnUser(user, { expoPushToken, fcmToken, platform, deviceId });
  user.lastLoginAt = new Date();
  await user.save();

  let tenantProfile = null;
  if (user.role === 'tenant') {
    tenantProfile = await TenantProfile.findOne({ user: user._id })
      .populate('building', 'name code address city state pincode electricityRatePerUnit waterRatePerUnit')
      .populate('floor', 'floorNumber label')
      .populate('room', 'roomNumber type baseRent securityDeposit status electricityMeterId waterMeterId');
  }

  const token = signToken(user);

  res.json({
    success: true,
    message: 'Login successful.',
    data: {
      token,
      user: user.toJSON(),
      tenantProfile,
    },
  });
});

// GET /api/auth/me
const me = asyncHandler(async (req, res) => {
  let tenantProfile = null;
  if (req.user.role === 'tenant') {
    tenantProfile = await TenantProfile.findOne({ user: req.user._id })
      .populate('building', 'name code address city state pincode electricityRatePerUnit waterRatePerUnit defaultDueDay')
      .populate('floor', 'floorNumber label')
      .populate('room', 'roomNumber type baseRent securityDeposit status electricityMeterId waterMeterId lastElectricityReading lastWaterReading');
  }

  res.json({
    success: true,
    data: {
      user: req.user,
      tenantProfile,
    },
  });
});

// PATCH /api/auth/profile
const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) throw ApiError.notFound('User not found.');

  if (name !== undefined) user.name = String(name).trim();
  if (phone !== undefined) user.phone = String(phone).trim();

  if (req.file) {
    const uploaded = await uploadFile(req.file, 'avatars');
    if (uploaded?.url) user.avatarUrl = uploaded.url;
  }

  await user.save();

  res.json({
    success: true,
    message: 'Profile updated successfully.',
    data: { user: user.toJSON() },
  });
});

// PATCH /api/auth/change-password
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+password');
  if (!user) throw ApiError.notFound('User not found.');

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    throw ApiError.badRequest('Current password is incorrect.');
  }

  user.password = newPassword;
  await user.save();

  res.json({
    success: true,
    message: 'Password changed successfully.',
  });
});

// POST /api/auth/push-token
const savePushToken = asyncHandler(async (req, res) => {
  const { token, expoPushToken, fcmToken, type, platform = 'unknown', deviceId = '' } = req.body;
  const user = await User.findById(req.user._id);
  if (!user) throw ApiError.notFound('User not found.');

  if (token) {
    const resolvedType = type || (isValidExpoToken(token) ? 'expo' : 'fcm');
    user.upsertPushToken({ token, type: resolvedType, platform, deviceId });
  }
  syncTokensOnUser(user, { expoPushToken, fcmToken, platform, deviceId });

  await user.save();

  res.json({
    success: true,
    message: 'Push token registered.',
    data: {
      expoPushToken: user.expoPushToken,
      fcmToken: user.fcmToken,
      tokenCount: user.pushTokens.length,
    },
  });
});

// DELETE /api/auth/push-token
const removePushToken = asyncHandler(async (req, res) => {
  const token = req.body?.token || req.query?.token;
  const user = await User.findById(req.user._id);
  if (!user) throw ApiError.notFound('User not found.');

  if (token) {
    user.removePushToken(token);
    await user.save();
  }

  res.json({
    success: true,
    message: 'Push token removed.',
  });
});

// POST /api/auth/logout
const logout = asyncHandler(async (req, res) => {
  const { token, expoPushToken, fcmToken } = req.body || {};
  const user = await User.findById(req.user._id);
  if (user) {
    if (token) user.removePushToken(token);
    if (expoPushToken) user.removePushToken(expoPushToken);
    if (fcmToken) user.removePushToken(fcmToken);
    await user.save();
  }

  res.json({
    success: true,
    message: 'Logged out successfully.',
  });
});

module.exports = {
  registerAdmin,
  login,
  me,
  updateProfile,
  changePassword,
  savePushToken,
  removePushToken,
  logout,
};
