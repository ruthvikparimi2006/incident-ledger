const Service = require("../models/Service");
const Incident = require("../models/Incident");

/**
 * Lists all services sorted alphabetically along with their total and active
 * incident counts. Uses a single Incident aggregation instead of per-service queries
 * to avoid N+1 database round trips.
 */
async function getServices(req, res) {
  const [services, incidentCounts] = await Promise.all([
    Service.find().sort({ name: 1 }).lean(),
    Incident.aggregate([
      {
        $group: {
          _id: "$service",
          totalIncidents: { $sum: 1 },
          activeIncidents: {
            $sum: { $cond: [{ $ne: ["$status", "resolved"] }, 1, 0] },
          },
        },
      },
    ]),
  ]);

  const countsByServiceId = new Map(
    incidentCounts.map((entry) => [
      String(entry._id),
      {
        totalIncidents: entry.totalIncidents,
        activeIncidents: entry.activeIncidents,
      },
    ])
  );

  const enrichedServices = services.map((service) => {
    const counts = countsByServiceId.get(String(service._id)) || {
      totalIncidents: 0,
      activeIncidents: 0,
    };
    return {
      ...service,
      ...counts,
    };
  });

  res.status(200).json({ data: enrichedServices });
}

/**
 * Registers a new service. Duplicate names are caught by MongoDB's unique index
 * (error code 11000) and normalized to 409 Conflict by errorHandler.
 */
async function createService(req, res) {
  const { name, ownerTeam, tier, description } = req.body;

  const service = await Service.create({
    name,
    ownerTeam,
    tier,
    description,
  });

  res.status(201).json({
    data: {
      ...service.toObject(),
      totalIncidents: 0,
      activeIncidents: 0,
    },
  });
}

/**
 * Updates an existing service using findById + save() so Mongoose trim, lowercase,
 * and field validations run consistently.
 */
async function updateService(req, res) {
  const service = await Service.findById(req.params.id);
  if (!service) {
    const error = new Error("Service not found.");
    error.statusCode = 404;
    throw error;
  }

  const allowedFields = ["name", "ownerTeam", "tier", "description"];
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      service[field] = req.body[field];
    }
  }

  await service.save();

  const [totalIncidents, activeIncidents] = await Promise.all([
    Incident.countDocuments({ service: service._id }),
    Incident.countDocuments({ service: service._id, status: { $ne: "resolved" } }),
  ]);

  res.status(200).json({
    data: {
      ...service.toObject(),
      totalIncidents,
      activeIncidents,
    },
  });
}

/**
 * Deletes a service only if no incidents reference it, preserving referential integrity.
 */
async function deleteService(req, res) {
  const service = await Service.findById(req.params.id);
  if (!service) {
    const error = new Error("Service not found.");
    error.statusCode = 404;
    throw error;
  }

  const linkedIncidentCount = await Incident.countDocuments({ service: service._id });
  if (linkedIncidentCount > 0) {
    const error = new Error(
      `Cannot delete "${service.name}" because ${linkedIncidentCount} incident(s) reference it.`
    );
    error.statusCode = 409;
    throw error;
  }

  await service.deleteOne();

  res.status(200).json({
    message: `Service "${service.name}" deleted.`,
  });
}

module.exports = {
  getServices,
  createService,
  updateService,
  deleteService,
};
