const Building = require('../models/Building');
const Floor = require('../models/Floor');
const Room = require('../models/Room');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/buildings
const listBuildings = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.active !== undefined) {
    filter.isActive = req.query.active === 'true';
  }

  const buildings = await Building.find(filter).sort({ createdAt: -1 }).lean();
  const buildingIds = buildings.map((b) => b._id);

  const [floorCounts, roomStats] = await Promise.all([
    Floor.aggregate([
      { $match: { building: { $in: buildingIds } } },
      { $group: { _id: '$building', count: { $sum: 1 } } },
    ]),
    Room.aggregate([
      { $match: { building: { $in: buildingIds } } },
      {
        $group: {
          _id: { building: '$building', status: '$status' },
          count: { $sum: 1 },
        },
      },
    ]),
  ]);

  const floorCountMap = new Map(floorCounts.map((f) => [f._id.toString(), f.count]));
  const roomMap = new Map();
  for (const row of roomStats) {
    const key = row._id.building.toString();
    if (!roomMap.has(key)) {
      roomMap.set(key, { total: 0, Occupied: 0, Vacant: 0, Maintenance: 0 });
    }
    const bucket = roomMap.get(key);
    bucket[row._id.status] = row.count;
    bucket.total += row.count;
  }

  const enriched = buildings.map((b) => {
    const id = b._id.toString();
    const stats = roomMap.get(id) || { total: 0, Occupied: 0, Vacant: 0, Maintenance: 0 };
    return {
      ...b,
      floorCount: floorCountMap.get(id) || 0,
      roomStats: stats,
    };
  });

  res.json({ success: true, data: enriched });
});

// GET /api/buildings/:id
const getBuildingById = asyncHandler(async (req, res) => {
  const building = await Building.findById(req.params.id).lean();
  if (!building) throw ApiError.notFound('Building not found.');

  const floors = await Floor.find({ building: building._id })
    .sort({ floorNumber: 1 })
    .lean();

  const rooms = await Room.find({ building: building._id })
    .populate({
      path: 'currentTenant',
      select: 'user rentAmount status moveInDate',
      populate: { path: 'user', select: 'name phone email' },
    })
    .sort({ roomNumber: 1 })
    .lean();

  const roomsByFloor = new Map();
  for (const room of rooms) {
    const key = room.floor.toString();
    if (!roomsByFloor.has(key)) roomsByFloor.set(key, []);
    roomsByFloor.get(key).push(room);
  }

  const floorsWithRooms = floors.map((floor) => ({
    ...floor,
    rooms: roomsByFloor.get(floor._id.toString()) || [],
  }));

  res.json({
    success: true,
    data: {
      ...building,
      floors: floorsWithRooms,
    },
  });
});

// POST /api/buildings
const createBuilding = asyncHandler(async (req, res) => {
  const building = await Building.create(req.body);
  res.status(201).json({
    success: true,
    message: 'Building created successfully.',
    data: building,
  });
});

// PATCH /api/buildings/:id
const updateBuilding = asyncHandler(async (req, res) => {
  const building = await Building.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!building) throw ApiError.notFound('Building not found.');

  res.json({
    success: true,
    message: 'Building updated successfully.',
    data: building,
  });
});

// DELETE /api/buildings/:id
const deleteBuilding = asyncHandler(async (req, res) => {
  const roomCount = await Room.countDocuments({ building: req.params.id });
  if (roomCount > 0) {
    throw ApiError.conflict(
      'Cannot delete a building that still has rooms. Remove rooms first or mark the building inactive.'
    );
  }

  const building = await Building.findByIdAndDelete(req.params.id);
  if (!building) throw ApiError.notFound('Building not found.');
  await Floor.deleteMany({ building: building._id });

  res.json({ success: true, message: 'Building deleted successfully.' });
});

// --- Floor Controllers ---

// GET /api/buildings/:buildingId/floors
const listFloors = asyncHandler(async (req, res) => {
  const floors = await Floor.find({ building: req.params.buildingId })
    .sort({ floorNumber: 1 })
    .lean();

  const rooms = await Room.find({ building: req.params.buildingId }).select('floor status').lean();
  const countMap = new Map();
  for (const r of rooms) {
    const key = r.floor.toString();
    if (!countMap.has(key)) countMap.set(key, { total: 0, Occupied: 0, Vacant: 0, Maintenance: 0 });
    const entry = countMap.get(key);
    entry.total += 1;
    entry[r.status] += 1;
  }

  res.json({
    success: true,
    data: floors.map((f) => ({
      ...f,
      roomStats: countMap.get(f._id.toString()) || { total: 0, Occupied: 0, Vacant: 0, Maintenance: 0 },
    })),
  });
});

// POST /api/buildings/:buildingId/floors
const createFloor = asyncHandler(async (req, res) => {
  const building = await Building.findById(req.params.buildingId);
  if (!building) throw ApiError.notFound('Building not found.');

  const floor = await Floor.create({
    building: building._id,
    floorNumber: req.body.floorNumber,
    label: req.body.label,
    notes: req.body.notes || '',
  });

  // Update building totalFloors count
  const totalFloors = await Floor.countDocuments({ building: building._id });
  building.totalFloors = totalFloors;
  await building.save();

  res.status(201).json({
    success: true,
    message: 'Floor added successfully.',
    data: floor,
  });
});

// PATCH /api/buildings/:buildingId/floors/:floorId
const updateFloor = asyncHandler(async (req, res) => {
  const floor = await Floor.findOneAndUpdate(
    { _id: req.params.floorId, building: req.params.buildingId },
    req.body,
    { new: true, runValidators: true }
  );
  if (!floor) throw ApiError.notFound('Floor not found.');

  res.json({ success: true, message: 'Floor updated successfully.', data: floor });
});

// DELETE /api/buildings/:buildingId/floors/:floorId
const deleteFloor = asyncHandler(async (req, res) => {
  const roomCount = await Room.countDocuments({ floor: req.params.floorId });
  if (roomCount > 0) {
    throw ApiError.conflict('Cannot delete a floor that contains rooms.');
  }

  const floor = await Floor.findOneAndDelete({
    _id: req.params.floorId,
    building: req.params.buildingId,
  });
  if (!floor) throw ApiError.notFound('Floor not found.');

  const totalFloors = await Floor.countDocuments({ building: req.params.buildingId });
  await Building.findByIdAndUpdate(req.params.buildingId, { totalFloors });

  res.json({ success: true, message: 'Floor deleted successfully.' });
});

module.exports = {
  listBuildings,
  getBuildingById,
  createBuilding,
  updateBuilding,
  deleteBuilding,
  listFloors,
  createFloor,
  updateFloor,
  deleteFloor,
};
