const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    fromUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    fromName:   { type: String, required: true },
    fromEmail:  { type: String, required: true },
    subject:    { type: String, required: true },
    body:       { type: String, required: true },
    read:       { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Message", messageSchema);
