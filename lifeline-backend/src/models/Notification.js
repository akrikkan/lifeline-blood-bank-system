const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    // "admin" = only admin sees it (userId can be null)
    // "user"  = targeted to a specific user (userId required)
    recipientRole: { type: String, enum: ["admin", "user"], default: "user" },
    userId:        { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    subject:       { type: String, required: true },
    message:       { type: String, required: true },
    type:          { type: String, enum: ["info", "success", "warning", "email"], default: "info" },
    read:          { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Notification", notificationSchema);