const mongoose = require("mongoose");

const campSchema = new mongoose.Schema(
  {
    name:       { type: String, required: true, trim: true },
    date:       { type: String, required: true },
    time:       { type: String, default: "" },
    address:    { type: String, required: true },
    district:   { type: String, required: true },
    province:   { type: String, required: true },
    contact:    { type: String, default: "" },
    organizer:  { type: String, default: "" },
    capacity:   { type: Number, required: true, min: 1 },
    registered: { type: Number, default: 0 },
    status:     { type: String, enum: ["open", "full", "cancelled"], default: "open" },
    registeredUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Camp", campSchema);
