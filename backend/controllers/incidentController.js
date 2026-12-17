const mongoose = require("mongoose");
const Incident = require("../models/Incident");
const Service = require("../models/Service");

/**
 * Escapes special RegExp characters in user search input so partial text searches
 * never throw invalid regex syntax errors or cause catastrophic backtracking.
 */
function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Computes real-time operational metrics via MongoDB $facet aggregation:
 * total, active, critical active (SEV1/SEV2), resolved count, average MTTR,
 * open postmortem action items, and severity distribution.
 */
async function getIncidentSummary(req, res) {
  const [result] = await Incident.aggregate([
    {
      $facet: {
        overview: [
          {
            $group: {
              _id: null,
              totalIncidents: { $sum: 1 },
              activeIncidents: {
                $sum: { $cond: [{ $ne: ["$status", "resolved"] }, 1, 0] },
              },
              criticalActiveIncidents: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $ne: ["$status", "resolved"] },
                        { $in: ["$severity", ["SEV1", "SEV2"]] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              resolvedIncidents: {
                $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] },
              },
              avgDurationMinutes: {
                $avg: {
                  $cond: [
                    { $eq: ["$status", "resolved"] },
                    "$durationMinutes",
                    null,
                  ],
                },
              },
            },
          },
        ],
        openActions: [
          { $unwind: "$actionItems" },
          { $match: { "actionItems.completed": false } },
          { $count: "count" },
        ],
        severityBreakdown: [
          {
            $group: {
              _id: "$severity",
              count: { $sum: 1 },
            },
          },
        ],
      },
    },
  ]);

  const overview = result?.overview?.[0] || {
    totalIncidents: 0,
    activeIncidents: 0,
    criticalActiveIncidents: 0,
    resolvedIncidents: 0,
    avgDurationMinutes: null,
  };

  const openActionItems = result?.openActions?.[0]?.count || 0;
  const bySeverity = { SEV1: 0, SEV2: 0, SEV3: 0, SEV4: 0 };
  for (const row of result?.severityBreakdown || []) {
    if (row._id in bySeverity) {
      bySeverity[row._id] = row.count;
    }
  }

  res.status(200).json({
    data: {
      totalIncidents: overview.totalIncidents,
      activeIncidents: overview.activeIncidents,
      criticalActiveIncidents: overview.criticalActiveIncidents,
      resolvedIncidents: overview.resolvedIncidents,
      avgDurationMinutes:
        overview.avgDurationMinutes !== null
          ? Math.round(overview.avgDurationMinutes)
          : null,
      openActionItems,
      bySeverity,
    },
  });
}

/**
 * Lists incidents with optional filtering (status, severity, environment, service, search)
 * and sorting (newest, oldest, severity), populating referenced service metadata.
 */
async function getIncidents(req, res) {
  const { status, severity, environment, service, search, sort = "newest" } = req.query;

  const filter = {};
  if (status) filter.status = status;
  if (severity) filter.severity = severity;
  if (environment) filter.environment = environment;
  if (service) filter.service = service;

  if (search && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ title: pattern }, { summary: pattern }];
  }

  let sortOption = { createdAt: -1 };
  if (sort === "oldest") {
    sortOption = { createdAt: 1 };
  } else if (sort === "severity") {
    // "SEV1" < "SEV2" < "SEV3" < "SEV4" sorts lexicographically from highest to lowest urgency.
    sortOption = { severity: 1, createdAt: -1 };
  }

  const incidents = await Incident.find(filter)
    .populate("service", "name ownerTeam tier")
    .sort(sortOption)
    .lean();

  res.status(200).json({ data: incidents });
}

/**
 * Retrieves a single incident by ID along with its populated service metadata.
 */
async function getIncidentById(req, res) {
  const incident = await Incident.findById(req.params.id)
    .populate("service", "name ownerTeam tier description")
    .lean();

  if (!incident) {
    const error = new Error("Incident not found.");
    error.statusCode = 404;
    throw error;
  }

  res.status(200).json({ data: incident });
}

/**
 * Creates a new incident after verifying the referenced Service exists in MongoDB.
 */
