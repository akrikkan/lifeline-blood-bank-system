
// ============================================================
// LIFELINE BACKEND - LOCAL SERVER
// ============================================================

// Load environment variables first
require("dotenv").config();

// ============================================================
// IMPORTS
// ============================================================

const mongoose = require("mongoose");
const winston = require("winston");

const app = require("./app");
const connectDatabase = require("./config/database");
const seedAdmin = require("./utils/seedAdmin");

// ============================================================
// LOGGER CONFIGURATION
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
// ADMIN INITIALIZATION
// Local development only
// ============================================================

const initializeAdmin = async () => {
  if (process.env.NODE_ENV === "production") {
    logger.info("Admin seeding skipped in production.");
    return;
  }

  await seedAdmin(logger);

  logger.info("Admin initialization completed.");
};

// ============================================================
// START EXPRESS SERVER
// ============================================================

const startServer = async () => {
  try {
    // 1. Connect MongoDB
    logger.info("Connecting to MongoDB...");

    await connectDatabase();

    logger.info("MongoDB connection successful.");

    // 2. Initialize admin and demo data locally
    await initializeAdmin();

    // 3. Start Express server
    const PORT = process.env.PORT || 5000;

    const server = app.listen(PORT, () => {
      logger.info("============================================");
      logger.info("        LIFELINE API SERVER STARTED");
      logger.info("============================================");

      logger.info(`Server: http://localhost:${PORT}`);

      logger.info(
        `Health: http://localhost:${PORT}/api/health`
      );

      logger.info(
        `Environment: ${process.env.NODE_ENV || "development"}`
      );

      logger.info(
        `Database: ${mongoose.connection.name}`
      );

      logger.info("============================================");
    });

    return server;

  } catch (error) {
    logger.error(
      `Server startup failed: ${error.message}`
    );

    process.exit(1);
  }
};

// ============================================================
// MONGOOSE CONNECTION EVENTS
// ============================================================

mongoose.connection.on("connected", () => {
  logger.info("Mongoose connection established");
});

mongoose.connection.on("disconnected", () => {
  logger.warn("MongoDB connection disconnected");
});

mongoose.connection.on("error", (error) => {
  logger.error(`MongoDB error: ${error.message}`);
});

// ============================================================
// PROCESS ERROR HANDLING
// ============================================================

process.on("unhandledRejection", (reason) => {
  logger.error(
    `Unhandled Promise Rejection: ${reason}`
  );
});

process.on("uncaughtException", (error) => {
  logger.error(
    `Uncaught Exception: ${error.message}`
  );

  process.exit(1);
});

// ============================================================
// GRACEFUL SHUTDOWN
// ============================================================

const gracefulShutdown = async (signal) => {
  logger.info(
    `${signal} received. Shutting down gracefully...`
  );

  try {
    await mongoose.connection.close();

    logger.info("MongoDB connection closed");

    process.exit(0);

  } catch (error) {
    logger.error(
      `Shutdown error: ${error.message}`
    );

    process.exit(1);
  }
};

process.on("SIGINT", () => {
  gracefulShutdown("SIGINT");
});

process.on("SIGTERM", () => {
  gracefulShutdown("SIGTERM");
});

// ============================================================
// START APPLICATION
// ============================================================

// Start only when server.js is executed directly.
// Importing this file will not automatically start the server.

if (require.main === module) {
  startServer();
}

// Export startup function
module.exports = {
  startServer,
};
