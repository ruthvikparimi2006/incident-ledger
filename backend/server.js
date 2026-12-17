const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const serviceRoutes = require("./routes/serviceRoutes");
const incidentRoutes = require("./routes/incidentRoutes");
const { notFound, errorHandler } = require("./middleware/errorHandler");

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Normalize configured frontend origins (strip trailing slashes) and always permit local Vite dev server.
const rawOrigins = [
  process.env.FRONTEND_URL,
  process.env.CLIENT_ORIGIN,
  "http://localhost:5173",
]
  .filter(Boolean)
  .flatMap((entry) => entry.split(","))
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const allowedOrigins = Array.from(new Set(rawOrigins));

app.use(
  cors({
    origin: (origin, callback) => {
      // Permit non-browser clients (curl, Postman, Render health checks) that send no Origin header.
      if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ""))) {
        return callback(null, true);
      }
      const corsError = new Error(`CORS blocked for origin: ${origin}`);
      corsError.statusCode = 403;
      return callback(corsError);
    },
  })
);

app.use(express.json({ limit: "1mb" }));

/**
 * Health check endpoint used to verify server readiness and MongoDB connectivity.
 */
app.get("/api/health", (req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    status: dbReady ? "ok" : "degraded",
    database: dbReady ? "connected" : "disconnected",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/services", serviceRoutes);
app.use("/api/incidents", incidentRoutes);

app.use(notFound);
app.use(errorHandler);

/**
 * Connect to MongoDB before opening the HTTP port so incoming requests never
 * hit uninitialized database models.
 */
connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`IncidentLedger API running on http://localhost:${PORT}`);
  });
});
