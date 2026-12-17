import { useEffect, useState } from "react";
import { extractApiError } from "../services/api";
import { toDateTimeLocalInput } from "../utils/formatters";
import { validateIncidentForm } from "../utils/validators";

/**
 * Reusable modal form for creating or editing an incident.
 * Enforces the same validation rules as the backend (including requiring a root cause
 * before an incident can be resolved) and surfaces API errors inline.
 */
export default function IncidentFormModal({
  isOpen,
  onClose,
  onSubmit,
  services = [],
  initialData = null,
}) {
  const isEditing = Boolean(initialData);

  const [formValues, setFormValues] = useState({
    title: "",
    service: "",
    severity: "SEV3",
    environment: "production",
    status: "investigating",
    summary: "",
    rootCause: "",
    startedAt: "",
    resolvedAt: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      setFormValues({
        title: initialData.title || "",
        service: initialData.service?._id || initialData.service || "",
        severity: initialData.severity || "SEV3",
        environment: initialData.environment || "production",
        status: initialData.status || "investigating",
        summary: initialData.summary || "",
        rootCause: initialData.rootCause || "",
        startedAt: toDateTimeLocalInput(initialData.startedAt),
        resolvedAt: toDateTimeLocalInput(initialData.resolvedAt),
      });
    } else {
      setFormValues({
        title: "",
        service: services[0]?._id || "",
        severity: "SEV3",
        environment: "production",
        status: "investigating",
        summary: "",
        rootCause: "",
        startedAt: toDateTimeLocalInput(new Date().toISOString()),
        resolvedAt: "",
      });
    }

    setFieldErrors({});
    setServerError("");
  }, [isOpen, initialData, services]);

  if (!isOpen) return null;

  function handleChange(event) {
    const { name, value } = event.target;
    setFormValues((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (next[name]) next[name] = "";
      // Clear resolution-only errors if user switches status away from resolved,
      // while preserving typed rootCause notes so nothing is accidentally lost.
      if (name === "status" && value !== "resolved") {
        next.rootCause = "";
        next.resolvedAt = "";
      }
      return next;
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const { fieldErrors: errors, isValid } = validateIncidentForm(formValues);
    if (!isValid) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      title: formValues.title.trim(),
      service: formValues.service,
      severity: formValues.severity,
      environment: formValues.environment,
      status: formValues.status,
      summary: formValues.summary.trim(),
      rootCause: formValues.rootCause.trim(),
      startedAt: formValues.startedAt
        ? new Date(formValues.startedAt).toISOString()
        : undefined,
      resolvedAt:
        formValues.status === "resolved" && formValues.resolvedAt
          ? new Date(formValues.resolvedAt).toISOString()
          : null,
    };

    try {
      setSubmitting(true);
      await onSubmit(payload);
      onClose();
    } catch (error) {
      setServerError(extractApiError(error, "Failed to save incident."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="incident-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="incident-modal-title" className="modal-title">
            {isEditing ? "Edit Incident" : "Log New Incident"}
          </h2>
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        {serverError && (
          <div className="alert alert-error" role="alert">
            <span>{serverError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="field-group">
            <label htmlFor="inc-title" className="field-label">
              Title *
            </label>
            <input
              id="inc-title"
              name="title"
              className={`input ${fieldErrors.title ? "input-error" : ""}`}
              value={formValues.title}
              onChange={handleChange}
              placeholder="e.g., Elevated 502 errors on /oauth/token"
            />
            {fieldErrors.title && <span className="field-error-text">{fieldErrors.title}</span>}
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="inc-service" className="field-label">
                Affected Service *
              </label>
              <select
                id="inc-service"
                name="service"
                className={`select ${fieldErrors.service ? "input-error" : ""}`}
                value={formValues.service}
                onChange={handleChange}
              >
                <option value="">Select a service...</option>
                {services.map((svc) => (
                  <option key={svc._id} value={svc._id}>
                    {svc.name} ({svc.ownerTeam})
                  </option>
                ))}
              </select>
              {fieldErrors.service && (
                <span className="field-error-text">{fieldErrors.service}</span>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="inc-severity" className="field-label">
                Severity *
              </label>
              <select
                id="inc-severity"
                name="severity"
                className="select"
                value={formValues.severity}
                onChange={handleChange}
              >
                <option value="SEV1">SEV1 — Critical Outage</option>
                <option value="SEV2">SEV2 — Major Degradation</option>
                <option value="SEV3">SEV3 — Minor Impact</option>
                <option value="SEV4">SEV4 — Low / Cosmetic</option>
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="inc-env" className="field-label">
                Environment
              </label>
              <select
                id="inc-env"
                name="environment"
                className="select"
                value={formValues.environment}
                onChange={handleChange}
              >
                <option value="production">production</option>
                <option value="staging">staging</option>
                <option value="development">development</option>
              </select>
            </div>

            <div className="field-group">
              <label htmlFor="inc-status" className="field-label">
                Status
              </label>
              <select
                id="inc-status"
                name="status"
                className="select"
                value={formValues.status}
                onChange={handleChange}
              >
                <option value="investigating">investigating</option>
                <option value="identified">identified</option>
                <option value="monitoring">monitoring</option>
                <option value="resolved">resolved</option>
              </select>
            </div>
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="inc-started" className="field-label">
                Started At
              </label>
              <input
                id="inc-started"
                type="datetime-local"
                name="startedAt"
                className={`input ${fieldErrors.startedAt ? "input-error" : ""}`}
                value={formValues.startedAt}
                onChange={handleChange}
              />
              {fieldErrors.startedAt && (
                <span className="field-error-text">{fieldErrors.startedAt}</span>
              )}
            </div>

            {formValues.status === "resolved" && (
              <div className="field-group">
                <label htmlFor="inc-resolved" className="field-label">
                  Resolved At (optional, defaults to now)
                </label>
                <input
                  id="inc-resolved"
                  type="datetime-local"
                  name="resolvedAt"
                  className={`input ${fieldErrors.resolvedAt ? "input-error" : ""}`}
                  value={formValues.resolvedAt}
                  onChange={handleChange}
                />
                {fieldErrors.resolvedAt && (
                  <span className="field-error-text">{fieldErrors.resolvedAt}</span>
                )}
              </div>
            )}
          </div>

          <div className="field-group">
            <label htmlFor="inc-summary" className="field-label">
              Impact Summary *
            </label>
            <textarea
              id="inc-summary"
              name="summary"
              rows={3}
              className={`textarea ${fieldErrors.summary ? "input-error" : ""}`}
              value={formValues.summary}
              onChange={handleChange}
              placeholder="Describe symptoms, affected users/endpoints, and current mitigation..."
            />
            {fieldErrors.summary && <span className="field-error-text">{fieldErrors.summary}</span>}
          </div>

          <div className="field-group">
            <label htmlFor="inc-rootcause" className="field-label">
              Root Cause {formValues.status === "resolved" ? "* (Required to resolve)" : "(Optional until resolved)"}
            </label>
            <textarea
              id="inc-rootcause"
              name="rootCause"
              rows={3}
              className={`textarea ${fieldErrors.rootCause ? "input-error" : ""}`}
              value={formValues.rootCause}
              onChange={handleChange}
              placeholder="What triggered the incident and why did existing safeguards miss it?"
            />
            {fieldErrors.rootCause && (
              <span className="field-error-text">{fieldErrors.rootCause}</span>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : isEditing ? "Save Changes" : "Create Incident"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
