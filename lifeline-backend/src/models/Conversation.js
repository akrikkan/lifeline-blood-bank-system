const mongoose = require("mongoose");

const conversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    status: {
      type: String,
      enum: ["open", "closed"],
      default: "open",
    },
    lastMessage: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: null,
    },
    lastMessageAt: {
      type: Date,
      default: null,
    },
    legacyMessageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Message",
      default: undefined,
    },
    creationKey: {
      type: String,
      default: undefined,
    },
  },
  { timestamps: true }
);

conversationSchema.index({ userId: 1, lastMessageAt: -1 });
conversationSchema.index({ status: 1, lastMessageAt: -1 });
conversationSchema.index({ legacyMessageId: 1 }, { unique: true, sparse: true });
conversationSchema.index({ creationKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model("Conversation", conversationSchema);