async function createIncident(req, res) {
  const {
    title,
    service: serviceId,
    severity,
    environment,
    status,
    summary,
    rootCause,
    startedAt,
    resolvedAt,
  } = req.body;

  if (!serviceId || !mongoose.Types.ObjectId.isValid(serviceId)) {
    const error = new Error("Service must be a valid ID.");
    error.statusCode = 400;
    throw error;
  }

  const effectiveStatus = status || "investigating";
  if (resolvedAt && effectiveStatus !== "resolved") {
    const error = new Error("resolvedAt can only be provided when status is resolved.");
    error.statusCode = 400;
    throw error;
  }

  const serviceExists = await Service.exists({ _id: serviceId });
  if (!serviceExists) {
    const error = new Error("Referenced service was not found.");
    error.statusCode = 404;
    throw error;
  }

  const incident = await Incident.create({
    title,
    service: serviceId,
    severity,
    environment,
    status,
    summary,
    rootCause: rootCause || "",
    startedAt: startedAt || undefined,
    resolvedAt: resolvedAt || null,
  });

  await incident.populate("service", "name ownerTeam tier");

  res.status(201).json({ data: incident });
}

/**
 * Updates an incident using findById + save() rather than findByIdAndUpdate() so
 * Mongoose pre("validate"), conditional rootCause checks, and pre("save") MTTR hooks run.
 */
async function updateIncident(req, res) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    const error = new Error("Incident not found.");
    error.statusCode = 404;
    throw error;
  }

  if (req.body.service !== undefined) {
    if (!req.body.service || !mongoose.Types.ObjectId.isValid(req.body.service)) {
      const error = new Error("Service must be a valid ID.");
      error.statusCode = 400;
      throw error;
    }
    const serviceExists = await Service.exists({ _id: req.body.service });
    if (!serviceExists) {
      const error = new Error("Referenced service was not found.");
      error.statusCode = 404;
      throw error;
    }
    incident.service = req.body.service;
  }

  const nextStatus = req.body.status !== undefined ? req.body.status : incident.status;
  if (req.body.resolvedAt && nextStatus !== "resolved") {
    const error = new Error("resolvedAt can only be provided when status is resolved.");
    error.statusCode = 400;
    throw error;
  }

  const allowedFields = [
    "title",
    "severity",
    "environment",
    "status",
    "summary",
    "rootCause",
    "startedAt",
  ];
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      incident[field] = req.body[field];
    }
  }

  if (req.body.resolvedAt !== undefined) {
    incident.resolvedAt = req.body.resolvedAt || null;
  }

  await incident.save();
  await incident.populate("service", "name ownerTeam tier description");

  res.status(200).json({ data: incident });
}

/**
 * Permanently deletes an incident and its embedded action items.
 */
async function deleteIncident(req, res) {
  const deleted = await Incident.findByIdAndDelete(req.params.id);
  if (!deleted) {
    const error = new Error("Incident not found.");
    error.statusCode = 404;
    throw error;
  }

  res.status(200).json({
    message: "Incident deleted.",
  });
}

/**
 * Appends a postmortem remediation action item to an existing incident.
 */
async function addActionItem(req, res) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    const error = new Error("Incident not found.");
    error.statusCode = 404;
    throw error;
  }

  incident.actionItems.push({
    task: req.body.task,
    owner: req.body.owner,
    dueDate: req.body.dueDate || null,
    completed: Boolean(req.body.completed),
  });

  await incident.save();
  await incident.populate("service", "name ownerTeam tier description");

  res.status(201).json({ data: incident });
}

/**
 * Updates an embedded action item (e.g., toggling completed state or editing task/owner).
 */
async function updateActionItem(req, res) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    const error = new Error("Incident not found.");
    error.statusCode = 404;
    throw error;
  }

  const actionItem = incident.actionItems.id(req.params.actionId);
  if (!actionItem) {
    const error = new Error("Action item not found.");
    error.statusCode = 404;
    throw error;
  }

  if (req.body.task !== undefined) actionItem.task = req.body.task;
  if (req.body.owner !== undefined) actionItem.owner = req.body.owner;
  if (req.body.dueDate !== undefined) actionItem.dueDate = req.body.dueDate || null;
  if (req.body.completed !== undefined) actionItem.completed = Boolean(req.body.completed);

  await incident.save();
  await incident.populate("service", "name ownerTeam tier description");

  res.status(200).json({ data: incident });
}

/**
 * Removes an embedded action item subdocument from an incident.
 */
async function deleteActionItem(req, res) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) {
    const error = new Error("Incident not found.");
    error.statusCode = 404;
    throw error;
  }

  const actionItem = incident.actionItems.id(req.params.actionId);
  if (!actionItem) {
    const error = new Error("Action item not found.");
    error.statusCode = 404;
    throw error;
  }

  actionItem.deleteOne();
  await incident.save();
  await incident.populate("service", "name ownerTeam tier description");

  res.status(200).json({ data: incident });
}

module.exports = {
  getIncidentSummary,
  getIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  deleteIncident,
  addActionItem,
  updateActionItem,
  deleteActionItem,
};
