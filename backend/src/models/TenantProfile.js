const mongoose = require('mongoose');

const documentAssetSchema = new mongoose.Schema(
  {
    url: { type: String, default: '' },
    publicId: { type: String, default: '' },
    fileName: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    uploadedAt: { type: Date, default: null },
  },
  { _id: false }
);

const tenantProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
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
      index: true,
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
      index: true,
    },
    moveInDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    moveOutDate: {
      type: Date,
      default: null,
    },
    rentAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    securityDeposit: {
      type: Number,
      min: 0,
      default: 0,
    },
    dueDay: {
      type: Number,
      min: 1,
      max: 28,
      default: 5,
    },
    electricityRateOverride: {
      type: Number,
      min: 0,
      default: null,
    },
    waterRateOverride: {
      type: Number,
      min: 0,
      default: null,
    },
    emergencyContact: {
      name: { type: String, trim: true, default: '' },
      relation: { type: String, trim: true, default: '' },
      phone: { type: String, trim: true, default: '' },
    },
    idType: {
      type: String,
      enum: ['Aadhaar', 'PAN', 'Passport', 'VoterID', 'DrivingLicense', 'Other'],
      default: 'Aadhaar',
    },
    idNumber: {
      type: String,
      trim: true,
      default: '',
    },
    documents: {
      rentAgreement: { type: documentAssetSchema, default: () => ({}) },
      idProof: { type: documentAssetSchema, default: () => ({}) },
      policeVerification: {
        status: {
          type: String,
          enum: ['Pending', 'Submitted', 'Verified', 'Rejected'],
          default: 'Pending',
        },
        url: { type: String, default: '' },
        publicId: { type: String, default: '' },
        fileName: { type: String, default: '' },
        mimeType: { type: String, default: '' },
        uploadedAt: { type: Date, default: null },
        verifiedAt: { type: Date, default: null },
        remarks: { type: String, trim: true, default: '' },
      },
    },
    status: {
      type: String,
      enum: ['Active', 'NoticePeriod', 'MovedOut'],
      default: 'Active',
      index: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('TenantProfile', tenantProfileSchema);
