const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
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
      index: true,
    },
    roomNumber: {
      type: String,
      required: [true, 'Room/Flat number is required'],
      trim: true,
      uppercase: true,
      maxlength: 30,
    },
    type: {
      type: String,
      enum: ['1RK', '1BHK', '2BHK', '3BHK', 'PG-Single', 'PG-Double', 'Commercial', 'Other'],
      default: '1BHK',
    },
    areaSqFt: { type: Number, min: 0, default: 0 },
    baseRent: {
      type: Number,
      required: [true, 'Base rent is required'],
      min: 0,
    },
    securityDeposit: {
      type: Number,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Occupied', 'Vacant', 'Maintenance'],
      default: 'Vacant',
      index: true,
    },
    // IoT smart meter identifiers (optional, unique when provided)
    electricityMeterId: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      unique: true,
    },
    waterMeterId: {
      type: String,
      trim: true,
      uppercase: true,
      sparse: true,
      unique: true,
    },
    lastElectricityReading: { type: Number, min: 0, default: 0 },
    lastWaterReading: { type: Number, min: 0, default: 0 },
    electricityRatePerUnit: { type: Number, min: 0, default: null },
    waterRatePerUnit: { type: Number, min: 0, default: null },
    currentTenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TenantProfile',
      default: null,
    },
    amenities: { type: [String], default: [] },
    notes: { type: String, trim: true, default: '' },
  },
  { timestamps: true }
);

roomSchema.index({ building: 1, roomNumber: 1 }, { unique: true });

module.exports = mongoose.model('Room', roomSchema);
