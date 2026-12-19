const mongoose = require('mongoose');

const utilityBreakdownSchema = new mongoose.Schema(
  {
    previousReading: { type: Number, default: 0, min: 0 },
    currentReading: { type: Number, default: 0, min: 0 },
    units: { type: Number, default: 0, min: 0 },
    ratePerUnit: { type: Number, default: 0, min: 0 },
    amount: { type: Number, default: 0, min: 0 },
    meterReadingRef: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MeterReading',
      default: null,
    },
  },
  { _id: false }
);

const otherChargeSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const billSchema = new mongoose.Schema(
  {
    billNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenantProfile',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    building: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Building',
      required: true,
      index: true,
    },
    floor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Floor',
      required: true,
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
      index: true,
    },
    billingMonth: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
      index: true,
    },
    dueDate: {
      type: Date,
      required: true,
      index: true,
    },
    baseRent: {
      type: Number,
      required: true,
      min: 0,
    },
    electricity: {
      type: utilityBreakdownSchema,
      default: () => ({}),
    },
    water: {
      type: utilityBreakdownSchema,
      default: () => ({}),
    },
    otherCharges: {
      type: [otherChargeSchema],
      default: [],
    },
    utilityTotal: {
      type: Number,
      default: 0,
      min: 0,
    },
    lateFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    paidAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    balanceDue: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ['Unpaid', 'PendingVerification', 'PartiallyPaid', 'Paid', 'Overdue', 'Waived'],
      default: 'Unpaid',
      index: true,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    receiptNumber: {
      type: String,
      default: '',
      index: true,
    },
    receiptPath: {
      type: String,
      default: '',
    },
    receiptUrl: {
      type: String,
      default: '',
    },
    reminderFlags: {
      threeDayBeforeSentAt: { type: Date, default: null },
      dueDateSentAt: { type: Date, default: null },
      overdue1DaySentAt: { type: Date, default: null },
      overdue5DaySentAt: { type: Date, default: null },
    },
    generatedBy: {
      type: String,
      enum: ['cron', 'manual'],
      default: 'manual',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

billSchema.index({ tenant: 1, billingMonth: 1 }, { unique: true });

module.exports = mongoose.model('Bill', billSchema);
