const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const signToken = (user) => {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      email: user.email,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
};

const extractBearerToken = (req) => {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
};

const protect = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    throw ApiError.unauthorized('Authorization token missing. Please log in.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Session expired. Please log in again.');
    }
    throw ApiError.unauthorized('Invalid authentication token.');
  }

  const user = await User.findById(decoded.sub).select('-password');
  if (!user) {
    throw ApiError.unauthorized('Account associated with this token no longer exists.');
  }
  if (!user.isActive) {
    throw ApiError.forbidden('Your account has been deactivated. Contact the landlord.');
  }

  req.user = user;
  next();
});

const authorize = (...roles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized());
    }
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden(`Access restricted to: ${roles.join(', ')}`));
    }
    return next();
  };
};

const safeCompare = (a, b) => {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
};

/**
 * Allows either a valid IoT API key (`x-iot-api-key` header) OR an authenticated admin JWT.
 */
const iotOrAdminAuth = asyncHandler(async (req, _res, next) => {
  const apiKey = req.headers['x-iot-api-key'];
  if (apiKey) {
    if (!env.iotApiKey) {
      throw ApiError.forbidden('IoT API key authentication is not configured on the server.');
    }
    if (!safeCompare(apiKey, env.iotApiKey)) {
      throw ApiError.unauthorized('Invalid IoT API key.');
    }
    req.isIotDevice = true;
    return next();
  }

  // Fall back to standard admin JWT authentication
  const token = extractBearerToken(req);
  if (!token) {
    throw ApiError.unauthorized('Provide either x-iot-api-key header or an Admin Bearer token.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw ApiError.unauthorized('Invalid authentication token.');
  }

  const user = await User.findById(decoded.sub).select('-password');
  if (!user || !user.isActive || user.role !== 'admin') {
    throw ApiError.forbidden('Admin privileges required.');
  }

  req.user = user;
  req.isIotDevice = false;
  return next();
});

module.exports = {
  signToken,
  protect,
  authorize,
  iotOrAdminAuth,
};
