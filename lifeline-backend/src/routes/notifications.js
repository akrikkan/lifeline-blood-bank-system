const router       = require("express").Router();
const Notification = require("../models/Notification");
const Message      = require("../models/Message");
const User         = require("../models/User");
const sendEmail    = require("../utils/sendEmail");
const { notifyAllUsers } = require("../utils/notifyUser");
const { protect, adminOnly } = require("../middleware/auth");

function receivedMessageFilter(user) {
  return user.role === "admin"
    ? { recipientRole: "admin", recipientId: null }
    : { recipientRole: "user", recipientId: user._id };
}

async function markRelatedMessagesRead(notifications, user) {
  const messageIds = notifications
    .filter(n => n.type === "message" && n.relatedConversationId && n.relatedMessageId)
    .map(n => n.relatedMessageId);
  if (!messageIds.length) return;

  await Message.updateMany(
    {
      _id: { $in: messageIds },
      ...receivedMessageFilter(user),
      read: false,
    },
    { $set: { read: true, readAt: new Date() } }
  );
}

// ── GET /api/notifications ────────────────────────────────────────────────────
// Admin → all admin notifications | User → own notifications only
router.get("/", protect, async (req, res) => {
  try {
    const query = req.user.role === "admin"
      ? { recipientRole: "admin" }
      : { recipientRole: "user", userId: req.user._id };

    const notifs = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(100);

    res.json(notifs);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── GET /api/notifications/unread-count ──────────────────────────────────────
router.get("/unread-count", protect, async (req, res) => {
  try {
    const query = req.user.role === "admin"
      ? { recipientRole: "admin", read: false }
      : { recipientRole: "user", userId: req.user._id, read: false };

    const count = await Notification.countDocuments(query);
    res.json({ count });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── PUT /api/notifications/read-all ──────────────────────────────────────────
// Must be defined BEFORE /:id/read so it isn't swallowed by the param route
router.put("/read-all", protect, async (req, res) => {
  try {
    const filter = req.user.role === "admin"
      ? { recipientRole: "admin", read: false }
      : { recipientRole: "user", userId: req.user._id, read: false };

    const notifications = await Notification.find(filter);
    await markRelatedMessagesRead(notifications, req.user);
    await Notification.updateMany(filter, { read: true });
    res.json({ message: "All marked read" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── PUT /api/notifications/:id/read ──────────────────────────────────────────
router.put("/:id/read", protect, async (req, res) => {
  try {
    const filter = req.user.role === "admin"
      ? { _id: req.params.id, recipientRole: "admin" }
      : { _id: req.params.id, userId: req.user._id };

    const n = await Notification.findOneAndUpdate(filter, { read: true }, { new: true });
    if (!n) return res.status(404).json({ message: "Not found" });
    await markRelatedMessagesRead([n], req.user);
    res.json(n);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/notifications/broadcast — admin sends to all users ──────────────
router.post("/broadcast", protect, adminOnly, async (req, res) => {
  try {
    const { subject, message, type = "info" } = req.body;

    await notifyAllUsers(subject, message, type);

    // Also send email to all users
    const users = await User.find({ role: "user" }).select("email fullName");
    for (const u of users) {
      sendEmail({
        to:   u.email,
        subject,
        html: `<h3>${subject}</h3><p>${message}</p><br><p>— LifeLine Team</p>`,
      }).catch(() => {});
    }

    res.json({ message: `Broadcast sent to ${users.length} users` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── POST /api/notifications/send/:userId — admin sends to one user ────────────
router.post("/send/:userId", protect, adminOnly, async (req, res) => {
  try {
    const { subject, message, type = "info" } = req.body;
    const user = await User.findById(req.params.userId).select("email fullName");
    if (!user) return res.status(404).json({ message: "User not found" });

    await Notification.create({
      recipientRole: "user",
      userId:        req.params.userId,
      subject,
      message,
      type,
      read: false,
    });

    sendEmail({
      to:   user.email,
      subject,
      html: `<h3>${subject}</h3><p>${message}</p><br><p>— LifeLine Team</p>`,
    }).catch(() => {});

    res.json({ message: "Notification sent" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ── DELETE /api/notifications/:id — admin only ───────────────────────────────
router.delete("/:id", protect, adminOnly, async (req, res) => {
  try {
    await Notification.findByIdAndDelete(req.params.id);
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
