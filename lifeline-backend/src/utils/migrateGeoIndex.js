/**
 * utils/migrateGeoIndex.js
 *
 * One-time migration: creates the 2dsphere index on bloodbanks.location
 * and seeds approximate coordinates for existing Sri Lankan blood banks.
 *
 * Run once with:  node src/utils/migrateGeoIndex.js
 */
require("dotenv").config();
const mongoose  = require("mongoose");
const BloodBank = require("../models/BloodBank");

const SEED_COORDS = {
  "National Blood Centre":                    [79.8677, 6.9056],
  "Nawaloka Hospital Blood Bank":             [79.8567, 6.9188],
  "Asiri Hospital Blood Bank":               [79.8702, 6.8960],
  "Teaching Hospital Kandy":                 [80.6350, 7.2900],
  "Karapitiya Teaching Hospital":            [80.2163, 6.0220],
  "Batticaloa Teaching Hospital Blood Bank": [81.7000, 7.7170],
  "Jaffna Teaching Hospital":               [80.0137, 9.6590],
};

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log("✅ Connected");

  await BloodBank.collection.createIndex({ location: "2dsphere" }, { sparse: true });
  console.log("✅ 2dsphere index ensured");

  const banks = await BloodBank.find({}).lean();
  let seeded = 0;

  for (const bank of banks) {
    if (bank.location?.coordinates?.length) continue; // already has coords

    const key = Object.keys(SEED_COORDS).find(k =>
      bank.name.toLowerCase().includes(k.toLowerCase()) ||
      k.toLowerCase().includes(bank.name.toLowerCase())
    );

    if (key) {
      const [lng, lat] = SEED_COORDS[key];
      await BloodBank.updateOne(
        { _id: bank._id },
        { $set: { location: { type: "Point", coordinates: [lng, lat] } } }
      );
      console.log(`  📍 Seeded: ${bank.name}`);
      seeded++;
    } else {
      console.log(`  ⚠️  No coords for: ${bank.name}`);
    }
  }

  console.log(`\n✅ Done — ${seeded} banks seeded`);
  await mongoose.disconnect();
}

run().catch(err => { console.error(err); process.exit(1); });
