const router      = require("express").Router();
const Camp        = require("../models/Camp");
const User        = require("../models/User");
const notifyAdmin = require("../utils/notifyAdmin");
const { notifyUser, notifyAllUsers } = require("../utils/notifyUser");
const { protect, adminOnly } = require("../middleware/auth");

// ── GET /api/camps — public ───────────────────────────────────────────────────
router.get("/", async (_req, res) => {
  try {
    const camps = await Camp.find().sort({ date: 1 });
    res.json(camps);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/camps — admin only ─────────────────────────────────────────────
router.post("/", protect, adminOnly, async (req, res) => {
  try {
    const camp = await Camp.create({ ...req.body, registered: 0 });

    notifyAdmin(
      "🏕️ New Camp Created",
      `"${camp.name}" scheduled on ${camp.date} at ${camp.address}, ${camp.district}. Capacity: ${camp.capacity}.`,
      "success"
    );

    notifyAllUsers(
      "🏕️ New Blood Donation Camp",
      `A new camp "${camp.name}" is scheduled on ${camp.date} at ${camp.address}, ${camp.district}. Capacity: ${camp.capacity} donors. Register now!`,
      "info"
    );

    res.status(201).json(camp);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ── PUT /api/camps/:id — admin only ──────────────────────────────────────────
router.put("/:id", protect, adminOnly, async (req, res) => {
  try {
    const camp = await Camp.findByIdAndUpdate(
      req.params.id,
      { ...req.body, updatedAt: Date.now() },
      { new: true, runValidators: true }
    );
    if (!camp) return res.status(404).json({ message: "Not found" });

    notifyAdmin(
      "✏️ Camp Updated",
      `"${camp.name}" on ${camp.date} in ${camp.district} was updated.`,
      "info"
    );

    // Notify registered users of changes
    if (camp.registeredUsers?.length) {
      for (const userId of camp.registeredUsers) {
        notifyUser(
          userId,
          "📋 Camp Details Updated",
          `The camp "${camp.name}" you registered for has been updated. New details: ${camp.date} at ${camp.address}, ${camp.district}. Please check the schedule.`,
          "info"
        );
      }
    }

    res.json(camp);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ── DELETE /api/camps/:id — admin only ───────────────────────────────────────
router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    const camp = await Camp.findById(req.params.id);
    if (!camp) return res.status(404).json({ message: "Not found" });

    await Camp.findByIdAndDelete(req.params.id);

    notifyAdmin(
      "🗑️ Camp Deleted",
      `"${camp.name}" on ${camp.date} in ${camp.district} was deleted.`,
      "warning"
    );

    // Notify registered users their camp was cancelled
    if (camp.registeredUsers?.length) {
      for (const userId of camp.registeredUsers) {
        notifyUser(
          userId,
          "❌ Camp Cancelled",
          `We're sorry — the camp "${camp.name}" scheduled on ${camp.date} at ${camp.district} has been cancelled. Please check upcoming camps.`,
          "warning"
        );
      }
    }

    res.json({ message: "Camp deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/camps/:id/register — logged-in user ────────────────────────────
router.post("/:id/register", protect, async (req, res) => {
  try {
    const camp = await Camp.findById(req.params.id);
    if (!camp)                       return res.status(404).json({ message: "Camp not found" });
    if (camp.status === "full")      return res.status(400).json({ message: "Camp is full" });
    if (camp.status === "cancelled") return res.status(400).json({ message: "Camp is cancelled" });

    const alreadyRegistered = camp.registeredUsers.some(
      uid => uid.toString() === req.user._id.toString()
    );
    if (alreadyRegistered) return res.status(400).json({ message: "Already registered" });

    camp.registeredUsers.push(req.user._id);
    camp.registered = camp.registeredUsers.length;
    if (camp.registered >= camp.capacity) camp.status = "full";
    await camp.save();

    // Confirm registration to the user
    notifyUser(
      req.user._id,
      "✅ Camp Registration Confirmed",
      `You are registered for "${camp.name}" on ${camp.date} at ${camp.address}, ${camp.district}. Contact: ${camp.contact}. Thank you for donating blood!`,
      "success"
    );

    // Alert admin
    notifyAdmin(
      "📋 New Camp Registration",
      `${req.user.fullName} registered for "${camp.name}" on ${camp.date}. (${camp.registered}/${camp.capacity} spots filled)`,
      "info"
    );

    // Notify admin if camp just became full
    if (camp.status === "full") {
      notifyAdmin(
        "🔴 Camp Now Full",
        `"${camp.name}" on ${camp.date} at ${camp.district} has reached full capacity (${camp.capacity} donors).`,
        "warning"
      );
    }

    res.json(camp);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── GET /api/camps/:id/registrants — admin only ───────────────────────────────
router.get("/:id/registrants", protect, adminOnly, async (req, res) => {
  try {
    const camp = await Camp.findById(req.params.id)
      .populate("registeredUsers", "fullName email bloodType district address dob avatar");

    if (!camp) return res.status(404).json({ message: "Camp not found" });

    const result = camp.registeredUsers.map(u => ({
      id:           u._id,
      userId:       u._id,
      userName:     u.fullName  ?? "Unknown",
      userEmail:    u.email     ?? "",
      userPhone:    null,
      bloodType:    u.bloodType || null,
      district:     u.district  || null,
      registeredAt: camp.updatedAt,
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
