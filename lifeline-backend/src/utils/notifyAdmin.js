/**
 * utils/notifyAdmin.js
 * Creates a notification visible only to the admin.
 *
 * Usage:
 *   const notifyAdmin = require("../utils/notifyAdmin");
 *   await notifyAdmin("Title", "Body message", "info");
 */
const Notification = require("../models/Notification");

async function notifyAdmin(subject, message, type = "info") {
  try {
    await Notification.create({
      recipientRole: "admin",
      userId:        null,
      subject,
      message,
      type,
      read: false,
    });
  } catch (err) {
    console.error("notifyAdmin error:", err.message);
  }
}

module.exports = notifyAdmin;
