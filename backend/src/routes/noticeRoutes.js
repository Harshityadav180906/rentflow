const express = require('express');
const { z } = require('zod');
const noticeController = require('../controllers/noticeController');
const { protect, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();

const createNoticeSchema = z.object({
  title: z.string().min(3).max(160),
  body: z.string().min(5).max(4000),
  category: z.enum(['General', 'Maintenance', 'Billing', 'Emergency', 'Event']).optional().default('General'),
  priority: z.enum(['Normal', 'Important', 'Urgent']).optional().default('Normal'),
  building: z.string().optional().nullable().or(z.literal('')),
  isPinned: z.boolean().optional().default(false),
  expiresAt: z.string().optional().nullable().or(z.literal('')),
  sendPush: z.boolean().optional().default(true),
});

const updateNoticeSchema = createNoticeSchema.partial().extend({
  isActive: z.boolean().optional(),
});

router.use(protect);

router.get('/', noticeController.listNotices);
router.post('/', authorize('admin'), validate(createNoticeSchema), noticeController.createNotice);
router.patch('/:id', authorize('admin'), validate(updateNoticeSchema), noticeController.updateNotice);
router.delete('/:id', authorize('admin'), noticeController.deleteNotice);

module.exports = router;
