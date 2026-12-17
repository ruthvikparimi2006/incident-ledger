const mongoose = require("mongoose");

/**
 * Connects the application to MongoDB using MONGO_URI from environment variables.
 * Fails fast (process.exit(1)) if the URI is missing or unreachable so the API
 * never boots into a broken state where every request hangs or fails.
 */
async function connectDB() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    console.error("Database connection failed: MONGO_URI is not set in environment.");
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (error) {
    console.error(`MongoDB connection error: ${error.message}`);
    process.exit(1);
  }
}

module.exports = connectDB;
