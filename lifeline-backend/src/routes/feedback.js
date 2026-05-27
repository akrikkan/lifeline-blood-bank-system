const router      = require("express").Router();
const Feedback    = require("../models/Feedback");
const notifyAdmin = require("../utils/notifyAdmin");
const { notifyUser } = require("../utils/notifyUser");
const { protect, adminOnly } = require("../middleware/auth");

// ── GET /api/feedback ─────────────────────────────────────────────────────────
router.get("/", protect, async (req, res) => {
  try {
    const filter   = req.user.role === "admin" ? {} : { userId: req.user._id };
    const feedbacks = await Feedback.find(filter).sort({ createdAt: -1 });
    res.json(feedbacks);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/feedback — logged-in user ───────────────────────────────────────
router.post("/", protect, async (req, res) => {
  try {
    const { rating, category, message } = req.body;
    if (!rating || !message)
      return res.status(400).json({ message: "Rating and message are required." });

    const feedback = await Feedback.create({
      userId:    req.user._id,
      userName:  req.user.fullName,
      userEmail: req.user.email,
      rating,
      category,
      message,
    });

    const stars = "★".repeat(rating) + "☆".repeat(5 - rating);

    notifyAdmin(
      "⭐ New Feedback Received",
      `${req.user.fullName} left ${stars} feedback${category ? ` (${category})` : ""}: "${message.slice(0, 80)}${message.length > 80 ? "…" : ""}"`,
      rating >= 4 ? "success" : rating <= 2 ? "warning" : "info"
    );

    // Confirm to user
    notifyUser(
      req.user._id,
      "✅ Feedback Received",
      `Thank you for your ${stars} feedback! Our team will review it shortly.`,
      "success"
    );

    res.status(201).json(feedback);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// ── PUT /api/feedback/:id/reply — admin only ──────────────────────────────────
router.put("/:id/reply", protect, adminOnly, async (req, res) => {
  try {
    const { reply } = req.body;
    if (!reply?.trim())
      return res.status(400).json({ message: "Reply text is required." });

    const feedback = await Feedback.findByIdAndUpdate(
      req.params.id,
      { reply: reply.trim(), repliedAt: new Date() },
      { new: true }
    );
    if (!feedback) return res.status(404).json({ message: "Feedback not found." });

    // Notify user that admin replied
    notifyUser(
      feedback.userId,
      "💬 Admin Replied to Your Feedback",
      `Your feedback has received a response: "${reply.trim().slice(0, 150)}${reply.length > 150 ? "…" : ""}"`,
      "info"
    );

    res.json(feedback);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── DELETE /api/feedback/:id/reply — admin only ───────────────────────────────
router.delete("/:id/reply", protect, adminOnly, async (req, res) => {
  try {
    const feedback = await Feedback.findByIdAndUpdate(
      req.params.id,
      { reply: "", repliedAt: null },
      { new: true }
    );
    if (!feedback) return res.status(404).json({ message: "Feedback not found." });
    res.json(feedback);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
