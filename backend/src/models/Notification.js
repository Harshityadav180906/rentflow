const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    body: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    type: {
      type: String,
      enum: [
        'bill_generated',
        'rent_due_3d',
        'rent_due_today',
        'rent_overdue_1d',
        'rent_overdue_5d',
        'payment_submitted',
        'payment_approved',
        'payment_rejected',
        'ticket_created',
        'ticket_updated',
        'notice_broadcast',
        'system',
      ],
      default: 'system',
      index: true,
    },
    data: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    readAt: {
      type: Date,
      default: null,
    },
    pushStatus: {
      type: String,
      enum: ['pending', 'sent', 'skipped', 'failed'],
      default: 'pending',
    },
    pushChannel: {
      type: String,
      enum: ['expo', 'fcm', 'both', 'none'],
      default: 'none',
    },
    pushError: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
