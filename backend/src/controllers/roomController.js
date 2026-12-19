const Room = require('../models/Room');
const Building = require('../models/Building');
const Floor = require('../models/Floor');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/rooms
const listRooms = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.building) filter.building = req.query.building;
  if (req.query.floor) filter.floor = req.query.floor;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.type) filter.type = req.query.type;
  if (req.query.search) {
    filter.roomNumber = { $regex: req.query.search.trim(), $options: 'i' };
  }

  const rooms = await Room.find(filter)
    .populate('building', 'name code electricityRatePerUnit waterRatePerUnit')
    .populate('floor', 'floorNumber label')
    .populate({
      path: 'currentTenant',
      select: 'user rentAmount securityDeposit moveInDate status dueDay',
      populate: { path: 'user', select: 'name email phone' },
    })
    .sort({ roomNumber: 1 });

  res.json({ success: true, data: rooms });
});

// GET /api/rooms/:id
const getRoomById = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id)
    .populate('building', 'name code address electricityRatePerUnit waterRatePerUnit defaultDueDay')
    .populate('floor', 'floorNumber label')
    .populate({
      path: 'currentTenant',
      populate: { path: 'user', select: 'name email phone' },
    });

  if (!room) throw ApiError.notFound('Room not found.');

  res.json({ success: true, data: room });
});

// POST /api/rooms
const createRoom = asyncHandler(async (req, res) => {
  const [building, floor] = await Promise.all([
    Building.findById(req.body.building),
    Floor.findById(req.body.floor),
  ]);

  if (!building) throw ApiError.notFound('Building not found.');
  if (!floor || floor.building.toString() !== building._id.toString()) {
    throw ApiError.badRequest('Selected floor does not belong to this building.');
  }

  const payload = { ...req.body };
  if (!payload.electricityMeterId) delete payload.electricityMeterId;
  if (!payload.waterMeterId) delete payload.waterMeterId;

  const room = await Room.create(payload);
  const populated = await Room.findById(room._id)
    .populate('building', 'name code')
    .populate('floor', 'floorNumber label');

  res.status(201).json({
    success: true,
    message: 'Room created successfully.',
    data: populated,
  });
});

// PATCH /api/rooms/:id
const updateRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) throw ApiError.notFound('Room not found.');

  const updates = { ...req.body };
  if (updates.electricityMeterId === '') updates.electricityMeterId = undefined;
  if (updates.waterMeterId === '') updates.waterMeterId = undefined;

  if (updates.floor && updates.floor !== room.floor.toString()) {
    const targetBuilding = updates.building || room.building.toString();
    const floor = await Floor.findById(updates.floor);
    if (!floor || floor.building.toString() !== targetBuilding) {
      throw ApiError.badRequest('Floor does not belong to the specified building.');
    }
  }

  Object.assign(room, updates);
  await room.save();

  const populated = await Room.findById(room._id)
    .populate('building', 'name code')
    .populate('floor', 'floorNumber label')
    .populate({
      path: 'currentTenant',
      populate: { path: 'user', select: 'name email phone' },
    });

  res.json({
    success: true,
    message: 'Room updated successfully.',
    data: populated,
  });
});

// DELETE /api/rooms/:id
const deleteRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) throw ApiError.notFound('Room not found.');

  if (room.currentTenant) {
    throw ApiError.conflict('Cannot delete an occupied room. Move out or reassign the tenant first.');
  }

  await room.deleteOne();
  res.json({ success: true, message: 'Room deleted successfully.' });
});

module.exports = {
  listRooms,
  getRoomById,
  createRoom,
  updateRoom,
  deleteRoom,
};
