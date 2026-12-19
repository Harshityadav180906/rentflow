const fs = require('fs');
const Bill = require('../models/Bill');
const Payment = require('../models/Payment');
const TenantProfile = require('../models/TenantProfile');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const billingService = require('../services/billingService');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { roundMoney } = require('../utils/money');

const populateBill = (query) =>
  query
    .populate('user', 'name email phone')
    .populate('building', 'name code address')
    .populate('floor', 'floorNumber label')
    .populate('room', 'roomNumber type')
    .populate('tenant', 'moveInDate dueDay status');

// GET /api/bills
const listBills = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 25);
  const filter = {};

  if (req.user.role === 'tenant') {
    filter.user = req.user._id;
  } else {
    if (req.query.tenant) filter.tenant = req.query.tenant;
    if (req.query.building) filter.building = req.query.building;
    if (req.query.room) filter.room = req.query.room;
  }

  if (req.query.status) {
    if (req.query.status.includes(',')) {
      filter.status = { $in: req.query.status.split(',').map((s) => s.trim()) };
    } else {
      filter.status = req.query.status;
    }
  }
  if (req.query.billingMonth) filter.billingMonth = req.query.billingMonth;
  if (req.query.search) {
    filter.billNumber = { $regex: req.query.search.trim(), $options: 'i' };
  }

  const [bills, total] = await Promise.all([
    populateBill(Bill.find(filter).sort({ billingMonth: -1, createdAt: -1 }).skip(skip).limit(limit)),
    Bill.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: bills,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

// GET /api/bills/:id
const getBillById = asyncHandler(async (req, res) => {
  const bill = await populateBill(Bill.findById(req.params.id));
  if (!bill) throw ApiError.notFound('Bill not found.');

  if (req.user.role === 'tenant' && bill.user._id.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden();
  }

  const payments = await Payment.find({ bill: bill._id })
    .sort({ createdAt: -1 })
    .populate('verifiedBy', 'name');

  res.json({
    success: true,
    data: {
      bill,
      payments,
    },
  });
});

// POST /api/bills (Admin generates a single bill)
const generateSingleBill = asyncHandler(async (req, res) => {
  const result = await billingService.generateBillForTenant({
    ...req.body,
    generatedBy: 'manual',
    sendNotification: req.body.sendNotification !== false,
  });

  const populated = await populateBill(Bill.findById(result.bill._id));

  if (!result.created) {
    return res.status(409).json({
      success: false,
      message: `Bill already exists for this tenant in ${result.bill.billingMonth}.`,
      data: populated,
    });
  }

  return res.status(201).json({
    success: true,
    message: `Bill ${populated.billNumber} generated successfully.`,
    data: populated,
  });
});

// POST /api/bills/generate (Admin manual batch monthly bill generator)
const generateMonthlyBills = asyncHandler(async (req, res) => {
  const summary = await billingService.generateMonthlyBillsForAll({
    billingMonth: req.body.billingMonth,
    buildingId: req.body.buildingId || null,
    generatedBy: 'manual',
    sendNotification: req.body.sendNotification !== false,
  });

  res.status(201).json({
    success: true,
    message: `Generated ${summary.createdCount} bill(s) for ${summary.billingMonth} (${summary.skippedCount} already existed).`,
    data: summary,
  });
});

// PATCH /api/bills/:id (Admin edit adjustments / late fee / utilities)
const updateBill = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.id);
  if (!bill) throw ApiError.notFound('Bill not found.');

  if (req.body.baseRent !== undefined) bill.baseRent = roundMoney(req.body.baseRent);
  if (req.body.lateFee !== undefined) bill.lateFee = roundMoney(req.body.lateFee);
  if (req.body.discount !== undefined) bill.discount = roundMoney(req.body.discount);
  if (req.body.dueDate !== undefined) bill.dueDate = new Date(req.body.dueDate);
  if (req.body.notes !== undefined) bill.notes = req.body.notes;

  if (req.body.electricity) {
    const e = req.body.electricity;
    const prev = Number(e.previousReading ?? bill.electricity.previousReading ?? 0);
    const curr = Number(e.currentReading ?? bill.electricity.currentReading ?? prev);
    const units = roundMoney(e.units !== undefined ? e.units : Math.max(0, curr - prev));
    const rate = Number(e.ratePerUnit ?? bill.electricity.ratePerUnit ?? 0);
    bill.electricity = {
      ...bill.electricity.toObject?.(),
      previousReading: prev,
      currentReading: curr,
      units,
      ratePerUnit: rate,
      amount: roundMoney(e.amount !== undefined ? e.amount : units * rate),
    };
  }

  if (req.body.water) {
    const w = req.body.water;
    const prev = Number(w.previousReading ?? bill.water.previousReading ?? 0);
    const curr = Number(w.currentReading ?? bill.water.currentReading ?? prev);
    const units = roundMoney(w.units !== undefined ? w.units : Math.max(0, curr - prev));
    const rate = Number(w.ratePerUnit ?? bill.water.ratePerUnit ?? 0);
    bill.water = {
      ...bill.water.toObject?.(),
      previousReading: prev,
      currentReading: curr,
      units,
      ratePerUnit: rate,
      amount: roundMoney(w.amount !== undefined ? w.amount : units * rate),
    };
  }

  if (Array.isArray(req.body.otherCharges)) {
    bill.otherCharges = req.body.otherCharges.map((item) => ({
      label: String(item.label).trim(),
      amount: roundMoney(item.amount),
    }));
  }

  billingService.recalculateBillTotals(bill);

  if (bill.status !== 'Waived') {
    if (bill.balanceDue <= 0) {
      bill.status = 'Paid';
      bill.paidAt = bill.paidAt || new Date();
    } else if (bill.paidAmount > 0) {
      bill.status = 'PartiallyPaid';
    }
  }

  await bill.save();
  const populated = await populateBill(Bill.findById(bill._id));

  res.json({
    success: true,
    message: 'Bill updated successfully.',
    data: populated,
  });
});

