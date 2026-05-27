const mongoose = require("mongoose");

const feedbackSchema = new mongoose.Schema(
  {
    userId:    { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    userName:  { type: String, required: true },
    userEmail: { type: String, required: true },
    rating:    { type: Number, required: true, min: 1, max: 5 },
    category:  { type: String, default: "" },
    message:   { type: String, required: true },
    reply:     { type: String, default: "" },
    repliedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Feedback", feedbackSchema);