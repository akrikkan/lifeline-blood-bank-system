
const mongoose = require("mongoose");

let connectionPromise = null;

// ============================================================
// MONGODB CONNECTION
// ============================================================

const connectDatabase = async () => {
  const mongoUri = process.env.MONGODB_URI;

  if (!mongoUri) {
    throw new Error("MONGODB_URI is not configured");
  }

  // Reuse an existing connection.
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  // Reuse an ongoing connection attempt.
  if (connectionPromise) {
    return connectionPromise;
  }

  connectionPromise = mongoose
    .connect(mongoUri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 10000,
    })
    .then(() => {
      console.log(
        `MongoDB connected: ${mongoose.connection.name}`
      );

      return mongoose.connection;
    })
    .catch((error) => {
      connectionPromise = null;
      throw error;
    });

  return connectionPromise;
};

// Reset the cached promise if MongoDB disconnects.
mongoose.connection.on("disconnected", () => {
  connectionPromise = null;
});

module.exports = connectDatabase;
