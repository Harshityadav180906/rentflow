const Notice = require('../models/Notice');
const TenantProfile = require('../models/TenantProfile');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const notificationService = require('../services/notificationService');

// GET /api/notices
const listNotices = asyncHandler(async (req, res) => {
  const now = new Date();
  const filter = { isActive: true };

  if (req.user.role === 'tenant') {
    const profile = await TenantProfile.findOne({ user: req.user._id }).select('building');
    filter.$or = [{ building: null }];
    if (profile?.building) filter.$or.push({ building: profile.building });
    filter.$and = [{ $or: [{ expiresAt: null }, { expiresAt: { $gte: now } }] }];
  } else {
    if (req.query.includeInactive === 'true') delete filter.isActive;
    if (req.query.building) filter.building = req.query.building;
    if (req.query.category) filter.category = req.query.category;
  }

  const notices = await Notice.find(filter)
    .sort({ isPinned: -1, createdAt: -1 })
    .populate('building', 'name code')
    .populate('createdBy', 'name role');

  res.json({ success: true, data: notices });
});

// POST /api/notices (Admin posts building-wide notice + broadcast push)
const createNotice = asyncHandler(async (req, res) => {
  const {
    title,
    body,
    category = 'General',
    priority = 'Normal',
    building = null,
    isPinned = false,
    expiresAt = null,
    sendPush = true,
  } = req.body;

  const notice = await Notice.create({
    title: title.trim(),
    body: body.trim(),
    category,
    priority,
    building: building || null,
    isPinned: Boolean(isPinned),
    expiresAt: expiresAt ? new Date(expiresAt) : null,
    createdBy: req.user._id,
    isActive: true,
  });

  let broadcast = { recipientsCount: 0 };
  if (sendPush) {
    try {
      broadcast = await notificationService.broadcastNotice(notice);
    } catch (err) {
      console.warn('[Notice] Broadcast error:', err.message);
    }
  }

  const populated = await Notice.findById(notice._id)
    .populate('building', 'name code')
    .populate('createdBy', 'name role');

  res.status(201).json({
    success: true,
    message: `Notice posted and broadcast to ${broadcast.recipientsCount} tenant(s).`,
    data: populated,
    broadcast,
  });
});

// PATCH /api/notices/:id (Admin)
const updateNotice = asyncHandler(async (req, res) => {
  const updates = { ...req.body };
  if (updates.building === '') updates.building = null;
  if (updates.expiresAt === '') updates.expiresAt = null;
  else if (updates.expiresAt) updates.expiresAt = new Date(updates.expiresAt);

  const notice = await Notice.findByIdAndUpdate(req.params.id, updates, {
    new: true,
    runValidators: true,
  })
    .populate('building', 'name code')
    .populate('createdBy', 'name role');

  if (!notice) throw ApiError.notFound('Notice not found.');

  res.json({
    success: true,
    message: 'Notice updated successfully.',
    data: notice,
  });
});

// DELETE /api/notices/:id (Admin)
const deleteNotice = asyncHandler(async (req, res) => {
  const notice = await Notice.findByIdAndDelete(req.params.id);
  if (!notice) throw ApiError.notFound('Notice not found.');

  res.json({ success: true, message: 'Notice deleted successfully.' });
});

module.exports = {
  listNotices,
  createNotice,
  updateNotice,
  deleteNotice,
};
