const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    conversationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      default: null,
    },
    legacyThreadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: undefined,
    },
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    senderRole: {
      type: String,
      enum: ["user", "admin"],
      default: null,
    },
    recipientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    recipientRole: {
      type: String,
      enum: ["user", "admin"],
      default: null,
    },
    body: { type: String, required: true, trim: true, maxlength: 5000 },
    read: { type: Boolean, default: false },
    readAt: { type: Date, default: null },
    idempotencyKey: { type: String, default: undefined },

    // Legacy fields remain available to existing API consumers.
    fromUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: undefined },
    fromName:   { type: String, default: undefined },
    fromEmail:  { type: String, default: undefined },
    subject:    { type: String, default: undefined },
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 });
messageSchema.index({ legacyThreadId: 1, createdAt: 1, _id: 1 });
messageSchema.index({ recipientRole: 1, recipientId: 1, read: 1 });
messageSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Message", messageSchema);
