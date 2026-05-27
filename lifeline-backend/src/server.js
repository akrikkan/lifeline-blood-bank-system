require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const winston = require("winston");

// ─────────────────────────────────────────────────────────────
// ROUTES
// ─────────────────────────────────────────────────────────────
const authRoutes = require("./routes/auth");
const bloodBankRoutes = require("./routes/bloodBanks");
const campRoutes = require("./routes/camps");
const bloodStockRoutes = require("./routes/bloodStock");
const feedbackRoutes = require("./routes/feedback");
const userRoutes = require("./routes/users");
const notifRoutes = require("./routes/notifications");
const messageRoutes = require("./routes/messages");

// OPTIONAL: Auto create admin account
const seedAdmin = require("./utils/seedAdmin");

// ─────────────────────────────────────────────────────────────
// LOGGER CONFIGURATION
// ─────────────────────────────────────────────────────────────
const logger = winston.createLogger({
  level: "info",

  format: winston.format.combine(
    winston.format.timestamp({
      format: "YYYY-MM-DD HH:mm:ss",
    }),

    winston.format.printf(
      ({ timestamp, level, message }) =>
        `${timestamp} [${level}]: ${message}`
    )
  ),

  transports: [
    new winston.transports.Console(),
  ],
});

// ─────────────────────────────────────────────────────────────
// EXPRESS APP
// ─────────────────────────────────────────────────────────────
const app = express();

// ─────────────────────────────────────────────────────────────
// SECURITY MIDDLEWARE
// ─────────────────────────────────────────────────────────────

// Secure HTTP headers
app.use(helmet());

// Enable CORS
// Allow frontend from any localhost/Vercel during development
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

// Parse JSON requests
app.use(express.json());

// Parse form-urlencoded requests
app.use(express.urlencoded({ extended: true }));

// ─────────────────────────────────────────────────────────────
// RATE LIMITING
// ─────────────────────────────────────────────────────────────

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes

  max: 300, // max requests per IP

  message: {
    message: "Too many requests. Please try again later.",
  },

  // Skip health endpoint
  skip: (req) => req.path === "/api/health",
});

// Apply limiter to all API routes
app.use("/api/", limiter);

// ─────────────────────────────────────────────────────────────
// API ROUTES
// ─────────────────────────────────────────────────────────────

app.use("/api/auth", authRoutes);

app.use("/api/blood-banks", bloodBankRoutes);

app.use("/api/camps", campRoutes);

app.use("/api/blood-stock", bloodStockRoutes);

app.use("/api/feedback", feedbackRoutes);

app.use("/api/users", userRoutes);

app.use("/api/notifications", notifRoutes);

app.use("/api/messages", messageRoutes);

// ─────────────────────────────────────────────────────────────
// HEALTH CHECK ROUTE
// ─────────────────────────────────────────────────────────────

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    timestamp: new Date(),
  });
});

// ─────────────────────────────────────────────────────────────
// 404 ROUTE HANDLER
// ─────────────────────────────────────────────────────────────

app.use((_req, res) => {
  res.status(404).json({
    message: "Route not found",
  });
});

// ─────────────────────────────────────────────────────────────
// GLOBAL ERROR HANDLER
// ─────────────────────────────────────────────────────────────

app.use((err, _req, res, _next) => {
  logger.error(err.message);

  res.status(err.statusCode || 500).json({
    message: err.message || "Internal server error",
  });
});

// ─────────────────────────────────────────────────────────────
// DATABASE CONNECTION
// ─────────────────────────────────────────────────────────────

mongoose
  .connect(process.env.MONGODB_URI)

  .then(async () => {
    logger.info(
      `MongoDB connected: ${mongoose.connection.host}`
    );

    // Create admin automatically
    await seedAdmin(logger);

    // Start Express server
    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      logger.info(
        `LifeLine API running on port ${PORT} [${process.env.NODE_ENV || "development"}]`
      );
    });
  })

  .catch((err) => {
    logger.error(
      `MongoDB connection failed: ${err.message}`
    );

    process.exit(1);
  });