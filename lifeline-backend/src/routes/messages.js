const router      = require("express").Router();
const Message     = require("../models/Message");
const notifyAdmin = require("../utils/notifyAdmin");
const { protect, adminOnly } = require("../middleware/auth");

// ── GET /api/messages — admin only ───────────────────────────────────────────
router.get("/", protect, adminOnly, async (_req, res) => {
  try {
    const msgs = await Message.find().sort({ createdAt: -1 });
    res.json(msgs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/messages — logged-in user sends to admin ───────────────────────
router.post("/", protect, async (req, res) => {
  try {
    const { subject, body } = req.body;
    const msg = await Message.create({
      fromUserId: req.user._id,
      fromName:   req.user.fullName,
      fromEmail:  req.user.email,
      subject,
      body,
    });

    notifyAdmin(
      `✉️ New Message from ${req.user.fullName}`,
      `Subject: "${subject}" — "${body.slice(0, 120)}${body.length > 120 ? "…" : ""}"`,
      "info"
    );

    res.status(201).json(msg);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ── PUT /api/messages/:id/read — admin marks as read ─────────────────────────
router.put("/:id/read", protect, adminOnly, async (req, res) => {
  try {
    const msg = await Message.findByIdAndUpdate(req.params.id, { read: true }, { new: true });
    if (!msg) return res.status(404).json({ message: "Not found" });
    res.json(msg);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── DELETE /api/messages/:id — admin only ────────────────────────────────────
router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    await Message.findByIdAndDelete(req.params.id);
    res.json({ message: "Message deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
