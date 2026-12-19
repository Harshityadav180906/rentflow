const MaintenanceTicket = require('../models/MaintenanceTicket');
const TenantProfile = require('../models/TenantProfile');
const Room = require('../models/Room');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { uploadFile } = require('../services/storageService');
const notificationService = require('../services/notificationService');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

const generateTicketNumber = () => {
  const ts = Date.now().toString().slice(-6);
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `TKT-${ts}-${rand}`;
};

const populateTicket = (query) =>
  query
    .populate('user', 'name email phone')
    .populate('building', 'name code')
    .populate('floor', 'label floorNumber')
    .populate('room', 'roomNumber')
    .populate('statusHistory.updatedBy', 'name role');

// GET /api/tickets
const listTickets = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 25);
  const filter = {};

  if (req.user.role === 'tenant') {
    filter.user = req.user._id;
  } else {
    if (req.query.building) filter.building = req.query.building;
    if (req.query.room) filter.room = req.query.room;
    if (req.query.tenant) filter.tenant = req.query.tenant;
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.category) filter.category = req.query.category;
  if (req.query.priority) filter.priority = req.query.priority;

  const [tickets, total] = await Promise.all([
    populateTicket(
      MaintenanceTicket.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
    ),
    MaintenanceTicket.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: tickets,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

// GET /api/tickets/:id
const getTicketById = asyncHandler(async (req, res) => {
  const ticket = await populateTicket(MaintenanceTicket.findById(req.params.id));
  if (!ticket) throw ApiError.notFound('Maintenance ticket not found.');

  if (req.user.role === 'tenant' && ticket.user._id.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden();
  }

  res.json({ success: true, data: ticket });
});

// POST /api/tickets (Tenant raises complaint with optional photo uploads)
const createTicket = asyncHandler(async (req, res) => {
  const { category, priority = 'Medium', title, description, tenantId } = req.body;

  let profile = null;
  if (req.user.role === 'admin' && tenantId) {
    profile = await TenantProfile.findById(tenantId);
  } else {
    profile = await TenantProfile.findOne({ user: req.user._id });
  }

  if (!profile) {
    throw ApiError.badRequest('Active tenant profile required to raise a maintenance ticket.');
  }

  const photos = [];
  if (Array.isArray(req.files) && req.files.length > 0) {
    for (const file of req.files) {
      const uploaded = await uploadFile(file, 'tickets');
      if (uploaded) {
        photos.push({
          url: uploaded.url,
          publicId: uploaded.publicId,
          fileName: uploaded.fileName,
        });
      }
    }
  }

  const ticket = await MaintenanceTicket.create({
    ticketNumber: generateTicketNumber(),
    tenant: profile._id,
    user: profile.user,
    building: profile.building,
    floor: profile.floor,
    room: profile.room,
    category,
    priority,
    title: title.trim(),
    description: description.trim(),
    photos,
    status: 'Open',
    statusHistory: [
      {
        status: 'Open',
        note: 'Ticket raised',
        updatedBy: req.user._id,
        updatedAt: new Date(),
      },
    ],
  });

  const room = await Room.findById(profile.room).select('roomNumber');
  notificationService
    .notifyTicketCreated(ticket, req.user.name, room?.roomNumber || 'Unit')
    .catch((err) => console.warn('[Ticket] Admin alert error:', err.message));

  const populated = await populateTicket(MaintenanceTicket.findById(ticket._id));

  res.status(201).json({
    success: true,
    message: `Maintenance ticket ${ticket.ticketNumber} created.`,
    data: populated,
  });
});

// PATCH /api/tickets/:id/status (Admin updates status Open -> In Progress -> Resolved)
const updateTicketStatus = asyncHandler(async (req, res) => {
  const { status, adminNotes, resolutionNote, priority } = req.body;

  const ticket = await MaintenanceTicket.findById(req.params.id);
  if (!ticket) throw ApiError.notFound('Maintenance ticket not found.');

  const prevStatus = ticket.status;
  if (status) ticket.status = status;
  if (priority) ticket.priority = priority;
  if (adminNotes !== undefined) ticket.adminNotes = adminNotes;
  if (resolutionNote !== undefined) ticket.resolutionNote = resolutionNote;

  if (status === 'Resolved') {
    ticket.resolvedAt = new Date();
  } else if (status && status !== 'Resolved') {
    ticket.resolvedAt = null;
  }

  const historyNote = resolutionNote || adminNotes || `Status updated to ${ticket.status}`;
  ticket.statusHistory.push({
    status: ticket.status,
    note: historyNote,
    updatedBy: req.user._id,
    updatedAt: new Date(),
  });

  await ticket.save();

  if (status && status !== prevStatus) {
    notificationService
      .notifyTicketUpdated(ticket, status, resolutionNote || adminNotes || '')
      .catch((err) => console.warn('[Ticket] Tenant notification error:', err.message));
  }

  const populated = await populateTicket(MaintenanceTicket.findById(ticket._id));

  res.json({
    success: true,
    message: `Ticket status updated to ${ticket.status}.`,
    data: populated,
  });
});

// DELETE /api/tickets/:id
const deleteTicket = asyncHandler(async (req, res) => {
  const ticket = await MaintenanceTicket.findById(req.params.id);
  if (!ticket) throw ApiError.notFound('Maintenance ticket not found.');

  const isOwner = ticket.user.toString() === req.user._id.toString();
  if (req.user.role !== 'admin' && (!isOwner || ticket.status !== 'Open')) {
    throw ApiError.forbidden('Tenants can only delete their own Open tickets.');
  }

  await ticket.deleteOne();
  res.json({ success: true, message: 'Maintenance ticket deleted.' });
});

module.exports = {
  listTickets,
  getTicketById,
  createTicket,
  updateTicketStatus,
  deleteTicket,
};
