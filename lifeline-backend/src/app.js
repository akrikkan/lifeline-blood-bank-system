
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const winston = require("winston");
const connectDatabase = require("./config/database");

// ============================================================
// EXISTING API ROUTES
// ============================================================

const authRoutes = require("./routes/auth");
const bloodBankRoutes = require("./routes/bloodBanks");
const campRoutes = require("./routes/camps");
const bloodStockRoutes = require("./routes/bloodStock");
const feedbackRoutes = require("./routes/feedback");
const userRoutes = require("./routes/users");
const notificationRoutes = require("./routes/notifications");
const messageRoutes = require("./routes/messages");

// ============================================================
// LOGGER
// ============================================================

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

// ============================================================
// EXPRESS APPLICATION
// ============================================================

const app = express();

// ============================================================
// SECURITY MIDDLEWARE
// ============================================================

app.use(helmet());

// ============================================================
// CORS CONFIGURATION
// ============================================================

const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

// Allow local frontend during development only.
if (process.env.NODE_ENV !== "production") {
  allowedOrigins.push(
    "http://localhost:3000",
    "http://127.0.0.1:3000"
  );
}

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without an Origin header,
      // such as server-to-server requests.
      if (!origin) {
        return callback(null, true);
      }

      const normalizedOrigin = origin.replace(/\/+$/, "");

      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }

      logger.warn(`CORS blocked origin: ${origin}`);

      return callback(
        new Error("Not allowed by CORS")
      );
    },

    credentials: true,
  })
);

// ============================================================
// BODY PARSERS
// ============================================================

app.use(
  express.json({
    limit: "10mb",
  })
);

app.use(
  express.urlencoded({
    extended: true,
    limit: "10mb",
  })
);

// ============================================================
// RATE LIMITER
// ============================================================

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,

  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },

  skip: (req) => req.path === "/api/health",
});

app.use("/api/", limiter);

// ============================================================
// ROOT ROUTE
// ============================================================

app.get("/", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "LifeLine API is running",
    version: "1.0.0",
    environment: process.env.NODE_ENV || "development",
  });
});

// ============================================================
// HEALTH CHECK
// ============================================================

app.get("/api/health", (_req, res) => {
  const databaseConnected =
    mongoose.connection.readyState === 1;

  res.status(200).json({
    success: true,
    status: "ok",
    message: "LifeLine API is running",

    database: databaseConnected
      ? "connected"
      : "disconnected",

    databaseName: mongoose.connection.name || null,

    timestamp: new Date().toISOString(),
  });
});

// ============================================================
// DATABASE CONNECTION MIDDLEWARE
// ============================================================

app.use(async (_req, _res, next) => {
  try {
    await connectDatabase();
    next();
  } catch (error) {
    logger.error(
      `Database connection failed: ${error.message}`
    );

    next(error);
  }
});

// ============================================================
// EXISTING API ROUTES
// ============================================================

app.use("/api/auth", authRoutes);
app.use("/api/blood-banks", bloodBankRoutes);
app.use("/api/camps", campRoutes);
app.use("/api/blood-stock", bloodStockRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/users", userRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/messages", messageRoutes);

// ============================================================
// 404 HANDLER
// ============================================================

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// ============================================================
// GLOBAL ERROR HANDLER
// ============================================================

app.use((err, _req, res, _next) => {
  logger.error(`API Error: ${err.message}`);

  // CORS rejection
  if (err.message === "Not allowed by CORS") {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed by CORS",
    });
  }

  const statusCode = err.statusCode || 500;

  res.status(statusCode).json({
    success: false,

    message:
      statusCode === 500
        ? "Internal server error"
        : err.message || "Request failed",
  });
});

// ============================================================
// EXPORT EXPRESS APPLICATION
// ============================================================

module.exports = app;
