/**
 * utils/notifyAdmin.js
 * Creates a notification visible only to the admin.
 *
 * Usage:
 *   const notifyAdmin = require("../utils/notifyAdmin");
 *   await notifyAdmin("Title", "Body message", "info");
 */
const Notification = require("../models/Notification");

async function notifyAdmin(subject, message, type = "info", related = {}) {
  const notification = {
    recipientRole: "admin",
    userId:        null,
    subject,
    message,
    type,
    read: false,
    relatedConversationId: related.relatedConversationId || null,
    relatedMessageId: related.relatedMessageId || null,
  };

  if (notification.relatedMessageId) {
    const filter = {
      recipientRole: "admin",
      userId: null,
      relatedMessageId: notification.relatedMessageId,
    };
    try {
      return await Notification.findOneAndUpdate(
        filter,
        { $setOnInsert: notification },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    } catch (err) {
      if (err.code === 11000) return Notification.findOne(filter);
      throw err;
    }
  }

  try {
    return await Notification.create(notification);
  } catch (err) {
    console.error("notifyAdmin error:", err.message);
  }
}

module.exports = notifyAdmin;
