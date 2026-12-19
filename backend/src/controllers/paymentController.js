const fs = require('fs');
const Payment = require('../models/Payment');
const Bill = require('../models/Bill');
const Room = require('../models/Room');
const AppSettings = require('../models/AppSettings');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { uploadFile } = require('../services/storageService');
const billingService = require('../services/billingService');
const notificationService = require('../services/notificationService');
const { parsePagination, buildPaginationMeta } = require('../utils/pagination');
const { roundMoney } = require('../utils/money');

const populatePayment = (query) =>
  query
    .populate('user', 'name email phone')
    .populate('building', 'name code')
    .populate('room', 'roomNumber')
    .populate('bill', 'billNumber billingMonth totalAmount paidAmount balanceDue status dueDate')
    .populate('submittedBy', 'name role')
    .populate('verifiedBy', 'name role');

// GET /api/payments
const listPayments = asyncHandler(async (req, res) => {
  const { page, limit, skip } = parsePagination(req.query, 25);
  const filter = {};

  if (req.user.role === 'tenant') {
    filter.user = req.user._id;
  } else {
    if (req.query.building) filter.building = req.query.building;
    if (req.query.tenant) filter.tenant = req.query.tenant;
    if (req.query.bill) filter.bill = req.query.bill;
  }

  if (req.query.status) filter.status = req.query.status;
  if (req.query.method) filter.method = req.query.method;
  if (req.query.search) {
    const q = req.query.search.trim();
    filter.$or = [
      { utrNumber: { $regex: q, $options: 'i' } },
      { receiptNumber: { $regex: q, $options: 'i' } },
    ];
  }

  const [payments, total] = await Promise.all([
    populatePayment(
      Payment.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
    ),
    Payment.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: payments,
    pagination: buildPaginationMeta(total, page, limit),
  });
});

// GET /api/payments/:id
const getPaymentById = asyncHandler(async (req, res) => {
  const payment = await populatePayment(Payment.findById(req.params.id));
  if (!payment) throw ApiError.notFound('Payment not found.');

  if (req.user.role === 'tenant' && payment.user._id.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden();
  }

  res.json({ success: true, data: payment });
});

// POST /api/payments/submit (Tenant submits UPI/bank payment proof)
const submitPaymentProof = asyncHandler(async (req, res) => {
  const { billId, amount, method = 'UPI', utrNumber = '', paymentDate, notes = '' } = req.body;

  const bill = await Bill.findById(billId);
  if (!bill) throw ApiError.notFound('Bill not found.');

  if (req.user.role === 'tenant' && bill.user.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden('You can only submit payments for your own bills.');
  }

  if (bill.status === 'Paid' || bill.status === 'Waived') {
    throw ApiError.badRequest(`This bill is already marked as ${bill.status}.`);
  }

  const payAmount = roundMoney(amount || bill.balanceDue);
  if (payAmount <= 0) {
    throw ApiError.badRequest('Payment amount must be greater than zero.');
  }

  let screenshot = { url: '', publicId: '', fileName: '' };
  if (req.file) {
    const uploaded = await uploadFile(req.file, 'payments');
    screenshot = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      fileName: uploaded.fileName,
    };
  }

  const payment = await Payment.create({
    bill: bill._id,
    tenant: bill.tenant,
    user: bill.user,
    building: bill.building,
    room: bill.room,
    amount: payAmount,
    method,
    utrNumber: String(utrNumber || '').trim().toUpperCase(),
    screenshot,
    paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
    status: 'Pending',
    submittedBy: req.user._id,
    notes,
  });

  // Flag bill as awaiting admin verification
  bill.status = 'PendingVerification';
  await bill.save();

  const room = await Room.findById(bill.room).select('roomNumber');
  notificationService
    .notifyPaymentSubmitted(payment, req.user.name, room?.roomNumber || 'Unit')
    .catch((err) => console.warn('[Payment] Admin alert failed:', err.message));

  const populated = await populatePayment(Payment.findById(payment._id));

  res.status(201).json({
    success: true,
    message: 'Payment proof submitted. Awaiting landlord verification.',
    data: populated,
  });
});

// Helper to apply an approved payment to a bill and generate PDF receipt
const applyApprovedPayment = async (payment, adminUser) => {
  const bill = await Bill.findById(payment.bill);
  if (!bill) throw ApiError.notFound('Linked bill not found.');

  const settings = await AppSettings.getSingleton();

  payment.status = 'Approved';
  payment.verifiedBy = adminUser._id;
  payment.verifiedAt = new Date();
  if (!payment.receiptNumber) {
    payment.receiptNumber = billingService.generateReceiptNumber(
      settings.receiptPrefix || 'RF',
      bill.billingMonth
    );
  }
  await payment.save();

  // Recalculate total approved paidAmount on this bill from source of truth
  const approvedAgg = await Payment.aggregate([
    { $match: { bill: bill._id, status: 'Approved' } },
    { $group: { _id: null, total: { $sum: '$amount' } } },
  ]);

  bill.paidAmount = roundMoney(approvedAgg[0]?.total || 0);
  billingService.recalculateBillTotals(bill);

  if (bill.balanceDue <= 0) {
    bill.status = 'Paid';
    bill.paidAt = payment.paymentDate || new Date();
    bill.receiptNumber = payment.receiptNumber;
  } else {
    bill.status = 'PartiallyPaid';
  }
  await bill.save();

  // Generate PDF receipt (always generated on approved payment so receipt is downloadable immediately)
  let pdfResult = null;
  try {
    pdfResult = await billingService.ensureReceiptForBill(bill._id, payment);
  } catch (err) {
    console.error('[PDF] Receipt generation failed:', err.message);
  }

  return { bill, payment, pdfResult };
};

