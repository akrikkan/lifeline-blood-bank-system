const mongoose = require("mongoose");

const bloodStockSchema = new mongoose.Schema(
  {
    bankId:    { type: mongoose.Schema.Types.ObjectId, ref: "BloodBank", required: true },
    bankName:  { type: String, required: true },
    district:  { type: String, required: true },
    province:  { type: String, required: true },
    type:      { type: String, required: true },
    component: { type: String, required: true },
    units:     { type: Number, required: true, min: 0 },
    maxUnits:  { type: Number, required: true, min: 1 },
    status:    { type: String, enum: ["high", "medium", "low"], default: "medium" },
  },
  { timestamps: true }
);

module.exports = mongoose.model("BloodStock", bloodStockSchema);
