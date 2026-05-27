const router      = require("express").Router();
const mongoose    = require("mongoose");
const BloodBank   = require("../models/BloodBank");
const BloodStock  = require("../models/BloodStock");
const notifyAdmin = require("../utils/notifyAdmin");
const { notifyAllUsers } = require("../utils/notifyUser");
const { protect, adminOnly } = require("../middleware/auth");

function stockStatus(units, max) {
  if (units >= max * 0.7)  return "high";
  if (units >= max * 0.35) return "medium";
  return "low";
}

function validCoord(v, min, max) {
  const n = parseFloat(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R    = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── GET /api/blood-banks — public ────────────────────────────────────────────
router.get("/", async (_req, res) => {
  try {
    const banks = await BloodBank.find().sort({ createdAt: -1 });
    res.json(banks);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── GET /api/blood-banks/nearby — public ─────────────────────────────────────
// ?lat=6.9271&lng=79.8612&radius=10&bloodGroup=O%2B&limit=20
router.get("/nearby", async (req, res) => {
  try {
    const lat    = validCoord(req.query.lat,    -90,  90);
    const lng    = validCoord(req.query.lng,   -180, 180);
    const radius = validCoord(req.query.radius,   0, 100) ?? 10;
    const limit  = Math.min(parseInt(req.query.limit ?? "20", 10), 100);
    const bg     = req.query.bloodGroup?.trim() ?? "";

    if (lat === null || lng === null)
      return res.status(400).json({ message: "Valid lat and lng query params are required." });

    let banks = await BloodBank.aggregate([
      {
        $geoNear: {
          near:          { type: "Point", coordinates: [lng, lat] },
          distanceField: "distanceMeters",
          maxDistance:   radius * 1000,
          spherical:     true,
        },
      },
      { $limit: limit },
    ]);

    banks = banks.map(b => ({
      ...b,
      id:          b._id,
      distanceKm: parseFloat((b.distanceMeters / 1000).toFixed(2)),
    }));

    // Optional blood group filter
    if (bg) {
      const bankIds    = banks.map(b => b._id.toString());
      const matching   = await BloodStock.distinct("bankId", { bankId: { $in: bankIds }, type: bg, units: { $gt: 0 } });
      const matchSet   = new Set(matching.map(String));
      banks = banks.filter(b => matchSet.has(b._id.toString()));
    }

    res.json(banks);
  } catch (err) {
    // Graceful fallback — no 2dsphere index yet
    if (err.code === 291 || err.message?.includes("2dsphere")) {
      return nearbyFallback(req, res);
    }
    res.status(500).json({ message: err.message });
  }
});

async function nearbyFallback(req, res) {
  try {
    const lat    = parseFloat(req.query.lat);
    const lng    = parseFloat(req.query.lng);
    const radius = parseFloat(req.query.radius ?? "10");
    const limit  = Math.min(parseInt(req.query.limit ?? "20", 10), 100);

    const all = await BloodBank.find().lean();
    const results = all
      .filter(b => {
        if (!b.location?.coordinates?.length) return false;
        const [bLng, bLat] = b.location.coordinates;
        return haversineKm(lat, lng, bLat, bLng) <= radius;
      })
      .map(b => {
        const [bLng, bLat] = b.location.coordinates;
        return { ...b, id: b._id, distanceKm: parseFloat(haversineKm(lat, lng, bLat, bLng).toFixed(2)) };
      })
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, limit);

    res.json(results);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
}

// ── GET /api/blood-banks/:id — public ────────────────────────────────────────
router.get("/:id", async (req, res) => {
  try {
    const bank = await BloodBank.findById(req.params.id);
    if (!bank) return res.status(404).json({ message: "Not found" });
    res.json(bank);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/blood-banks — admin only ───────────────────────────────────────
router.post("/", protect, adminOnly, async (req, res) => {
  try {
    const { initialStocks = [], lat, lng, ...bankData } = req.body;

    // Attach GeoJSON when admin sets a map pin
    if (lat !== undefined && lng !== undefined) {
      const latitude  = validCoord(lat, -90,  90);
      const longitude = validCoord(lng, -180, 180);
      if (latitude === null || longitude === null)
        return res.status(400).json({ message: "Invalid lat/lng coordinates." });
      bankData.location = { type: "Point", coordinates: [longitude, latitude] };
    }

    const bank = await BloodBank.create(bankData);

    if (initialStocks.length > 0) {
      const entries = initialStocks.map(s => ({
        bankId:    bank._id,
        bankName:  bank.name,
        district:  bank.district,
        province:  bank.province,
        type:      s.type,
        component: s.component,
        units:     s.units,
        maxUnits:  s.maxUnits,
        status:    stockStatus(s.units, s.maxUnits),
      }));
      await BloodStock.insertMany(entries);
    }

    notifyAdmin(
      "🏥 New Blood Bank Added",
      `"${bank.name}" in ${bank.district} (${bank.type}) has been added to the system.`,
      "success"
    );

    notifyAllUsers(
      "🏥 New Blood Bank Available",
      `A new blood bank "${bank.name}" is now available in ${bank.district}, ${bank.province}. Hours: ${bank.hours}.`,
      "info"
    );

    res.status(201).json(bank);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ── PUT /api/blood-banks/:id — admin only ────────────────────────────────────
router.put("/:id", protect, adminOnly, async (req, res) => {
  try {
    const { lat, lng, ...updateData } = req.body;

    if (lat !== undefined && lng !== undefined) {
      const latitude  = validCoord(lat, -90,  90);
      const longitude = validCoord(lng, -180, 180);
      if (latitude === null || longitude === null)
        return res.status(400).json({ message: "Invalid lat/lng coordinates." });
      updateData.location = { type: "Point", coordinates: [longitude, latitude] };
    }

    const bank = await BloodBank.findByIdAndUpdate(
      req.params.id,
      { ...updateData, updatedAt: Date.now() },
      { new: true, runValidators: true }
    );
    if (!bank) return res.status(404).json({ message: "Not found" });

    await BloodStock.updateMany(
      { bankId: bank._id },
      { bankName: bank.name, district: bank.district, province: bank.province }
    );

    notifyAdmin(
      "✏️ Blood Bank Updated",
      `"${bank.name}" in ${bank.district} has been updated.`,
      "info"
    );

    res.json(bank);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ── DELETE /api/blood-banks/:id — admin only ─────────────────────────────────
router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    const bank = await BloodBank.findByIdAndDelete(req.params.id);
    if (!bank) return res.status(404).json({ message: "Not found" });
    await BloodStock.deleteMany({ bankId: req.params.id });

    notifyAdmin(
      "🗑️ Blood Bank Deleted",
      `"${bank.name}" in ${bank.district} has been removed from the system.`,
      "warning"
    );

    res.json({ message: "Blood bank and its stock deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
