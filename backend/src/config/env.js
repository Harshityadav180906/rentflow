const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const parseCsv = (value, fallback = []) => {
  if (!value || !value.trim()) return fallback;
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
};

const toBool = (value, fallback = false) => {
  if (value === undefined || value === null || value === '') return fallback;
  return ['true', '1', 'yes', 'on'].includes(String(value).toLowerCase());
};

const toNum = (value, fallback) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: toNum(process.env.PORT, 5000),
  appName: process.env.APP_NAME || 'RentFlow',
  timezone: process.env.TIMEZONE || 'Asia/Kolkata',
  corsOrigins: parseCsv(process.env.CORS_ORIGINS, [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://localhost:8081',
  ]),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/rentflow',
  jwtSecret: process.env.JWT_SECRET || 'dev_rentflow_jwt_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  iotApiKey: process.env.IOT_API_KEY || '',
  publicBaseUrl: (process.env.PUBLIC_BASE_URL || `http://localhost:${toNum(process.env.PORT, 5000)}`).replace(/\/+$/, ''),
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    folder: process.env.CLOUDINARY_FOLDER || 'rentflow',
  },
  expoAccessToken: process.env.EXPO_ACCESS_TOKEN || '',
  firebase: {
    serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '',
    serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
  },
  cron: {
    enabled: toBool(process.env.CRON_ENABLED, true),
    billingSchedule: process.env.CRON_BILLING_SCHEDULE || '0 6 1 * *',
    notificationSchedule: process.env.CRON_NOTIFICATION_SCHEDULE || '0 9 * * *',
  },
  defaults: {
    electricityRate: toNum(process.env.DEFAULT_ELECTRICITY_RATE, 8),
    waterRate: toNum(process.env.DEFAULT_WATER_RATE, 40),
    dueDay: toNum(process.env.DEFAULT_DUE_DAY, 5),
    lateFeeEnabled: toBool(process.env.DEFAULT_LATE_FEE_ENABLED, true),
    lateFeeType: process.env.DEFAULT_LATE_FEE_TYPE === 'per_day' ? 'per_day' : 'flat',
    lateFeeAmount: toNum(process.env.DEFAULT_LATE_FEE_AMOUNT, 500),
    lateFeeGraceDays: toNum(process.env.DEFAULT_LATE_FEE_GRACE_DAYS, 3),
  },
  paths: {
    uploadsDir: path.resolve(process.cwd(), 'uploads'),
    receiptsDir: path.resolve(process.cwd(), 'receipts'),
  },
};

if (env.isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24)) {
  throw new Error('FATAL: JWT_SECRET must be set to a strong value (>= 24 chars) in production.');
}

module.exports = env;