// POST /api/payments/manual (Admin records cash/bank/UPI payment directly)
const recordManualPayment = asyncHandler(async (req, res) => {
  const {
    billId,
    amount,
    method = 'Cash',
    utrNumber = '',
    paymentDate,
    notes = 'Recorded manually by landlord',
  } = req.body;

  const bill = await Bill.findById(billId);
  if (!bill) throw ApiError.notFound('Bill not found.');
  if (bill.status === 'Waived') {
    throw ApiError.badRequest('Cannot record payment against a waived bill.');
  }

  const payAmount = roundMoney(amount || bill.balanceDue);
  if (payAmount <= 0) {
    throw ApiError.badRequest('Payment amount must be greater than zero.');
  }

  let screenshot = { url: '', publicId: '', fileName: '' };
  if (req.file) {
    const uploaded = await uploadFile(req.file, 'payments');
    screenshot = {
      url: uploaded.url,
      publicId: uploaded.publicId,
      fileName: uploaded.fileName,
    };
  }

  const payment = await Payment.create({
    bill: bill._id,
    tenant: bill.tenant,
    user: bill.user,
    building: bill.building,
    room: bill.room,
    amount: payAmount,
    method,
    utrNumber: String(utrNumber || '').trim().toUpperCase(),
    screenshot,
    paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
    status: 'Pending',
    submittedBy: req.user._id,
    notes,
  });

  await applyApprovedPayment(payment, req.user);

  notificationService
    .notifyPaymentStatus(payment, 'Approved')
    .catch((err) => console.warn('[Payment] Tenant notification error:', err.message));

  const populated = await populatePayment(Payment.findById(payment._id));

  res.status(201).json({
    success: true,
    message: 'Payment recorded and receipt generated successfully.',
    data: populated,
  });
});

// PATCH /api/payments/:id/verify (Admin approves submitted proof)
const verifyPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw ApiError.notFound('Payment not found.');
  if (payment.status === 'Approved') {
    throw ApiError.badRequest('This payment has already been approved.');
  }

  if (req.body.notes) payment.notes = req.body.notes;
  const { bill } = await applyApprovedPayment(payment, req.user);

  notificationService
    .notifyPaymentStatus(payment, 'Approved')
    .catch((err) => console.warn('[Payment] Approval notification error:', err.message));

  const populated = await populatePayment(Payment.findById(payment._id));

  res.json({
    success: true,
    message: `Payment approved. Bill status is now ${bill.status}.`,
    data: populated,
  });
});

// PATCH /api/payments/:id/reject (Admin rejects submitted proof)
const rejectPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw ApiError.notFound('Payment not found.');
  if (payment.status === 'Approved') {
    throw ApiError.badRequest('Cannot reject an already approved payment.');
  }

  payment.status = 'Rejected';
  payment.rejectionReason = req.body.reason || 'Proof could not be verified.';
  payment.verifiedBy = req.user._id;
  payment.verifiedAt = new Date();
  await payment.save();

  // Revert bill status if no other pending payment remains
  const bill = await Bill.findById(payment.bill);
  if (bill && bill.status === 'PendingVerification') {
    const otherPending = await Payment.exists({
      bill: bill._id,
      status: 'Pending',
      _id: { $ne: payment._id },
    });
    if (!otherPending) {
      if (bill.paidAmount >= bill.totalAmount && bill.totalAmount > 0) {
        bill.status = 'Paid';
      } else if (bill.paidAmount > 0) {
        bill.status = 'PartiallyPaid';
      } else if (bill.dueDate < new Date()) {
        bill.status = 'Overdue';
      } else {
        bill.status = 'Unpaid';
      }
      await bill.save();
    }
  }

  notificationService
    .notifyPaymentStatus(payment, 'Rejected', payment.rejectionReason)
    .catch((err) => console.warn('[Payment] Rejection notification error:', err.message));

  const populated = await populatePayment(Payment.findById(payment._id));

  res.json({
    success: true,
    message: 'Payment proof rejected.',
    data: populated,
  });
});

// GET /api/payments/:id/receipt
const downloadPaymentReceipt = asyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw ApiError.notFound('Payment not found.');

  if (req.user.role === 'tenant' && payment.user.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden();
  }

  if (payment.status !== 'Approved') {
    throw ApiError.badRequest('Receipt is only available for approved payments.');
  }

  let filePath = payment.receiptPath;
  if (!filePath || !fs.existsSync(filePath)) {
    const pdf = await billingService.ensureReceiptForBill(payment.bill, payment);
    filePath = pdf.filePath;
  }

  res.download(filePath, `RentFlow-Receipt-${payment.receiptNumber || payment._id}.pdf`);
});

module.exports = {
  listPayments,
  getPaymentById,
  submitPaymentProof,
  recordManualPayment,
  verifyPayment,
  rejectPayment,
  downloadPaymentReceipt,
};
