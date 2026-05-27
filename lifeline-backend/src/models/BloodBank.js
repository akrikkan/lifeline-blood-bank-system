const mongoose = require("mongoose");

const bloodBankSchema = new mongoose.Schema(
  {
    name:     { type: String, required: true, trim: true },
    address:  { type: String, required: true },
    phone:    { type: String, default: "" },
    email:    { type: String, default: "" },
    district: { type: String, required: true },
    province: { type: String, required: true },
    type:     { type: String, enum: ["Government", "Private"], default: "Government" },
    distance: { type: String, default: "" },
    hours:    { type: String, default: "24/7" },
    capacity: { type: String, enum: ["High", "Medium", "Low"], default: "Medium" },

    // ── GeoJSON location — enables map pin + nearby search ─────────────────
    location: {
      type: {
        type:    String,
        enum:    ["Point"],
        default: "Point",
      },
      coordinates: {
        // [longitude, latitude]  ← GeoJSON order
        type:    [Number],
        default: undefined,
      },
    },
  },
  {
    timestamps: true,
    toJSON:   { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Sparse 2dsphere index — only indexes documents that have coordinates
bloodBankSchema.index({ location: "2dsphere" }, { sparse: true });

// Convenience virtual: { lat, lng } for the frontend
bloodBankSchema.virtual("coords").get(function () {
  if (!this.location?.coordinates?.length) return null;
  const [lng, lat] = this.location.coordinates;
  return { lat, lng };
});

module.exports = mongoose.model("BloodBank", bloodBankSchema);
