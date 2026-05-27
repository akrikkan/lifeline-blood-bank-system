const router      = require("express").Router();
const BloodStock  = require("../models/BloodStock");
const notifyAdmin = require("../utils/notifyAdmin");
const { notifyAllUsers } = require("../utils/notifyUser");
const { protect, adminOnly } = require("../middleware/auth");

function stockStatus(units, max) {
  if (units >= max * 0.7)  return "high";
  if (units >= max * 0.35) return "medium";
  return "low";
}

// ── GET /api/blood-stock — public ────────────────────────────────────────────
router.get("/", async (_req, res) => {
  try {
    const stock = await BloodStock.find().sort({ updatedAt: -1 });
    res.json(stock);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/blood-stock — admin only ───────────────────────────────────────
router.post("/", protect, adminOnly, async (req, res) => {
  try {
    const { units, maxUnits } = req.body;
    const status = stockStatus(units, maxUnits);
    const entry  = await BloodStock.create({ ...req.body, status });

    if (status === "low") {
      notifyAdmin(
        "🩸 Low Blood Stock Added",
        `New entry: ${entry.type} (${entry.component}) at ${entry.bankName}, ${entry.district} — only ${units}/${maxUnits} units (LOW).`,
        "warning"
      );
    }

    if (status === "high") {
      notifyAllUsers(
        `🩸 ${entry.type} Blood Available`,
        `${entry.type} (${entry.component}) blood is now well-stocked at ${entry.bankName}, ${entry.district}. ${units} units available.`,
        "success"
      );
    }

    res.status(201).json(entry);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ── PUT /api/blood-stock/:id — admin only ────────────────────────────────────
router.put("/:id", protect, adminOnly, async (req, res) => {
  try {
    const existing = await BloodStock.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: "Not found" });

    const units    = req.body.units    ?? existing.units;
    const maxUnits = req.body.maxUnits ?? existing.maxUnits;
    const status   = stockStatus(units, maxUnits);

    const entry = await BloodStock.findByIdAndUpdate(
      req.params.id,
      { ...req.body, status, updatedAt: Date.now() },
      { new: true, runValidators: true }
    );

    // Stock just dropped to critical
    if (status === "low" && existing.status !== "low") {
      notifyAdmin(
        "🚨 Blood Stock Critical",
        `${entry.type} (${entry.component}) at ${entry.bankName}, ${entry.district} — only ${units}/${maxUnits} units remaining!`,
        "warning"
      );
      notifyAllUsers(
        `🚨 Urgent: ${entry.type} Blood Needed`,
        `${entry.type} blood (${entry.component}) is critically low at ${entry.bankName}, ${entry.district}. Only ${units} units left. Please consider donating!`,
        "warning"
      );
    }

    // Stock restored to high
    if (status === "high" && existing.status === "low") {
      notifyAllUsers(
        `✅ ${entry.type} Blood Restocked`,
        `${entry.type} (${entry.component}) is back to full stock at ${entry.bankName}, ${entry.district}. ${units} units now available.`,
        "success"
      );
    }

    res.json(entry);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ── DELETE /api/blood-stock/:id — admin only ─────────────────────────────────
router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    await BloodStock.findByIdAndDelete(req.params.id);
    res.json({ message: "Stock entry deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
