const router       = require("express").Router();
const jwt          = require("jsonwebtoken");
const User         = require("../models/User");
const sendEmail    = require("../utils/sendEmail");
const notifyAdmin  = require("../utils/notifyAdmin");
const { notifyUser } = require("../utils/notifyUser");
const { protect }  = require("../middleware/auth");

function signToken(id) {
  return jwt.sign({ id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

function userResponse(user) {
  return {
    id:        user._id,
    fullName:  user.fullName,
    email:     user.email,
    dob:       user.dob,
    address:   user.address,
    district:  user.district,
    bloodType: user.bloodType,
    avatar:    user.avatar,
    role:      user.role,
    createdAt: user.createdAt,
  };
}

// ── REGISTER — /api/auth/signup  AND  /api/auth/register ─────────────────────
async function handleRegister(req, res) {
  try {
    let { fullName, email, password, dob, address, district, bloodType } = req.body;

    if (!fullName || !email || !password)
      return res.status(400).json({ error: "fullName, email and password are required" });

    if (password.length < 6)
      return res.status(400).json({ error: "Password must be at least 6 characters" });

    email = email.toLowerCase().trim();

    if (await User.findOne({ email }))
      return res.status(409).json({ error: "Account already exists with this email" });

    const user = await User.create({
      fullName: fullName.trim(),
      email,
      password,
      dob:       dob       || "",
      address:   address   || "",
      district:  district  || "",
      bloodType: bloodType || "",
    });

    // ── Notify admin of new registration ─────────────────────────────────────
    notifyAdmin(
      "🆕 New User Registered",
      `${fullName}${bloodType ? ` (${bloodType})` : ""} from ${district || "unknown"} just created an account. Email: ${email}`,
      "info"
    );

    // ── Welcome notification + email to new user ──────────────────────────────
    notifyUser(
      user._id,
      "🎉 Welcome to LifeLine!",
      `Hi ${fullName}! Your account has been created. You can now find nearby blood banks, register for camps, and check real-time blood stock. Thank you for joining LifeLine!`,
      "success"
    );

    sendEmail({
      to:      email,
      subject: "Welcome to LifeLine!",
      html: `
        <h2>Hi ${fullName},</h2>
        <p>Your account has been created successfully.</p>
        <p>Email: <strong>${email}</strong></p>
        <p>Thank you for joining LifeLine — together we save lives.</p>
        <br><p>Team LifeLine</p>
      `,
    }).catch(err => console.log("Email failed:", err.message));

    return res.status(201).json({ token: signToken(user._id), user: userResponse(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

router.post("/signup",   handleRegister);
router.post("/register", handleRegister);

// ── LOGIN ─────────────────────────────────────────────────────────────────────
router.post("/login", async (req, res) => {
  try {
    let { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: "Email and password required" });

    email = email.toLowerCase().trim();
    const user = await User.findOne({ email });
    if (!user || !(await user.matchPassword(password)))
      return res.status(401).json({ error: "Invalid email or password" });

    // Notify admin of user login (skip for admin logins)
    if (user.role !== "admin") {
      notifyAdmin(
        "🔐 User Login",
        `${user.fullName}${user.bloodType ? ` (${user.bloodType})` : ""} logged in${user.district ? ` from ${user.district}` : ""}.`,
        "info"
      );
    }

    return res.json({ token: signToken(user._id), user: userResponse(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── GET CURRENT USER ──────────────────────────────────────────────────────────
router.get("/me", protect, async (req, res) => {
  try {
    return res.json(userResponse(req.user));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── GET ALL USERS (admin only) ────────────────────────────────────────────────
router.get("/users", protect, async (req, res) => {
  try {
    if (req.user.role !== "admin")
      return res.status(403).json({ error: "Admin access required" });
    const users = await User.find().select("-password").lean();
    return res.json(users.map(u => ({ ...u, id: u._id })));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── UPDATE PROFILE ────────────────────────────────────────────────────────────
router.put("/me", protect, async (req, res) => {
  try {
    const allowed = ["fullName", "dob", "address", "district", "bloodType"];
    const updates = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) updates[k] = req.body[k]; });

    if (updates.fullName) {
      updates.avatar = updates.fullName
        .split(" ").slice(0, 2).map(n => n[0]).join("").toUpperCase();
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true }).select("-password");

    // Notify admin + confirm to user
    notifyAdmin(
      "✏️ User Updated Profile",
      `${user.fullName}${user.bloodType ? ` (${user.bloodType})` : ""} updated their profile. District: ${user.district || "—"}.`,
      "info"
    );

    notifyUser(
      user._id,
      "✅ Profile Updated",
      `Your profile was updated successfully. Blood type: ${user.bloodType || "—"}, District: ${user.district || "—"}.`,
      "success"
    );

    return res.json(userResponse(user));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
