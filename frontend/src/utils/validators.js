/**
 * Client-side validators mirroring the backend Mongoose schemas and express-validator
 * rules so users get immediate inline feedback before submitting a request.
 */

const VALID_TIERS = ["critical", "high", "standard"];
const VALID_SEVERITIES = ["SEV1", "SEV2", "SEV3", "SEV4"];
const VALID_ENVIRONMENTS = ["production", "staging", "development"];
const VALID_STATUSES = ["investigating", "identified", "monitoring", "resolved"];

export function validateServiceForm(values) {
  const fieldErrors = {};
  const name = (values.name || "").trim();
  const ownerTeam = (values.ownerTeam || "").trim();
  const tier = values.tier || "standard";
  const description = (values.description || "").trim();

  if (name.length < 2 || name.length > 60) {
    fieldErrors.name = "Service name must be between 2 and 60 characters.";
  }

  if (ownerTeam.length < 2 || ownerTeam.length > 60) {
    fieldErrors.ownerTeam = "Owner team must be between 2 and 60 characters.";
  }

  if (!VALID_TIERS.includes(tier)) {
    fieldErrors.tier = "Tier must be critical, high, or standard.";
  }

  if (description.length > 300) {
    fieldErrors.description = "Description cannot exceed 300 characters.";
  }

  return {
    fieldErrors,
    isValid: Object.keys(fieldErrors).length === 0,
  };
}

export function validateIncidentForm(values) {
  const fieldErrors = {};
  const title = (values.title || "").trim();
  const service = values.service || "";
  const severity = values.severity || "SEV3";
  const environment = values.environment || "production";
  const status = values.status || "investigating";
  const summary = (values.summary || "").trim();
  const rootCause = (values.rootCause || "").trim();

  if (title.length < 5 || title.length > 140) {
    fieldErrors.title = "Title must be between 5 and 140 characters.";
  }

  if (!service) {
    fieldErrors.service = "Please select a service.";
  }

  if (!VALID_SEVERITIES.includes(severity)) {
    fieldErrors.severity = "Severity must be SEV1, SEV2, SEV3, or SEV4.";
  }

  if (!VALID_ENVIRONMENTS.includes(environment)) {
    fieldErrors.environment = "Environment must be production, staging, or development.";
  }

  if (!VALID_STATUSES.includes(status)) {
    fieldErrors.status = "Invalid status selected.";
  }

  if (summary.length < 10 || summary.length > 1000) {
    fieldErrors.summary = "Summary must be between 10 and 1000 characters.";
  }

  if (rootCause.length > 1000) {
    fieldErrors.rootCause = "Root cause cannot exceed 1000 characters.";
  } else if (status === "resolved" && rootCause.length < 5) {
    fieldErrors.rootCause =
      "A root cause (at least 5 characters) is required when resolving an incident.";
  }

  const maxAllowedMs = Date.now() + 60000;
  const startMs = values.startedAt ? new Date(values.startedAt).getTime() : null;
  if (values.startedAt && Number.isNaN(startMs)) {
    fieldErrors.startedAt = "Start time must be a valid date.";
  } else if (startMs && startMs > maxAllowedMs) {
    fieldErrors.startedAt = "Start time cannot be in the future.";
  }

  if (status === "resolved" && values.resolvedAt) {
    const resolvedMs = new Date(values.resolvedAt).getTime();
    if (Number.isNaN(resolvedMs)) {
      fieldErrors.resolvedAt = "Resolved time must be a valid date.";
    } else {
      if (startMs && resolvedMs < startMs) {
        fieldErrors.resolvedAt = "Resolved time cannot be earlier than incident start time.";
      }
      if (resolvedMs > maxAllowedMs) {
        fieldErrors.resolvedAt = "Resolved time cannot be in the future.";
      }
    }
  }

  return {
    fieldErrors,
    isValid: Object.keys(fieldErrors).length === 0,
  };
}

export function validateActionItemForm(values) {
  const fieldErrors = {};
  const task = (values.task || "").trim();
  const owner = (values.owner || "").trim();

  if (task.length < 3 || task.length > 200) {
    fieldErrors.task = "Task must be between 3 and 200 characters.";
  }

  if (owner.length < 2 || owner.length > 60) {
    fieldErrors.owner = "Owner must be between 2 and 60 characters.";
  }

  if (values.dueDate) {
    const dueMs = new Date(values.dueDate).getTime();
    if (Number.isNaN(dueMs)) {
      fieldErrors.dueDate = "Due date must be a valid date.";
    }
  }

  return {
    fieldErrors,
    isValid: Object.keys(fieldErrors).length === 0,
  };
}
