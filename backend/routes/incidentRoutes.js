const express = require("express");
const { body, query } = require("express-validator");
const {
  getIncidentSummary,
  getIncidents,
  getIncidentById,
  createIncident,
  updateIncident,
  deleteIncident,
  addActionItem,
  updateActionItem,
  deleteActionItem,
} = require("../controllers/incidentController");
const {
  asyncHandler,
  validateObjectId,
  handleValidationErrors,
} = require("../middleware/validateRequest");

const router = express.Router();

const SEVERITIES = ["SEV1", "SEV2", "SEV3", "SEV4"];
const ENVIRONMENTS = ["production", "staging", "development"];
const STATUSES = ["investigating", "identified", "monitoring", "resolved"];

const listQueryRules = [
  query("status").optional().isIn(STATUSES).withMessage("Invalid status filter."),
  query("severity").optional().isIn(SEVERITIES).withMessage("Invalid severity filter."),
  query("environment").optional().isIn(ENVIRONMENTS).withMessage("Invalid environment filter."),
  query("service").optional().isMongoId().withMessage("Invalid service ID filter."),
  query("sort").optional().isIn(["newest", "oldest", "severity"]).withMessage("Invalid sort option."),
];

const createIncidentRules = [
  body("title")
    .trim()
    .notEmpty()
    .withMessage("Incident title is required.")
    .isLength({ min: 5, max: 140 })
    .withMessage("Incident title must be between 5 and 140 characters."),
  body("service")
    .notEmpty()
    .withMessage("Service is required.")
    .isMongoId()
    .withMessage("Service must be a valid ID."),
  body("severity")
    .optional()
    .isIn(SEVERITIES)
    .withMessage("Severity must be SEV1, SEV2, SEV3, or SEV4."),
  body("environment")
    .optional()
    .isIn(ENVIRONMENTS)
    .withMessage("Environment must be production, staging, or development."),
  body("status")
    .optional()
    .isIn(STATUSES)
    .withMessage("Status must be investigating, identified, monitoring, or resolved."),
  body("summary")
    .trim()
    .notEmpty()
    .withMessage("Incident summary is required.")
    .isLength({ min: 10, max: 1000 })
    .withMessage("Incident summary must be between 10 and 1000 characters."),
  body("rootCause")
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Root cause cannot exceed 1000 characters."),
  body("startedAt")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("startedAt must be a valid ISO date."),
  body("resolvedAt")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("resolvedAt must be a valid ISO date."),
];

const updateIncidentRules = [
  body("title")
    .optional()
    .trim()
    .isLength({ min: 5, max: 140 })
    .withMessage("Incident title must be between 5 and 140 characters."),
  body("service")
    .optional()
    .isMongoId()
    .withMessage("Service must be a valid ID."),
  body("severity")
    .optional()
    .isIn(SEVERITIES)
    .withMessage("Severity must be SEV1, SEV2, SEV3, or SEV4."),
  body("environment")
    .optional()
    .isIn(ENVIRONMENTS)
    .withMessage("Environment must be production, staging, or development."),
  body("status")
    .optional()
    .isIn(STATUSES)
    .withMessage("Status must be investigating, identified, monitoring, or resolved."),
  body("summary")
    .optional()
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage("Incident summary must be between 10 and 1000 characters."),
  body("rootCause")
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage("Root cause cannot exceed 1000 characters."),
  body("startedAt")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("startedAt must be a valid ISO date."),
  body("resolvedAt")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("resolvedAt must be a valid ISO date."),
];

const createActionItemRules = [
  body("task")
    .trim()
    .notEmpty()
    .withMessage("Action item task is required.")
    .isLength({ min: 3, max: 200 })
    .withMessage("Task must be between 3 and 200 characters."),
  body("owner")
    .trim()
    .notEmpty()
    .withMessage("Action item owner is required.")
    .isLength({ min: 2, max: 60 })
    .withMessage("Owner must be between 2 and 60 characters."),
  body("dueDate")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("dueDate must be a valid ISO date."),
  body("completed")
    .optional()
    .isBoolean()
    .withMessage("completed must be a boolean."),
];

const updateActionItemRules = [
  body("task")
    .optional()
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage("Task must be between 3 and 200 characters."),
  body("owner")
    .optional()
    .trim()
    .isLength({ min: 2, max: 60 })
    .withMessage("Owner must be between 2 and 60 characters."),
  body("dueDate")
    .optional({ values: "falsy" })
    .isISO8601()
    .withMessage("dueDate must be a valid ISO date."),
  body("completed")
    .optional()
    .isBoolean()
    .withMessage("completed must be a boolean."),
];

// IMPORTANT: /summary must be registered before /:id so Express does not treat "summary" as an ObjectId.
router.get("/summary", asyncHandler(getIncidentSummary));
router.get("/", listQueryRules, handleValidationErrors, asyncHandler(getIncidents));
router.get("/:id", validateObjectId("id"), asyncHandler(getIncidentById));
router.post("/", createIncidentRules, handleValidationErrors, asyncHandler(createIncident));
router.patch(
  "/:id",
  validateObjectId("id"),
  updateIncidentRules,
  handleValidationErrors,
  asyncHandler(updateIncident)
);
router.delete("/:id", validateObjectId("id"), asyncHandler(deleteIncident));

// Embedded postmortem action item routes
router.post(
  "/:id/actions",
  validateObjectId("id"),
  createActionItemRules,
  handleValidationErrors,
  asyncHandler(addActionItem)
);
router.patch(
  "/:id/actions/:actionId",
  validateObjectId("id"),
  validateObjectId("actionId"),
  updateActionItemRules,
  handleValidationErrors,
  asyncHandler(updateActionItem)
);
router.delete(
  "/:id/actions/:actionId",
  validateObjectId("id"),
  validateObjectId("actionId"),
  asyncHandler(deleteActionItem)
);

module.exports = router;
