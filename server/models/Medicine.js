// models/Medicine.js
const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema(
  {
    name:         { type: String, required: true, trim: true, index: true },
    nameAr:       { type: String, required: true, trim: true },
    category: {
      type: String,
      required: true,
      enum: ['antibiotic', 'antiparasitic', 'vitamin', 'vaccine', 'disinfectant', 'other'],
      index: true,
    },
    unit:         { type: String, required: true },
    quantity:     { type: Number, required: true, min: 0, default: 0 },
    minThreshold: { type: Number, default: 0, min: 0 },
    pricePerUnit: { type: Number, default: 0, min: 0 },
    expiryDate:   { type: Date, required: true },
    storageNote:  { type: String, trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Medicine', medicineSchema);