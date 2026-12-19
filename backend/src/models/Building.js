const mongoose = require('mongoose');

const buildingSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Building name is required'],
      trim: true,
      maxlength: 120,
    },
    code: {
      type: String,
      required: [true, 'Building code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 20,
    },
    address: {
      type: String,
      required: [true, 'Address is required'],
      trim: true,
      maxlength: 300,
    },
    city: { type: String, trim: true, default: '' },
    state: { type: String, trim: true, default: '' },
    pincode: { type: String, trim: true, default: '' },
    totalFloors: { type: Number, min: 0, default: 1 },
    electricityRatePerUnit: { type: Number, min: 0, default: 8 },
    waterRatePerUnit: { type: Number, min: 0, default: 40 },
    defaultDueDay: { type: Number, min: 1, max: 28, default: 5 },
    amenities: { type: [String], default: [] },
    notes: { type: String, trim: true, default: '' },
    isActive: { type: Boolean, default: true, index: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

buildingSchema.virtual('floors', {
  ref: 'Floor',
  localField: '_id',
  foreignField: 'building',
});

module.exports = mongoose.model('Building', buildingSchema);
