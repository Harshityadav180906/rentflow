const MeterReading = require('../models/MeterReading');
const Room = require('../models/Room');
const TenantProfile = require('../models/TenantProfile');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const meterService = require('../services/meterService');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');

// GET /api/meters
const listReadings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 30);
  const filter = {};

  if (req.user.role === 'tenant') {
    const profile = await TenantProfile.findOne({ user: req.user._id }).select('room');
    if (!profile) return res.json({ success: true, data: [], pagination: buildPaginationMeta(0, page, limit) });
    filter.room = profile.room;
  } else {
    if (req.query.building) filter.building = req.query.building;
    if (req.query.room) filter.room = req.query.room;
  }

  if (req.query.utilityType) filter.utilityType = req.query.utilityType;
  if (req.query.billingMonth) filter.billingMonth = req.query.billingMonth;
  if (req.query.source) filter.source = req.query.source;

  const [readings, total] = await Promise.all([
    MeterReading.find(filter)
      .sort({ readingDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('building', 'name code')
      .populate('floor', 'label floorNumber')
      .populate('room', 'roomNumber electricityMeterId waterMeterId')
      .populate({
        path: 'tenant',
        select: 'user',
        populate: { path: 'user', select: 'name' },
      })
      .populate('bill', 'billNumber status'),
    MeterReading.countDocuments(filter),
  ]);

  return res.json({
    success: true,
    data: readings,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

// GET /api/meters/latest/:roomId
const getLatestByRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.roomId).populate(
    'building',
    'electricityRatePerUnit waterRatePerUnit'
  );
  if (!room) throw ApiError.notFound('Room not found.');

  const [lastElectricity, lastWater] = await Promise.all([
    MeterReading.findOne({ room: room._id, utilityType: 'electricity' }).sort({
      readingDate: -1,
      createdAt: -1,
    }),
    MeterReading.findOne({ room: room._id, utilityType: 'water' }).sort({
      readingDate: -1,
      createdAt: -1,
    }),
  ]);

  res.json({
    success: true,
    data: {
      roomId: room._id,
      roomNumber: room.roomNumber,
      electricity: {
        previousReading: lastElectricity?.currentReading ?? room.lastElectricityReading ?? 0,
        ratePerUnit: room.electricityRatePerUnit ?? room.building?.electricityRatePerUnit ?? 8,
        meterId: room.electricityMeterId || '',
        lastRecordedAt: lastElectricity?.readingDate || null,
      },
      water: {
        previousReading: lastWater?.currentReading ?? room.lastWaterReading ?? 0,
        ratePerUnit: room.waterRatePerUnit ?? room.building?.waterRatePerUnit ?? 40,
        meterId: room.waterMeterId || '',
        lastRecordedAt: lastWater?.readingDate || null,
      },
    },
  });
});

// POST /api/meters (Admin manual reading entry)
const createManualReading = asyncHandler(async (req, res) => {
  const reading = await meterService.recordReading({
    ...req.body,
    source: 'manual',
    recordedBy: req.user._id,
  });

  const populated = await MeterReading.findById(reading._id)
    .populate('building', 'name code')
    .populate('room', 'roomNumber');

  res.status(201).json({
    success: true,
    message: `${reading.utilityType} meter reading recorded (${reading.unitsConsumed} units).`,
    data: populated,
  });
});

/**
 * POST /api/meters/auto-reading
 * Extensible webhook endpoint for IoT / smart meters.
 * Authenticated via `x-iot-api-key` header OR Admin Bearer token.
 * Accepts either a single reading object or `{ readings: [...] }` batch array.
 */
const ingestAutoReading = asyncHandler(async (req, res) => {
  const items = Array.isArray(req.body.readings) ? req.body.readings : [req.body];

  if (!items.length) {
    throw ApiError.badRequest('No meter reading payload provided.');
  }

  const results = [];
  const errors = [];

  for (const item of items) {
    try {
      const reading = await meterService.recordReading({
        roomId: item.roomId,
        meterId: item.meterId,
        utilityType: item.utilityType,
        previousReading: item.previousReading,
        currentReading: item.readingValue ?? item.currentReading,
        ratePerUnit: item.ratePerUnit,
        billingMonth: item.billingMonth,
        readingDate: item.recordedAt || item.readingDate || new Date(),
        source: 'iot',
        deviceId: item.deviceId || item.meterId || '',
        recordedBy: req.user?._id || null,
        notes: item.notes || 'Auto-ingested from smart meter API',
        rawPayload: item,
      });
      results.push(reading);
    } catch (err) {
      errors.push({
        meterId: item.meterId || item.roomId || 'unknown',
        message: err.message,
      });
    }
  }

  const statusCode = results.length > 0 ? 201 : 400;
  res.status(statusCode).json({
    success: results.length > 0,
    message: `Processed ${results.length} automated reading(s)${errors.length ? `, ${errors.length} failed` : ''}.`,
    data: {
      ingestedCount: results.length,
      failedCount: errors.length,
      readings: results,
      errors,
    },
  });
});

// DELETE /api/meters/:id (Admin, only if not attached to a bill)
const deleteReading = asyncHandler(async (req, res) => {
  const reading = await MeterReading.findById(req.params.id);
  if (!reading) throw ApiError.notFound('Meter reading not found.');
  if (reading.bill) {
    throw ApiError.conflict('Cannot delete a meter reading already linked to a generated bill.');
  }

  await reading.deleteOne();
  res.json({ success: true, message: 'Meter reading deleted.' });
});

module.exports = {
  listReadings,
  getLatestByRoom,
  createManualReading,
  ingestAutoReading,
  deleteReading,
};
