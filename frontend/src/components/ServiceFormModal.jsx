import { useEffect, useState } from "react";
import { extractApiError } from "../services/api";
import { validateServiceForm } from "../utils/validators";

/**
 * Reusable modal form for registering or updating a microservice/component.
 */
export default function ServiceFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
}) {
  const isEditing = Boolean(initialData);

  const [formValues, setFormValues] = useState({
    name: "",
    ownerTeam: "",
    tier: "standard",
    description: "",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      setFormValues({
        name: initialData.name || "",
        ownerTeam: initialData.ownerTeam || "",
        tier: initialData.tier || "standard",
        description: initialData.description || "",
      });
    } else {
      setFormValues({
        name: "",
        ownerTeam: "",
        tier: "standard",
        description: "",
      });
    }
    setFieldErrors({});
    setServerError("");
  }, [isOpen, initialData]);

  if (!isOpen) return null;

  function handleChange(event) {
    const { name, value } = event.target;
    setFormValues((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setServerError("");

    const { fieldErrors: errors, isValid } = validateServiceForm(formValues);
    if (!isValid) {
      setFieldErrors(errors);
      return;
    }

    const payload = {
      name: formValues.name.trim().toLowerCase(),
      ownerTeam: formValues.ownerTeam.trim(),
      tier: formValues.tier,
      description: formValues.description.trim(),
    };

    try {
      setSubmitting(true);
      await onSubmit(payload);
      onClose();
    } catch (error) {
      setServerError(extractApiError(error, "Failed to save service."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="service-modal-title">
      <div className="modal-card">
        <div className="modal-header">
          <h2 id="service-modal-title" className="modal-title">
            {isEditing ? "Edit Service" : "Register New Service"}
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
            <label htmlFor="svc-name" className="field-label">
              Service Name *
            </label>
            <input
              id="svc-name"
              name="name"
              className={`input ${fieldErrors.name ? "input-error" : ""}`}
              value={formValues.name}
              onChange={handleChange}
              placeholder="e.g., payments-api"
            />
            {fieldErrors.name && <span className="field-error-text">{fieldErrors.name}</span>}
          </div>

          <div className="form-row-2">
            <div className="field-group">
              <label htmlFor="svc-owner" className="field-label">
                Owner Team *
              </label>
              <input
                id="svc-owner"
                name="ownerTeam"
                className={`input ${fieldErrors.ownerTeam ? "input-error" : ""}`}
                value={formValues.ownerTeam}
                onChange={handleChange}
                placeholder="e.g., Platform Core"
              />
              {fieldErrors.ownerTeam && (
                <span className="field-error-text">{fieldErrors.ownerTeam}</span>
              )}
            </div>

            <div className="field-group">
              <label htmlFor="svc-tier" className="field-label">
                Criticality Tier
              </label>
              <select
                id="svc-tier"
                name="tier"
                className="select"
                value={formValues.tier}
                onChange={handleChange}
              >
                <option value="critical">critical</option>
                <option value="high">high</option>
                <option value="standard">standard</option>
              </select>
            </div>
          </div>

          <div className="field-group">
            <label htmlFor="svc-desc" className="field-label">
              Description
            </label>
            <textarea
              id="svc-desc"
              name="description"
              rows={3}
              className={`textarea ${fieldErrors.description ? "input-error" : ""}`}
              value={formValues.description}
              onChange={handleChange}
              placeholder="Brief overview of what this service is responsible for..."
            />
            {fieldErrors.description && (
              <span className="field-error-text">{fieldErrors.description}</span>
            )}
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? "Saving..." : isEditing ? "Save Changes" : "Register Service"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
