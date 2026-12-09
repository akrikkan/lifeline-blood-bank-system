const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    // "admin" = only admin sees it (userId can be null)
    // "user"  = targeted to a specific user (userId required)
    recipientRole: { type: String, enum: ["admin", "user"], default: "user" },
    userId:        { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    subject:       { type: String, required: true },
    message:       { type: String, required: true },
    type:          { type: String, enum: ["info", "success", "warning", "email", "message"], default: "info" },
    read:          { type: Boolean, default: false },
    relatedConversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      default: null,
    },
    relatedMessageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },
  },
  { timestamps: true }
);

notificationSchema.index({ recipientRole: 1, createdAt: -1 });
notificationSchema.index({ recipientRole: 1, read: 1 });
notificationSchema.index({ recipientRole: 1, userId: 1, createdAt: -1 });
notificationSchema.index({ recipientRole: 1, userId: 1, read: 1 });
notificationSchema.index(
  { relatedMessageId: 1, recipientRole: 1, userId: 1 },
  {
    unique: true,
    partialFilterExpression: { relatedMessageId: { $type: "objectId" } },
  }
);

module.exports = mongoose.model("Notification", notificationSchema);