// routes/pharmacy.routes.js
const express = require('express');
const mongoose = require('mongoose');
const Medicine = require('../models/Medicine');
const FarmInventory = require('../models/FarmInventory');
const ImportLog = require('../models/ImportLog');
const { authMiddleware, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

// Every pharmacy route requires a logged-in vet
router.use(authMiddleware, requireRole(['vet']));

/* ── Helpers ───────────────────────────────────────────── */

const DAY_MS = 24 * 60 * 60 * 1000;
const EXPIRING_WINDOW_MS = 30 * DAY_MS;

const isExpired      = (d) => !!d && new Date(d).getTime() < Date.now();
const isExpiringSoon = (d) =>
  !!d && !isExpired(d) && new Date(d).getTime() - Date.now() < EXPIRING_WINDOW_MS;

/* ── GET /api/pharmacy/catalog ───────────────────────────
   Returns all pharmacy medicines + a computed `available` flag. */
router.get('/catalog', async (_req, res) => {
  try {
    const meds = await Medicine.find().sort({ name: 1 }).lean();

    const data = meds.map((m) => {
      const expired = isExpired(m.expiryDate);
      return { ...m, available: !expired && m.quantity > 0 };
    });

    res.json(data);
  } catch (err) {
    console.error('[pharmacy/catalog]', err);
    res.status(500).json({ error: 'Failed to load catalog' });
  }
});

/* ── GET /api/pharmacy/inventory ─────────────────────────
   Farm-side inventory with status flags. */
router.get('/inventory', async (_req, res) => {
  try {
    const rows = await FarmInventory.find().populate('medicine').lean();

    const data = rows
      .filter((r) => r.medicine && r.quantity > 0)
      .map((r) => {
        const m = r.medicine;
        return {
          _id: r._id,
          medicine: m,
          quantity: r.quantity,
          expired:      isExpired(m.expiryDate),
          expiringSoon: isExpiringSoon(m.expiryDate),
          lowStock:     r.quantity <= (m.minThreshold || 0),
        };
      });

    res.json(data);
  } catch (err) {
    console.error('[pharmacy/inventory]', err);
    res.status(500).json({ error: 'Failed to load inventory' });
  }
});

/* ── GET /api/pharmacy/imports ───────────────────────────
   Import history, newest first. */
router.get('/imports', async (_req, res) => {
  try {
    const logs = await ImportLog.find()
      .populate('medicine', 'name nameAr unit')
      .populate('vet', 'name')
      .sort({ createdAt: -1 })
      .lean();

    res.json(logs);
  } catch (err) {
    console.error('[pharmacy/imports]', err);
    res.status(500).json({ error: 'Failed to load import history' });
  }
});

/* ── POST /api/pharmacy/import ───────────────────────────
   Body: { medicine: ObjectId, quantity: Number }
   Atomic transfer: pharmacy stock → farm inventory. */
router.post('/import', async (req, res) => {
  const { medicine, quantity } = req.body;
  const qty = Number(quantity);

  if (!mongoose.isValidObjectId(medicine)) {
    return res.status(400).json({ error: 'Invalid medicine id' });
  }
  if (!Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: 'Quantity must be a positive number' });
  }

  try {
    // 1. Atomically decrement pharmacy stock
    const updatedPharmacy = await Medicine.findOneAndUpdate(
      { _id: medicine, quantity: { $gte: qty } },
      { $inc: { quantity: -qty } },
      { new: true }
    );

    if (!updatedPharmacy) {
      const med = await Medicine.findById(medicine).lean();
      if (!med) return res.status(404).json({ error: 'Medicine not found' });
      return res.status(400).json({
        error: `Only ${med.quantity} ${med.unit} available`,
      });
    }

    // 2. Upsert farm inventory + log — with rollback on failure
    try {
      await FarmInventory.findOneAndUpdate(
        { medicine },
        { $inc: { quantity: qty } },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      const log = await ImportLog.create({
        medicine,
        quantity: qty,
        vet: req.userId,          // ← your middleware puts user id here
      });

      return res.status(201).json({
        ok: true,
        log,
        remainingInPharmacy: updatedPharmacy.quantity,
      });
    } catch (innerErr) {
      await Medicine.updateOne({ _id: medicine }, { $inc: { quantity: qty } });
      console.error('[pharmacy/import rollback]', innerErr);
      return res.status(500).json({ error: 'Import failed; stock restored' });
    }
  } catch (err) {
    console.error('[pharmacy/import]', err);
    res.status(500).json({ error: 'Import failed' });
  }
});

/* ── GET /api/pharmacy/stats ───────────────────────────── */
router.get('/stats', async (_req, res) => {
  try {
    const [farmRows, pendingRx] = await Promise.all([
      FarmInventory.find().populate('medicine').lean(),
      // Plug in Prescription.countDocuments({ status: 'pending' }) later
      Promise.resolve(0),
    ]);

    const active = farmRows.filter((r) => r.medicine && r.quantity > 0);

    res.json({
      total:        active.length,
      lowStock:     active.filter((r) => r.quantity <= (r.medicine.minThreshold || 0)).length,
      expiringSoon: active.filter((r) => isExpiringSoon(r.medicine.expiryDate)).length,
      pendingRx,
    });
  } catch (err) {
    console.error('[pharmacy/stats]', err);
    res.status(500).json({ error: 'Failed to load stats' });
  }
});

module.exports = router;