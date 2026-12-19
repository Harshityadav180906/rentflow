const mongoose = require('mongoose');

const meterReadingSchema = new mongoose.Schema(
  {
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
    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenantProfile',
      default: null,
    },
    utilityType: {
      type: String,
      enum: ['electricity', 'water'],
      required: true,
      index: true,
    },
    meterId: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
      index: true,
    },
    previousReading: {
      type: Number,
      required: true,
      min: 0,
    },
    currentReading: {
      type: Number,
      required: true,
      min: 0,
    },
    unitsConsumed: {
      type: Number,
      required: true,
      min: 0,
    },
    ratePerUnit: {
      type: Number,
      required: true,
      min: 0,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    billingMonth: {
      type: String,
      required: true,
      match: /^\d{4}-(0[1-9]|1[0-2])$/,
      index: true,
    },
    readingDate: {
      type: Date,
      default: Date.now,
    },
    source: {
      type: String,
      enum: ['manual', 'iot'],
      default: 'manual',
      index: true,
    },
    deviceId: {
      type: String,
      trim: true,
      default: '',
    },
    recordedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    bill: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Bill',
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    rawPayload: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
  },
  { timestamps: true }
);

meterReadingSchema.index({ room: 1, utilityType: 1, billingMonth: 1, readingDate: -1 });

module.exports = mongoose.model('MeterReading', meterReadingSchema);
