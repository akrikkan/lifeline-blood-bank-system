
const User = require("../models/User");
const BloodBank = require("../models/BloodBank");
const BloodStock = require("../models/BloodStock");
const Camp = require("../models/Camp");

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function futureDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split("T")[0];
}

function stockStatus(units, max) {
  if (units >= max * 0.7) return "high";
  if (units >= max * 0.35) return "medium";
  return "low";
}

// ============================================================
// ADMIN AND DEMO DATA SEEDING
// ============================================================

module.exports = async function seedAdmin(logger) {

  // ==========================================================
  // 1. ADMIN USER
  // ==========================================================

  const exists = await User.findOne({ role: "admin" });

  if (!exists) {
    const adminName = process.env.ADMIN_NAME;
    const adminEmail = process.env.ADMIN_EMAIL;
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (!adminName || !adminEmail || !adminPassword) {
      throw new Error(
        "Admin creation requires ADMIN_NAME, ADMIN_EMAIL and ADMIN_PASSWORD environment variables."
      );
    }

    await User.create({
      fullName: adminName,
      email: adminEmail,
      password: adminPassword,
      role: "admin",
      avatar: "AD",
      bloodType: "O+",
    });

    logger.info(`Admin created: ${adminEmail}`);
  } else {
    logger.info("Admin account already exists. Skipping creation.");
  }

  // ==========================================================
  // 2. SEED BLOOD BANKS
  // ==========================================================

  const bankCount = await BloodBank.countDocuments();

  if (bankCount === 0) {
    const banks = await BloodBank.insertMany([
      {
        name: "National Blood Centre",
        address: "555 Elvitigala Mawatha, Colombo 5",
        phone: "011-269-4500",
        email: "nbc@health.gov.lk",
        district: "Colombo",
        province: "Western Province",
        type: "Government",
        distance: "2.4 km",
        hours: "24/7",
        capacity: "High",
      },
      {
        name: "Teaching Hospital Kandy",
        address: "Kandy Road, Kandy",
        phone: "081-222-2261",
        email: "blood@thkandy.lk",
        district: "Kandy",
        province: "Central Province",
        type: "Government",
        distance: "12.8 km",
        hours: "24/7",
        capacity: "Medium",
      },
      {
        name: "Nawaloka Hospital Blood Bank",
        address: "23 Deshamanya H K Dharmadasa Mw, Colombo 2",
        phone: "011-254-4444",
        email: "blood@nawaloka.lk",
        district: "Colombo",
        province: "Western Province",
        type: "Private",
        distance: "3.1 km",
        hours: "8am–10pm",
        capacity: "High",
      },
      {
        name: "Jaffna Teaching Hospital",
        address: "Hospital Road, Jaffna",
        phone: "021-222-2261",
        email: "jth@health.gov.lk",
        district: "Jaffna",
        province: "Northern Province",
        type: "Government",
        distance: "24.5 km",
        hours: "24/7",
        capacity: "Medium",
      },
      {
        name: "Karapitiya Teaching Hospital",
        address: "Karapitiya, Galle",
        phone: "091-222-2261",
        email: "kth@health.gov.lk",
        district: "Galle",
        province: "Southern Province",
        type: "Government",
        distance: "18.2 km",
        hours: "24/7",
        capacity: "High",
      },
      {
        name: "Asiri Hospital Blood Bank",
        address: "181 Kirula Road, Colombo 5",
        phone: "011-452-3300",
        email: "blood@asiri.lk",
        district: "Colombo",
        province: "Western Province",
        type: "Private",
        distance: "4.5 km",
        hours: "8am–8pm",
        capacity: "Low",
      },
    ]);

    logger.info(`${banks.length} blood banks seeded`);

    // ========================================================
    // 3. SEED BLOOD STOCK
    // ========================================================

    const [
      nbc,
      kandy,
      nawaloka,
      jaffna,
      karapitiya,
      asiri,
    ] = banks;

    const stockEntries = [
      {
        bankId: nbc._id,
        bankName: nbc.name,
        district: "Colombo",
        province: "Western Province",
        type: "O+",
        component: "Whole Blood",
        units: 180,
        maxUnits: 200,
      },
      {
        bankId: nbc._id,
        bankName: nbc.name,
        district: "Colombo",
        province: "Western Province",
        type: "O-",
        component: "Whole Blood",
        units: 8,
        maxUnits: 60,
      },
      {
        bankId: nbc._id,
        bankName: nbc.name,
        district: "Colombo",
        province: "Western Province",
        type: "A+",
        component: "Platelets",
        units: 142,
        maxUnits: 150,
      },
      {
        bankId: kandy._id,
        bankName: kandy.name,
        district: "Kandy",
        province: "Central Province",
        type: "B+",
        component: "Platelets",
        units: 45,
        maxUnits: 100,
      },
      {
        bankId: kandy._id,
        bankName: kandy.name,
        district: "Kandy",
        province: "Central Province",
        type: "A-",
        component: "Plasma",
        units: 12,
        maxUnits: 80,
      },
      {
        bankId: nawaloka._id,
        bankName: nawaloka.name,
        district: "Colombo",
        province: "Western Province",
        type: "AB+",
        component: "RBC",
        units: 67,
        maxUnits: 120,
      },
      {
        bankId: jaffna._id,
        bankName: jaffna.name,
        district: "Jaffna",
        province: "Northern Province",
        type: "B-",
        component: "Whole Blood",
        units: 22,
        maxUnits: 80,
      },
      {
        bankId: karapitiya._id,
        bankName: karapitiya.name,
        district: "Galle",
        province: "Southern Province",
        type: "AB-",
        component: "Plasma",
        units: 9,
        maxUnits: 40,
      },
      {
        bankId: asiri._id,
        bankName: asiri.name,
        district: "Colombo",
        province: "Western Province",
        type: "O+",
        component: "RBC",
        units: 95,
        maxUnits: 150,
      },
    ].map((stock) => ({
      ...stock,
      status: stockStatus(stock.units, stock.maxUnits),
    }));

    await BloodStock.insertMany(stockEntries);

    logger.info(
      `${stockEntries.length} blood stock entries seeded`
    );
  }

  // ==========================================================
  // 4. SEED BLOOD CAMPS
  // ==========================================================

  const campCount = await Camp.countDocuments();

  if (campCount === 0) {
    const camps = await Camp.insertMany([
      {
        name: "Colombo City Blood Drive",
        date: futureDate(7),
        time: "8:00 AM – 4:00 PM",
        address: "Town Hall, Colombo 7",
        district: "Colombo",
        province: "Western Province",
        contact: "011-269-4500",
        organizer: "National Blood Centre",
        capacity: 200,
        registered: 143,
        status: "open",
      },
      {
        name: "Kandy University Camp",
        date: futureDate(14),
        time: "9:00 AM – 3:00 PM",
        address: "University of Peradeniya",
        district: "Kandy",
        province: "Central Province",
        contact: "081-238-9900",
        organizer: "Peradeniya Medical Faculty",
        capacity: 150,
        registered: 89,
        status: "open",
      },
      {
        name: "Galle Rotary Blood Camp",
        date: futureDate(18),
        time: "8:00 AM – 2:00 PM",
        address: "Galle International Stadium",
        district: "Galle",
        province: "Southern Province",
        contact: "091-222-5555",
        organizer: "Rotary Club Galle",
        capacity: 100,
        registered: 100,
        status: "full",
      },
      {
        name: "Jaffna Community Drive",
        date: futureDate(21),
        time: "7:00 AM – 1:00 PM",
        address: "Jaffna Cultural Center",
        district: "Jaffna",
        province: "Northern Province",
        contact: "021-222-9900",
        organizer: "Northern Health Ministry",
        capacity: 120,
        registered: 47,
        status: "open",
      },
      {
        name: "Kurunegala Hospital Camp",
        date: futureDate(28),
        time: "9:00 AM – 5:00 PM",
        address: "Kurunegala Teaching Hospital",
        district: "Kurunegala",
        province: "North-Western Province",
        contact: "037-222-1234",
        organizer: "Kurunegala Teaching Hospital",
        capacity: 180,
        registered: 62,
        status: "open",
      },
      {
        name: "Batticaloa Red Cross Drive",
        date: futureDate(35),
        time: "8:30 AM – 3:30 PM",
        address: "Batticaloa District Secretariat",
        district: "Batticaloa",
        province: "Eastern Province",
        contact: "065-222-3456",
        organizer: "Sri Lanka Red Cross",
        capacity: 90,
        registered: 31,
        status: "open",
      },
    ]);

    logger.info(`${camps.length} camps seeded`);
  }

  // ==========================================================
  // COMPLETED
  // ==========================================================

  logger.info("LifeLine seed initialization completed.");
};
