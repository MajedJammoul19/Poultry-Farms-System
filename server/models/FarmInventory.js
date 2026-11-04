// models/FarmInventory.js
// One document per medicine that has been imported into the farm.
// `quantity` is the farm-side count (separate from pharmacy `Medicine.quantity`).
const mongoose = require('mongoose');

const farmInventorySchema = new mongoose.Schema(
  {
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
      unique: true,     // one inventory row per medicine
      index: true,
    },
    quantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FarmInventory', farmInventorySchema);