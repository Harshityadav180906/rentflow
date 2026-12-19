const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const pushTokenSchema = new mongoose.Schema(
  {
    token: { type: String, required: true, trim: true },
    type: { type: String, enum: ['expo', 'fcm'], required: true },
    platform: { type: String, enum: ['android', 'ios', 'web', 'unknown'], default: 'unknown' },
    deviceId: { type: String, trim: true, default: '' },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: 6,
      select: false,
    },
    role: {
      type: String,
      enum: ['admin', 'tenant'],
      default: 'tenant',
      index: true,
    },
    avatarUrl: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    // Convenience latest tokens (also mirrored in pushTokens array for multi-device delivery)
    expoPushToken: {
      type: String,
      trim: true,
      default: null,
    },
    fcmToken: {
      type: String,
      trim: true,
      default: null,
    },
    pushTokens: {
      type: [pushTokenSchema],
      default: [],
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.password;
        delete ret.__v;
        return ret;
      },
    },
  }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  return next();
});

userSchema.methods.comparePassword = async function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.upsertPushToken = function upsertPushToken({
  token,
  type,
  platform = 'unknown',
  deviceId = '',
}) {
  if (!token || !type) return;
  const cleanToken = String(token).trim();
  if (!cleanToken) return;

  if (type === 'expo') this.expoPushToken = cleanToken;
  if (type === 'fcm') this.fcmToken = cleanToken;

  const existingIdx = this.pushTokens.findIndex(
    (item) => item.token === cleanToken || (deviceId && item.deviceId === deviceId && item.type === type)
  );

  const entry = {
    token: cleanToken,
    type,
    platform,
    deviceId: String(deviceId || '').trim(),
    updatedAt: new Date(),
  };

  if (existingIdx >= 0) {
    this.pushTokens[existingIdx] = entry;
  } else {
    this.pushTokens.push(entry);
    // Keep at most 10 active device tokens per user
    if (this.pushTokens.length > 10) {
      this.pushTokens = this.pushTokens.slice(-10);
    }
  }
};

userSchema.methods.removePushToken = function removePushToken(token) {
  if (!token) return;
  const cleanToken = String(token).trim();
  this.pushTokens = this.pushTokens.filter((item) => item.token !== cleanToken);
  if (this.expoPushToken === cleanToken) {
    const nextExpo = this.pushTokens.find((item) => item.type === 'expo');
    this.expoPushToken = nextExpo ? nextExpo.token : null;
  }
  if (this.fcmToken === cleanToken) {
    const nextFcm = this.pushTokens.find((item) => item.type === 'fcm');
    this.fcmToken = nextFcm ? nextFcm.token : null;
  }
};

module.exports = mongoose.model('User', userSchema);
