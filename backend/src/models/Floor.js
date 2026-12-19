const mongoose = require('mongoose');

const floorSchema = new mongoose.Schema(
  {
    building: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Building',
      required: true,
      index: true,
    },
    floorNumber: {
      type: Number,
      required: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

floorSchema.index({ building: 1, floorNumber: 1 }, { unique: true });

floorSchema.virtual('rooms', {
  ref: 'Room',
  localField: '_id',
  foreignField: 'floor',
});

module.exports = mongoose.model('Floor', floorSchema);
