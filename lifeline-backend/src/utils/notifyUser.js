/**
 * utils/notifyUser.js
 * Creates notifications for individual users or all users.
 *
 * Usage — single user:
 *   const { notifyUser } = require("../utils/notifyUser");
 *   await notifyUser(userId, "Title", "Body", "success");
 *
 * Usage — all users:
 *   const { notifyAllUsers } = require("../utils/notifyUser");
 *   await notifyAllUsers("Title", "Body", "info");
 */
const Notification = require("../models/Notification");
const User         = require("../models/User");

async function notifyUser(userId, subject, message, type = "info", related = {}) {
  const notification = {
    recipientRole: "user",
    userId,
    subject,
    message,
    type,
    read: false,
    relatedConversationId: related.relatedConversationId || null,
    relatedMessageId: related.relatedMessageId || null,
  };

  if (notification.relatedMessageId) {
    const filter = {
      recipientRole: "user",
      userId,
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
    console.error("notifyUser error:", err.message);
  }
}

async function notifyAllUsers(subject, message, type = "info") {
  try {
    const users = await User.find({ role: "user" }).select("_id").lean();
    if (!users.length) return;
    const docs = users.map(u => ({
      recipientRole: "user",
      userId:        u._id,
      subject,
      message,
      type,
      read: false,
    }));
    await Notification.insertMany(docs);
  } catch (err) {
    console.error("notifyAllUsers error:", err.message);
  }
}

module.exports = { notifyUser, notifyAllUsers };
