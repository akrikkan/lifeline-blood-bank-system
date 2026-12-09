
require("dotenv").config();

const mongoose = require("mongoose");
const seedAdmin = require("./seedAdmin");
const winston = require("winston");

const logger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.printf(
      ({ timestamp, level, message }) =>
        `${timestamp} [${level}]: ${message}`
    )
  ),
  transports: [new winston.transports.Console()],
});

async function seed() {
  try {
    const mongoUri = process.env.MONGODB_URI;

    if (!mongoUri) {
      throw new Error(
        "MONGODB_URI is not configured. Check your environment variables."
      );
    }

    await mongoose.connect(mongoUri);

    logger.info("MongoDB connected");

    await seedAdmin(logger);

    logger.info("Seeding completed successfully");
  } catch (err) {
    logger.error(`Seeding error: ${err.message}`);
    process.exitCode = 1;
  } finally {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
      logger.info("MongoDB disconnected");
    }
  }
}

seed();
