const dotenv = require("dotenv");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Service = require("./models/Service");
const Incident = require("./models/Incident");

dotenv.config();

/**
 * Populates MongoDB with realistic sample services and incidents for local
 * testing and demos. Clears existing data first so the script is repeatable.
 */
async function seedDatabase() {
  await connectDB();

  try {
    await Incident.deleteMany({});
    await Service.deleteMany({});

    const services = await Service.insertMany([
      {
        name: "auth-gateway",
        ownerTeam: "Platform Security",
        tier: "critical",
        description: "Handles OAuth token issuance, session validation, and API key checks.",
      },
      {
        name: "billing-worker",
        ownerTeam: "FinOps",
        tier: "high",
        description: "Processes usage metering, invoice generation, and Stripe webhook retries.",
      },
      {
        name: "telemetry-ingest",
        ownerTeam: "Observability",
        tier: "critical",
        description: "Receives and batches cluster metrics and container logs from edge agents.",
      },
      {
        name: "web-dashboard",
        ownerTeam: "Frontend Core",
        tier: "standard",
        description: "Customer-facing React portal for managing cloud deployments.",
      },
    ]);

    const serviceByName = Object.fromEntries(services.map((svc) => [svc.name, svc._id]));
    const now = Date.now();
    const minutesAgo = (mins) => new Date(now - mins * 60000);
    const daysFromNow = (days) => new Date(now + days * 86400000);

    // Use Incident.create so Mongoose validation and the pre("save") MTTR hook run.
    const incidents = await Incident.create([
      {
        title: "Elevated 502 errors on /oauth/token endpoint",
        service: serviceByName["auth-gateway"],
        severity: "SEV1",
        environment: "production",
        status: "investigating",
        summary:
          "Approximately 18% of token refresh requests are failing with 502 Bad Gateway after Redis connection pool saturation.",
        startedAt: minutesAgo(38),
        actionItems: [
          {
            task: "Capture Redis client pool metrics before failover",
            owner: "Ruthvik",
            dueDate: daysFromNow(1),
            completed: true,
          },
          {
            task: "Increase max connection pool limit and add circuit breaker",
            owner: "Ananya",
            dueDate: daysFromNow(2),
            completed: false,
          },
        ],
      },
      {
        title: "Delayed invoice webhook processing in EU region",
        service: serviceByName["billing-worker"],
        severity: "SEV2",
        environment: "production",
        status: "monitoring",
        summary:
          "Queue depth spiked to 4,200 jobs due to a slow third-party tax calculation endpoint; replicas scaled up and backlog is draining.",
        startedAt: minutesAgo(145),
        actionItems: [
          {
            task: "Add 3-second timeout and dead-letter queue alert for tax API",
            owner: "Karan",
            dueDate: daysFromNow(3),
            completed: false,
          },
        ],
      },
      {
        title: "Metric ingestion lag exceeding 5 minutes on staging cluster",
        service: serviceByName["telemetry-ingest"],
        severity: "SEV3",
        environment: "staging",
        status: "identified",
        summary:
          "Batch flusher goroutines blocked on an unindexed MongoDB lookup during synthetic load testing.",
        startedAt: minutesAgo(95),
        actionItems: [],
      },
      {
        title: "JWT signing key rotation caused 401 spike for mobile clients",
        service: serviceByName["auth-gateway"],
        severity: "SEV1",
        environment: "production",
        status: "resolved",
        summary:
          "Mobile clients caching the old JWKS payload for 15 minutes received 401 Unauthorized immediately after key rotation.",
        rootCause:
          "Old public key was removed from JWKS endpoint immediately instead of keeping a 30-minute overlap window.",
        startedAt: minutesAgo(1440),
        resolvedAt: minutesAgo(1392),
        actionItems: [
          {
            task: "Enforce dual-key overlap window in key rotation runbook",
            owner: "Ruthvik",
            dueDate: daysFromNow(1),
            completed: true,
          },
          {
            task: "Add automated Canary check for JWKS backward compatibility",
            owner: "Meera",
            dueDate: daysFromNow(5),
            completed: false,
          },
        ],
      },
      {
        title: "Deployment table pagination resets filter state on refresh",
        service: serviceByName["web-dashboard"],
        severity: "SEV4",
        environment: "production",
        status: "resolved",
        summary:
          "Users filtering deployments by region lost their selected region filter whenever auto-refresh polled every 30 seconds.",
        rootCause:
          "Polling hook reinitialized local state instead of preserving URL query parameters.",
        startedAt: minutesAgo(2880),
        resolvedAt: minutesAgo(2795),
        actionItems: [
          {
            task: "Sync filter state with URL search params and add regression test",
            owner: "Frontend Core",
            dueDate: daysFromNow(4),
            completed: true,
          },
        ],
      },
    ]);

    console.log(`Seeded ${services.length} services and ${incidents.length} incidents.`);
  } catch (error) {
    console.error(`Seed failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

seedDatabase();
