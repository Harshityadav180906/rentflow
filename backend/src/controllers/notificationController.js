const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const notificationService = require('../services/notificationService');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

// GET /api/notifications
const listMyNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 30);
  const filter = { user: req.user._id };

  if (req.query.unreadOnly === 'true') {
    filter.isRead = false;
  }
  if (req.query.type) {
    filter.type = req.query.type;
  }

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user._id, isRead: false }),
  ]);

  res.json({
    success: true,
    data: notifications,
    unreadCount,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

// GET /api/notifications/unread-count
const getUnreadCount = asyncHandler(async (req, res) => {
  const unreadCount = await Notification.countDocuments({
    user: req.user._id,
    isRead: false,
  });
  res.json({ success: true, data: { unreadCount } });
});

// PATCH /api/notifications/:id/read
const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { isRead: true, readAt: new Date() },
    { new: true }
  );
  if (!notification) throw ApiError.notFound('Notification not found.');

  res.json({ success: true, data: notification });
});

// PATCH /api/notifications/read-all
const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await Notification.updateMany(
    { user: req.user._id, isRead: false },
    { isRead: true, readAt: new Date() }
  );

  res.json({
    success: true,
    message: 'All notifications marked as read.',
    data: { modifiedCount: result.modifiedCount },
  });
});

// DELETE /api/notifications/:id
const deleteNotification = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
  });
  if (!notification) throw ApiError.notFound('Notification not found.');

  res.json({ success: true, message: 'Notification deleted.' });
});

// POST /api/notifications/test (Send test push to self or target user)
const sendTestPush = asyncHandler(async (req, res) => {
  const targetUserId = req.body.userId || req.user._id;
  const notification = await notificationService.createAndSend({
    userId: targetUserId,
    title: req.body.title || 'RentFlow Test Notification',
    body: req.body.body || 'Push & in-app notification engine is working properly.',
    type: 'system',
    data: { test: true },
  });

  if (!notification) throw ApiError.notFound('Target active user not found.');

  res.json({
    success: true,
    message: `Test notification dispatched (pushStatus: ${notification.pushStatus}).`,
    data: notification,
  });
});

module.exports = {
  listMyNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  sendTestPush,
};
