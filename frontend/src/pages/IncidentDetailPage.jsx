import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ActionItemList from "../components/ActionItemList";
import IncidentFormModal from "../components/IncidentFormModal";
import StatusBadge from "../components/StatusBadge";
import {
  addActionItem,
  deleteActionItem,
  deleteIncident,
  extractApiError,
  fetchIncidentById,
  fetchServices,
  updateActionItem,
  updateIncident,
} from "../services/api";
import { formatDateTime, formatDuration } from "../utils/formatters";

const STATUS_WORKFLOW = ["investigating", "identified", "monitoring", "resolved"];

/**
 * Detail view for a single incident: displays timeline & service metadata,
 * supports status transitions and full editing, and manages embedded postmortem action items.
 */
export default function IncidentDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [incident, setIncident] = useState(null);
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const loadIncident = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [incidentData, servicesData] = await Promise.all([
        fetchIncidentById(id),
        fetchServices(),
      ]);
      setIncident(incidentData);
      setServices(servicesData);
    } catch (err) {
      setError(extractApiError(err, "Failed to load incident details."));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  async function handleStatusTransition(nextStatus) {
    if (!incident || nextStatus === incident.status) return;
    setActionError("");

    // Enforce the domain rule smoothly in UI: prompt for rootCause in edit modal if missing.
    if (nextStatus === "resolved" && (!incident.rootCause || incident.rootCause.trim().length < 5)) {
      setActionError(
        "Document a root cause (at least 5 characters) in the Edit Incident dialog before resolving."
      );
      setIsEditOpen(true);
      return;
    }

    try {
      setUpdatingStatus(true);
      const updated = await updateIncident(id, { status: nextStatus });
      setIncident(updated);
    } catch (err) {
      setActionError(extractApiError(err, "Failed to update incident status."));
    } finally {
      setUpdatingStatus(false);
    }
  }

  async function handleEditSubmit(payload) {
    const updated = await updateIncident(id, payload);
    setIncident(updated);
    setActionError("");
  }

  async function handleDeleteIncident() {
    const confirmed = window.confirm(
      `Permanently delete "${incident.title}" and all its postmortem action items?`
    );
    if (!confirmed) return;

    try {
      setDeleting(true);
      await deleteIncident(id);
      navigate("/");
    } catch (err) {
      setActionError(extractApiError(err, "Failed to delete incident."));
      setDeleting(false);
    }
  }

  async function handleAddAction(payload) {
    const updated = await addActionItem(id, payload);
    setIncident(updated);
  }

  async function handleToggleAction(actionId, completed) {
    const updated = await updateActionItem(id, actionId, { completed });
    setIncident(updated);
  }

  async function handleDeleteAction(actionId) {
    const updated = await deleteActionItem(id, actionId);
    setIncident(updated);
  }

  if (loading) {
    return (
      <div className="state-box" aria-busy="true">
        Loading incident details...
      </div>
    );
  }

  if (error || !incident) {
    return (
      <div className="panel">
        <div className="alert alert-error" role="alert">
          <span>{error || "Incident not found."}</span>
        </div>
        <div style={{ display: "flex", gap: "10px" }}>
          <Link to="/" className="btn btn-secondary btn-sm">
            Back to Incidents
          </Link>
          <button type="button" className="btn btn-primary btn-sm" onClick={loadIncident}>
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ marginBottom: "14px" }}>
        <Link to="/" style={{ fontSize: "0.88rem", color: "var(--primary)", fontWeight: 600 }}>
          ← Back to Incidents
        </Link>
      </div>

      <div className="page-header">
        <div>
          <div className="incident-badges" style={{ marginBottom: "8px" }}>
            <StatusBadge type="severity" value={incident.severity} />
            <StatusBadge type="status" value={incident.status} />
            <StatusBadge value={incident.environment} />
            {incident.service && <StatusBadge value={incident.service.name} />}
          </div>
          <h1 className="page-title">{incident.title}</h1>
        </div>

        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-secondary" onClick={() => setIsEditOpen(true)}>
            Edit Incident
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={deleting}
            onClick={handleDeleteIncident}
          >
            {deleting ? "Deleting..." : "Delete"}
          </button>
        </div>
      </div>

      {actionError && (
        <div className="alert alert-warning" role="alert">
          <span>{actionError}</span>
        </div>
      )}

      <div className="panel" style={{ marginBottom: "16px" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
          <span style={{ fontSize: "0.86rem", fontWeight: 600, color: "var(--text-muted)" }}>
            Lifecycle Stage:
          </span>
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {STATUS_WORKFLOW.map((stage) => {
              const isCurrent = incident.status === stage;
              return (
                <button
                  key={stage}
                  type="button"
                  disabled={updatingStatus || isCurrent}
                  className={`btn btn-sm ${isCurrent ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => handleStatusTransition(stage)}
                >
                  {stage}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="detail-grid">
        <div>
          <section className="panel">
            <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Impact Summary</h2>
            <p style={{ marginBottom: 0, whiteSpace: "pre-wrap", color: "var(--text-muted)" }}>
              {incident.summary}
            </p>
          </section>

          <section className="panel">
            <h2 style={{ marginTop: 0, fontSize: "1.1rem" }}>Root Cause Analysis</h2>
            {incident.rootCause ? (
              <p style={{ marginBottom: 0, whiteSpace: "pre-wrap", color: "var(--text-muted)" }}>
                {incident.rootCause}
              </p>
            ) : (
              <p style={{ marginBottom: 0, color: "var(--text-subtle)", fontStyle: "italic" }}>
                Not documented yet. A root cause is required before this incident can be marked resolved.
              </p>
            )}
          </section>

          <ActionItemList
            actionItems={incident.actionItems || []}
            onAdd={handleAddAction}
            onToggle={handleToggleAction}
            onDelete={handleDeleteAction}
          />
        </div>

        <aside className="panel">
          <h2 style={{ marginTop: 0, fontSize: "1.05rem" }}>Incident Metadata</h2>
          <dl className="meta-list">
            <div className="meta-item">
              <dt className="meta-label">Service</dt>
              <dd style={{ margin: 0, fontWeight: 600 }}>{incident.service?.name || "—"}</dd>
            </div>
            <div className="meta-item">
              <dt className="meta-label">Owner Team</dt>
              <dd style={{ margin: 0 }}>{incident.service?.ownerTeam || "—"}</dd>
            </div>
            <div className="meta-item">
              <dt className="meta-label">Service Tier</dt>
              <dd style={{ margin: 0 }}>
                <StatusBadge type="tier" value={incident.service?.tier} />
              </dd>
            </div>
            <div className="meta-item">
              <dt className="meta-label">Environment</dt>
              <dd style={{ margin: 0 }}>{incident.environment}</dd>
            </div>
            <div className="meta-item">
              <dt className="meta-label">Started At</dt>
              <dd style={{ margin: 0 }}>{formatDateTime(incident.startedAt)}</dd>
            </div>
            <div className="meta-item">
              <dt className="meta-label">Resolved At</dt>
              <dd style={{ margin: 0 }}>{formatDateTime(incident.resolvedAt)}</dd>
            </div>
            <div className="meta-item">
              <dt className="meta-label">Time to Resolve</dt>
              <dd style={{ margin: 0, fontWeight: 700 }}>
                {formatDuration(incident.durationMinutes)}
              </dd>
            </div>
          </dl>
        </aside>
      </div>

      <IncidentFormModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        onSubmit={handleEditSubmit}
        services={services}
        initialData={incident}
      />
    </div>
  );
}
