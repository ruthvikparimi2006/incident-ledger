import { useState } from "react";
import { extractApiError } from "../services/api";
import { formatDateOnly } from "../utils/formatters";
import { validateActionItemForm } from "../utils/validators";

/**
 * Manages embedded postmortem remediation action items for a single incident.
 * Every add, toggle, and delete persists directly to MongoDB via /api/incidents/:id/actions.
 */
export default function ActionItemList({
  actionItems = [],
  onAdd,
  onToggle,
  onDelete,
}) {
  const [task, setTask] = useState("");
  const [owner, setOwner] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [errorBanner, setErrorBanner] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [busyActionId, setBusyActionId] = useState(null);

  async function handleAddSubmit(event) {
    event.preventDefault();
    setErrorBanner("");

    const { fieldErrors: errors, isValid } = validateActionItemForm({
      task,
      owner,
      dueDate,
    });
    if (!isValid) {
      setFieldErrors(errors);
      return;
    }

    try {
      setSubmitting(true);
      await onAdd({
        task: task.trim(),
        owner: owner.trim(),
        dueDate: dueDate || null,
      });
      setTask("");
      setOwner("");
      setDueDate("");
      setFieldErrors({});
    } catch (error) {
      setErrorBanner(extractApiError(error, "Failed to add action item."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggle(item) {
    setErrorBanner("");
    try {
      setBusyActionId(item._id);
      await onToggle(item._id, !item.completed);
    } catch (error) {
      setErrorBanner(extractApiError(error, "Failed to update action item."));
    } finally {
      setBusyActionId(null);
    }
  }

  async function handleDelete(actionId) {
    setErrorBanner("");
    try {
      setBusyActionId(actionId);
      await onDelete(actionId);
    } catch (error) {
      setErrorBanner(extractApiError(error, "Failed to delete action item."));
    } finally {
      setBusyActionId(null);
    }
  }

  const completedCount = actionItems.filter((item) => item.completed).length;

  return (
    <section className="panel" aria-label="Postmortem remediation action items">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "12px" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: "1.1rem" }}>Postmortem Action Items</h2>
          <p style={{ margin: "2px 0 0", fontSize: "0.84rem", color: "var(--text-muted)" }}>
            {completedCount} of {actionItems.length} completed
          </p>
        </div>
      </div>

      {errorBanner && (
        <div className="alert alert-error" role="alert">
          <span>{errorBanner}</span>
        </div>
      )}

      <form onSubmit={handleAddSubmit} noValidate>
        <div className="field-group">
          <label htmlFor="action-task" className="field-label">
            Remediation Task *
          </label>
          <input
            id="action-task"
            className={`input ${fieldErrors.task ? "input-error" : ""}`}
            value={task}
            onChange={(e) => {
              setTask(e.target.value);
              if (fieldErrors.task) setFieldErrors((prev) => ({ ...prev, task: "" }));
            }}
            placeholder="e.g., Add connection pool saturation alert at 80% threshold"
          />
          {fieldErrors.task && <span className="field-error-text">{fieldErrors.task}</span>}
        </div>

        <div className="form-row-2">
          <div className="field-group">
            <label htmlFor="action-owner" className="field-label">
              Owner *
            </label>
            <input
              id="action-owner"
              className={`input ${fieldErrors.owner ? "input-error" : ""}`}
              value={owner}
              onChange={(e) => {
                setOwner(e.target.value);
                if (fieldErrors.owner) setFieldErrors((prev) => ({ ...prev, owner: "" }));
              }}
              placeholder="e.g., Ananya"
            />
            {fieldErrors.owner && <span className="field-error-text">{fieldErrors.owner}</span>}
          </div>

          <div className="field-group">
            <label htmlFor="action-due" className="field-label">
              Due Date (optional)
            </label>
            <input
              id="action-due"
              type="date"
              className={`input ${fieldErrors.dueDate ? "input-error" : ""}`}
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                if (fieldErrors.dueDate) setFieldErrors((prev) => ({ ...prev, dueDate: "" }));
              }}
            />
            {fieldErrors.dueDate && (
              <span className="field-error-text">{fieldErrors.dueDate}</span>
            )}
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-sm" disabled={submitting}>
          {submitting ? "Adding..." : "+ Add Action Item"}
        </button>
      </form>

      {actionItems.length === 0 ? (
        <div className="state-box" style={{ marginTop: "14px", padding: "20px" }}>
          No postmortem action items recorded yet. Add one above to track follow-up fixes.
        </div>
      ) : (
        <div className="action-list">
          {actionItems.map((item) => {
            const isBusy = busyActionId === item._id;
            return (
              <div key={item._id} className="action-item">
                <label className="action-item-left" style={{ cursor: isBusy ? "wait" : "pointer" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(item.completed)}
                    disabled={isBusy}
                    onChange={() => handleToggle(item)}
                  />
                  <div>
                    <div className={`action-task ${item.completed ? "completed" : ""}`}>
                      {item.task}
                    </div>
                    <div className="action-meta">
                      Owner: <strong>{item.owner}</strong> · Due: {formatDateOnly(item.dueDate)}
                    </div>
                  </div>
                </label>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={isBusy}
                  onClick={() => handleDelete(item._id)}
                  aria-label={`Delete action item ${item.task}`}
                >
                  {isBusy ? "..." : "Remove"}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
