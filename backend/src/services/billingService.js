const Bill = require('../models/Bill');
const TenantProfile = require('../models/TenantProfile');
const MeterReading = require('../models/MeterReading');
const AppSettings = require('../models/AppSettings');
const Building = require('../models/Building');
const Room = require('../models/Room');
const Floor = require('../models/Floor');
const ApiError = require('../utils/ApiError');
const notificationService = require('./notificationService');
const { generateRentReceiptPdf } = require('./pdfService');
const { roundMoney, calculateLateFee } = require('../utils/money');
const {
  getDatePartsInTz,
  getMonthKey,
  parseMonthKey,
  buildDueDate,
  diffCalendarDays,
} = require('../utils/dateUtils');
const env = require('../config/env');

const generateBillNumber = (monthKey, roomNumber, suffix = '') => {
  const cleanMonth = monthKey.replace('-', '');
  const cleanRoom = String(roomNumber || 'UNIT').replace(/[^A-Z0-9]/gi, '').toUpperCase();
  const tail = suffix ? `-${suffix}` : '';
  return `RF-${cleanMonth}-${cleanRoom}${tail}`;
};

const generateReceiptNumber = (prefix = 'RF', monthKey = '') => {
  const cleanMonth = monthKey ? monthKey.replace('-', '') : new Date().toISOString().slice(0, 7).replace('-', '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  const ts = Date.now().toString().slice(-4);
  return `${prefix}-RCP-${cleanMonth}-${ts}${rand}`;
};

const recalculateBillTotals = (bill) => {
  const elecAmt = roundMoney(bill.electricity?.amount || 0);
  const waterAmt = roundMoney(bill.water?.amount || 0);
  const otherAmt = roundMoney(
    (bill.otherCharges || []).reduce((sum, item) => sum + (Number(item.amount) || 0), 0)
  );
  const baseRent = roundMoney(bill.baseRent || 0);
  const lateFee = roundMoney(bill.lateFee || 0);
  const discount = roundMoney(bill.discount || 0);

  bill.utilityTotal = roundMoney(elecAmt + waterAmt);
  bill.subtotal = roundMoney(baseRent + bill.utilityTotal + otherAmt);
  bill.totalAmount = roundMoney(Math.max(0, bill.subtotal + lateFee - discount));
  bill.paidAmount = roundMoney(bill.paidAmount || 0);
  bill.balanceDue = roundMoney(Math.max(0, bill.totalAmount - bill.paidAmount));
  return bill;
};

/**
 * Generates a single monthly bill for a tenant (idempotent per tenant + billingMonth).
 */
const generateBillForTenant = async ({
  tenantId,
  billingMonth,
  electricity = null,
  water = null,
  otherCharges = [],
  lateFee = 0,
  discount = 0,
  dueDate = null,
  notes = '',
  generatedBy = 'manual',
  sendNotification = true,
}) => {
  const tzNow = getDatePartsInTz(new Date(), env.timezone);
  const monthKey = billingMonth || getMonthKey(tzNow.year, tzNow.month);
  const parsed = parseMonthKey(monthKey);
  if (!parsed) {
    throw ApiError.badRequest('billingMonth must be in YYYY-MM format.');
  }

  const tenant = await TenantProfile.findById(tenantId)
    .populate('user', 'name email phone isActive')
    .populate('building')
    .populate('floor')
    .populate('room');

  if (!tenant) throw ApiError.notFound('Tenant profile not found.');

  const existing = await Bill.findOne({ tenant: tenant._id, billingMonth: monthKey });
  if (existing) {
    return { bill: existing, created: false };
  }

  const settings = await AppSettings.getSingleton();

  // Resolve electricity breakdown (explicit input > latest unbilled reading in month > zero)
  let elecData = { previousReading: 0, currentReading: 0, units: 0, ratePerUnit: 0, amount: 0, meterReadingRef: null };
  let linkedElecReading = null;
  if (electricity && Number.isFinite(Number(electricity.amount))) {
    const prev = Number(electricity.previousReading || 0);
    const curr = Number(electricity.currentReading || prev);
    const units = roundMoney(electricity.units !== undefined ? Number(electricity.units) : Math.max(0, curr - prev));
    const rate = Number(electricity.ratePerUnit ?? tenant.electricityRateOverride ?? tenant.room?.electricityRatePerUnit ?? tenant.building?.electricityRatePerUnit ?? settings.defaultElectricityRate);
    elecData = {
      previousReading: prev,
      currentReading: curr,
      units,
      ratePerUnit: rate,
      amount: roundMoney(electricity.amount),
      meterReadingRef: null,
    };
  } else {
    linkedElecReading = await MeterReading.findOne({
      room: tenant.room._id,
      utilityType: 'electricity',
      billingMonth: monthKey,
      bill: null,
    }).sort({ readingDate: -1, createdAt: -1 });

    if (linkedElecReading) {
      elecData = {
        previousReading: linkedElecReading.previousReading,
        currentReading: linkedElecReading.currentReading,
        units: linkedElecReading.unitsConsumed,
        ratePerUnit: linkedElecReading.ratePerUnit,
        amount: linkedElecReading.amount,
        meterReadingRef: linkedElecReading._id,
      };
    }
  }

  // Resolve water breakdown
  let waterData = { previousReading: 0, currentReading: 0, units: 0, ratePerUnit: 0, amount: 0, meterReadingRef: null };
  let linkedWaterReading = null;
  if (water && Number.isFinite(Number(water.amount))) {
    const prev = Number(water.previousReading || 0);
    const curr = Number(water.currentReading || prev);
    const units = roundMoney(water.units !== undefined ? Number(water.units) : Math.max(0, curr - prev));
    const rate = Number(water.ratePerUnit ?? tenant.waterRateOverride ?? tenant.room?.waterRatePerUnit ?? tenant.building?.waterRatePerUnit ?? settings.defaultWaterRate);
    waterData = {
      previousReading: prev,
      currentReading: curr,
      units,
      ratePerUnit: rate,
      amount: roundMoney(water.amount),
      meterReadingRef: null,
    };
  } else {
    linkedWaterReading = await MeterReading.findOne({
      room: tenant.room._id,
      utilityType: 'water',
      billingMonth: monthKey,
      bill: null,
    }).sort({ readingDate: -1, createdAt: -1 });

    if (linkedWaterReading) {
      waterData = {
        previousReading: linkedWaterReading.previousReading,
        currentReading: linkedWaterReading.currentReading,
        units: linkedWaterReading.unitsConsumed,
        ratePerUnit: linkedWaterReading.ratePerUnit,
        amount: linkedWaterReading.amount,
        meterReadingRef: linkedWaterReading._id,
      };
    }
  }

  const dueDay = tenant.dueDay || tenant.building?.defaultDueDay || settings.defaultDueDay || 5;
  const resolvedDueDate = dueDate ? new Date(dueDate) : buildDueDate(parsed.year, parsed.month, dueDay);

  let billNumber = generateBillNumber(monthKey, tenant.room?.roomNumber);
  const numExists = await Bill.exists({ billNumber });
  if (numExists) {
    billNumber = generateBillNumber(monthKey, tenant.room?.roomNumber, Math.random().toString(36).slice(2, 5));
  }

  const bill = new Bill({
    billNumber,
    tenant: tenant._id,
    user: tenant.user._id,
    building: tenant.building._id,
    floor: tenant.floor._id,
    room: tenant.room._id,
    billingMonth: monthKey,
    dueDate: resolvedDueDate,
    baseRent: roundMoney(tenant.rentAmount),
    electricity: elecData,
    water: waterData,
    otherCharges: Array.isArray(otherCharges)
      ? otherCharges.map((c) => ({ label: String(c.label).trim(), amount: roundMoney(c.amount) }))
      : [],
    lateFee: roundMoney(lateFee),
    discount: roundMoney(discount),
    subtotal: 0,
    totalAmount: 0,
    paidAmount: 0,
    balanceDue: 0,
    status: 'Unpaid',
    generatedBy,
    notes,
  });

  recalculateBillTotals(bill);
  await bill.save();

  // Link attached meter readings back to this bill
  if (linkedElecReading) {
    linkedElecReading.bill = bill._id;
    await linkedElecReading.save();
  }
  if (linkedWaterReading) {
    linkedWaterReading.bill = bill._id;
    await linkedWaterReading.save();
  }

  if (sendNotification) {
    notificationService
      .notifyBillGenerated(bill, tenant.room?.roomNumber || '')
      .catch((err) => console.warn('[Billing] Bill notification error:', err.message));
  }

  return { bill, created: true };
};

/**
 * Batch generates monthly bills for all active tenants (or scoped to a building).
 */
const generateMonthlyBillsForAll = async ({
  billingMonth,
  buildingId = null,
  generatedBy = 'manual',
  sendNotification = true,
} = {}) => {
  const tzNow = getDatePartsInTz(new Date(), env.timezone);
  const monthKey = billingMonth || getMonthKey(tzNow.year, tzNow.month);

  const filter = { status: { $in: ['Active', 'NoticePeriod'] } };
  if (buildingId) filter.building = buildingId;

  const tenants = await TenantProfile.find(filter).select('_id');
  const created = [];
  const skipped = [];
  const errors = [];

  for (const tenant of tenants) {
    try {
      const result = await generateBillForTenant({
        tenantId: tenant._id,
        billingMonth: monthKey,
        generatedBy,
        sendNotification,
      });
      if (result.created) created.push(result.bill);
      else skipped.push({ tenantId: tenant._id, billId: result.bill._id });
    } catch (err) {
      errors.push({ tenantId: tenant._id, message: err.message });
    }
  }

  return {
    billingMonth: monthKey,
    totalActiveTenants: tenants.length,
    createdCount: created.length,
    skippedCount: skipped.length,
    errorCount: errors.length,
    created,
    skipped,
    errors,
  };
};

/**
 * Ensures PDF receipt is generated and attached to a Paid bill (and optional payment).
 */
const ensureReceiptForBill = async (billId, payment = null) => {
  const bill = await Bill.findById(billId);
  if (!bill) throw ApiError.notFound('Bill not found.');

  const [tenant, room, building, floor, settings] = await Promise.all([
    TenantProfile.findById(bill.tenant).populate('user', 'name email phone'),
    Room.findById(bill.room),
    Building.findById(bill.building),
    Floor.findById(bill.floor),
    AppSettings.getSingleton(),
  ]);

  if (!bill.receiptNumber) {
    bill.receiptNumber =
      payment?.receiptNumber || generateReceiptNumber(settings.receiptPrefix || 'RF', bill.billingMonth);
  }
  if (payment && !payment.receiptNumber) {
    payment.receiptNumber = bill.receiptNumber;
  }

  const pdfResult = await generateRentReceiptPdf({
    bill,
    payment,
    tenant,
    room,
    building,
    floor,
  });

  bill.receiptPath = pdfResult.filePath;
  bill.receiptUrl = pdfResult.receiptUrl;
  await bill.save();

  if (payment) {
    payment.receiptPath = pdfResult.filePath;
    payment.receiptUrl = pdfResult.receiptUrl;
    await payment.save();
  }

  return pdfResult;
};

/**
 * Runs daily smart reminder & overdue check with deduplication flags.
 * - 3 days before due date
 * - On due date
 * - 1 day overdue
 * - 5 days overdue (with late fee calculation if configured)
 */
const runDailyRentReminders = async () => {
  const settings = await AppSettings.getSingleton();
  const now = new Date();

  const openBills = await Bill.find({
    status: { $in: ['Unpaid', 'PartiallyPaid', 'Overdue'] },
    balanceDue: { $gt: 0 },
  });

  const stats = {
    checked: openBills.length,
    dueIn3Days: 0,
    dueToday: 0,
    overdue1Day: 0,
    overdue5Days: 0,
    lateFeesApplied: 0,
  };

  for (const bill of openBills) {
    const daysOverdue = diffCalendarDays(bill.dueDate, now, env.timezone);
    let dirty = false;

    // Update status to Overdue when past due date
    if (daysOverdue > 0 && bill.status !== 'Overdue') {
      bill.status = 'Overdue';
      dirty = true;
    }

    // Apply automatic late fee once grace period is exceeded
    if (daysOverdue > 0 && settings.lateFee?.enabled) {
      const computedLateFee = calculateLateFee(daysOverdue, settings.lateFee);
      if (computedLateFee > bill.lateFee) {
        bill.lateFee = computedLateFee;
        recalculateBillTotals(bill);
        stats.lateFeesApplied += 1;
        dirty = true;
      }
    }

    // 3 days before due date
    if (daysOverdue === -3 && !bill.reminderFlags?.threeDayBeforeSentAt) {
      await notificationService.notifyRentDueReminder(bill, 3);
      bill.reminderFlags = { ...bill.reminderFlags, threeDayBeforeSentAt: now };
      stats.dueIn3Days += 1;
      dirty = true;
    }

    // On due date
    if (daysOverdue === 0 && !bill.reminderFlags?.dueDateSentAt) {
      await notificationService.notifyRentDueReminder(bill, 0);
      bill.reminderFlags = { ...bill.reminderFlags, dueDateSentAt: now };
      stats.dueToday += 1;
      dirty = true;
    }

    // 1 day overdue
    if (daysOverdue === 1 && !bill.reminderFlags?.overdue1DaySentAt) {
      await notificationService.notifyOverdueAlert(bill, daysOverdue, bill.lateFee);
      bill.reminderFlags = { ...bill.reminderFlags, overdue1DaySentAt: now };
      stats.overdue1Day += 1;
      dirty = true;
    }

    // 5 days overdue
    if (daysOverdue === 5 && !bill.reminderFlags?.overdue5DaySentAt) {
      await notificationService.notifyOverdueAlert(bill, daysOverdue, bill.lateFee);
      bill.reminderFlags = { ...bill.reminderFlags, overdue5DaySentAt: now };
      stats.overdue5Days += 1;
      dirty = true;
    }

    if (dirty) {
      await bill.save();
    }
  }

  return stats;
};

module.exports = {
  generateBillNumber,
  generateReceiptNumber,
  recalculateBillTotals,
  generateBillForTenant,
  generateMonthlyBillsForAll,
  ensureReceiptForBill,
  runDailyRentReminders,
};
