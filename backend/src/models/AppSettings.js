const mongoose = require('mongoose');
const env = require('../config/env');

const appSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
      immutable: true,
    },
    propertyBrandName: {
      type: String,
      default: 'RentFlow Residences',
      trim: true,
    },
    landlordName: {
      type: String,
      default: 'Landlord',
      trim: true,
    },
    landlordEmail: {
      type: String,
      default: '',
      trim: true,
    },
    landlordPhone: {
      type: String,
      default: '',
      trim: true,
    },
    landlordAddress: {
      type: String,
      default: '',
      trim: true,
    },
    upiId: {
      type: String,
      default: 'rentflow@upi',
      trim: true,
    },
    upiPayeeName: {
      type: String,
      default: 'RentFlow Properties',
      trim: true,
    },
    upiQrCode: {
      url: { type: String, default: '' },
      publicId: { type: String, default: '' },
      fileName: { type: String, default: '' },
    },
    defaultElectricityRate: {
      type: Number,
      min: 0,
      default: env.defaults.electricityRate,
    },
    defaultWaterRate: {
      type: Number,
      min: 0,
      default: env.defaults.waterRate,
    },
    defaultDueDay: {
      type: Number,
      min: 1,
      max: 28,
      default: env.defaults.dueDay,
    },
    lateFee: {
      enabled: { type: Boolean, default: env.defaults.lateFeeEnabled },
      type: { type: String, enum: ['flat', 'per_day'], default: env.defaults.lateFeeType },
      amount: { type: Number, min: 0, default: env.defaults.lateFeeAmount },
      graceDays: { type: Number, min: 0, default: env.defaults.lateFeeGraceDays },
    },
    receiptPrefix: {
      type: String,
      default: 'RF',
      uppercase: true,
      trim: true,
      maxlength: 8,
    },
    receiptTerms: {
      type: String,
      default:
        'This is a computer-generated rent receipt issued upon verified payment. No physical signature is required.',
      trim: true,
    },
  },
  { timestamps: true }
);

appSettingsSchema.statics.getSingleton = async function getSingleton() {
  let settings = await this.findOne({ key: 'default' });
  if (!settings) {
    settings = await this.create({ key: 'default' });
  }
  return settings;
};

module.exports = mongoose.model('AppSettings', appSettingsSchema);
