const Room = require('../models/Room');
const Building = require('../models/Building');
const TenantProfile = require('../models/TenantProfile');
const MeterReading = require('../models/MeterReading');
const AppSettings = require('../models/AppSettings');
const ApiError = require('../utils/ApiError');
const { roundMoney } = require('../utils/money');
const { getDatePartsInTz, getMonthKey } = require('../utils/dateUtils');
const env = require('../config/env');

/**
 * Resolves effective per-unit rate with precedence:
 * tenant override -> room override -> building default -> global settings default
 */
const resolveUtilityRate = ({ utilityType, tenant, room, building, settings }) => {
  if (utilityType === 'electricity') {
    if (tenant?.electricityRateOverride !== null && tenant?.electricityRateOverride !== undefined) {
      return Number(tenant.electricityRateOverride);
    }
    if (room?.electricityRatePerUnit !== null && room?.electricityRatePerUnit !== undefined) {
      return Number(room.electricityRatePerUnit);
    }
    if (building?.electricityRatePerUnit !== undefined) {
      return Number(building.electricityRatePerUnit);
    }
    return Number(settings?.defaultElectricityRate ?? env.defaults.electricityRate);
  }

  if (tenant?.waterRateOverride !== null && tenant?.waterRateOverride !== undefined) {
    return Number(tenant.waterRateOverride);
  }
  if (room?.waterRatePerUnit !== null && room?.waterRatePerUnit !== undefined) {
    return Number(room.waterRatePerUnit);
  }
  if (building?.waterRatePerUnit !== undefined) {
    return Number(building.waterRatePerUnit);
  }
  return Number(settings?.defaultWaterRate ?? env.defaults.waterRate);
};

const getLatestPreviousReading = async (roomId, utilityType, fallback = 0) => {
  const latest = await MeterReading.findOne({ room: roomId, utilityType })
    .sort({ readingDate: -1, createdAt: -1 })
    .lean();
  return latest ? Number(latest.currentReading) : Number(fallback || 0);
};

/**
 * Records a manual or IoT smart meter reading and updates the room's last reading cache.
 */
const recordReading = async ({
  roomId,
  meterId,
  utilityType,
  previousReading,
  currentReading,
  ratePerUnit,
  billingMonth,
  readingDate,
  source = 'manual',
  deviceId = '',
  recordedBy = null,
  notes = '',
  rawPayload = null,
}) => {
  let room = null;
  if (roomId) {
    room = await Room.findById(roomId);
  } else if (meterId) {
    const cleanMeterId = String(meterId).trim().toUpperCase();
    const query =
      utilityType === 'water'
        ? { waterMeterId: cleanMeterId }
        : utilityType === 'electricity'
          ? { electricityMeterId: cleanMeterId }
          : { $or: [{ electricityMeterId: cleanMeterId }, { waterMeterId: cleanMeterId }] };
    room = await Room.findOne(query);

    if (room && !utilityType) {
      utilityType = room.waterMeterId === cleanMeterId ? 'water' : 'electricity';
    }
  }

  if (!room) {
    throw ApiError.notFound('Room or smart meter ID not found.');
  }

  if (!['electricity', 'water'].includes(utilityType)) {
    throw ApiError.badRequest('utilityType must be "electricity" or "water".');
  }

  const [building, tenant, settings] = await Promise.all([
    Building.findById(room.building),
    room.currentTenant ? TenantProfile.findById(room.currentTenant) : Promise.resolve(null),
    AppSettings.getSingleton(),
  ]);

  const fallbackPrev =
    utilityType === 'electricity' ? room.lastElectricityReading : room.lastWaterReading;
  const resolvedPrev =
    previousReading !== undefined && previousReading !== null && previousReading !== ''
      ? Number(previousReading)
      : await getLatestPreviousReading(room._id, utilityType, fallbackPrev);

  const curr = Number(currentReading);
  if (!Number.isFinite(curr) || curr < 0) {
    throw ApiError.badRequest('currentReading must be a non-negative number.');
  }
  if (curr < resolvedPrev) {
    throw ApiError.badRequest(
      `Current reading (${curr}) cannot be less than previous reading (${resolvedPrev}).`
    );
  }

  const resolvedRate =
    ratePerUnit !== undefined && ratePerUnit !== null && ratePerUnit !== ''
      ? Number(ratePerUnit)
      : resolveUtilityRate({ utilityType, tenant, room, building, settings });

  const unitsConsumed = roundMoney(curr - resolvedPrev);
  const amount = roundMoney(unitsConsumed * resolvedRate);

  const dateObj = readingDate ? new Date(readingDate) : new Date();
  const tzParts = getDatePartsInTz(dateObj, env.timezone);
  const resolvedMonth = billingMonth || getMonthKey(tzParts.year, tzParts.month);

  const resolvedMeterId =
    meterId ||
    (utilityType === 'electricity' ? room.electricityMeterId : room.waterMeterId) ||
    '';

  const reading = await MeterReading.create({
    building: room.building,
    floor: room.floor,
    room: room._id,
    tenant: tenant ? tenant._id : null,
    utilityType,
    meterId: String(resolvedMeterId).trim().toUpperCase(),
    previousReading: resolvedPrev,
    currentReading: curr,
    unitsConsumed,
    ratePerUnit: resolvedRate,
    amount,
    billingMonth: resolvedMonth,
    readingDate: dateObj,
    source,
    deviceId,
    recordedBy,
    notes,
    rawPayload,
  });

  if (utilityType === 'electricity') {
    room.lastElectricityReading = curr;
  } else {
    room.lastWaterReading = curr;
  }
  await room.save();

  return reading;
};

module.exports = {
  resolveUtilityRate,
  getLatestPreviousReading,
  recordReading,
};
