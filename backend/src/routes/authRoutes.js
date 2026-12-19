const express = require('express');
const { z } = require('zod');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { uploadImage } = require('../middleware/upload');
const { authLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

const registerAdminSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().max(20).optional().default(''),
  password: z.string().min(6).max(100),
  expoPushToken: z.string().optional().nullable(),
  fcmToken: z.string().optional().nullable(),
  platform: z.enum(['android', 'ios', 'web', 'unknown']).optional(),
  deviceId: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  expoPushToken: z.string().optional().nullable(),
  fcmToken: z.string().optional().nullable(),
  platform: z.enum(['android', 'ios', 'web', 'unknown']).optional(),
  deviceId: z.string().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6).max(100),
});

const pushTokenSchema = z.object({
  token: z.string().optional(),
  expoPushToken: z.string().optional().nullable(),
  fcmToken: z.string().optional().nullable(),
  type: z.enum(['expo', 'fcm']).optional(),
  platform: z.enum(['android', 'ios', 'web', 'unknown']).optional(),
  deviceId: z.string().optional(),
});

router.post('/register-admin', authLimiter, validate(registerAdminSchema), authController.registerAdmin);
router.post('/login', authLimiter, validate(loginSchema), authController.login);

router.use(protect);

router.get('/me', authController.me);
router.patch('/profile', uploadImage.single('avatar'), authController.updateProfile);
router.patch('/change-password', validate(changePasswordSchema), authController.changePassword);
router.post('/push-token', validate(pushTokenSchema), authController.savePushToken);
router.delete('/push-token', authController.removePushToken);
router.post('/logout', authController.logout);

module.exports = router;