// PATCH /api/bills/:id/waive (Admin)
const waiveBill = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.id);
  if (!bill) throw ApiError.notFound('Bill not found.');

  bill.status = 'Waived';
  bill.balanceDue = 0;
  bill.notes = req.body.notes || bill.notes || 'Waived by admin';
  await bill.save();

  res.json({
    success: true,
    message: `Bill ${bill.billNumber} waived.`,
    data: bill,
  });
});

// POST /api/bills/run-reminders (Admin manual trigger for smart reminder cron)
const triggerReminders = asyncHandler(async (_req, res) => {
  const stats = await billingService.runDailyRentReminders();
  res.json({
    success: true,
    message: 'Smart rent reminder check completed.',
    data: stats,
  });
});

// GET /api/bills/:id/receipt (Download PDF receipt)
const downloadReceipt = asyncHandler(async (req, res) => {
  const bill = await Bill.findById(req.params.id);
  if (!bill) throw ApiError.notFound('Bill not found.');

  if (req.user.role === 'tenant' && bill.user.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden();
  }

  if (bill.status !== 'Paid' && bill.paidAmount <= 0) {
    throw ApiError.badRequest('PDF receipt is available once payment has been approved/recorded.');
  }

  let filePath = bill.receiptPath;
  if (!filePath || !fs.existsSync(filePath)) {
    const latestPayment = await Payment.findOne({ bill: bill._id, status: 'Approved' }).sort({
      verifiedAt: -1,
      createdAt: -1,
    });
    const pdf = await billingService.ensureReceiptForBill(bill._id, latestPayment);
    filePath = pdf.filePath;
  }

  const downloadName = `RentFlow-Receipt-${bill.receiptNumber || bill.billNumber}.pdf`;
  res.download(filePath, downloadName);
});

// GET /api/bills/tenant/:tenantId (Helper for admin tenant detail)
const getBillsByTenant = asyncHandler(async (req, res) => {
  const profile = await TenantProfile.findById(req.params.tenantId);
  if (!profile) throw ApiError.notFound('Tenant not found.');

  if (req.user.role === 'tenant' && profile.user.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden();
  }

  const bills = await populateBill(
    Bill.find({ tenant: profile._id }).sort({ billingMonth: -1 })
  );
  res.json({ success: true, data: bills });
});

module.exports = {
  listBills,
  getBillById,
  generateSingleBill,
  generateMonthlyBills,
  updateBill,
  waiveBill,
  triggerReminders,
  downloadReceipt,
  getBillsByTenant,
};
