import { formatDuration } from "../utils/formatters";

/**
 * Displays live operational metrics computed by GET /api/incidents/summary.
 */
export default function SummaryCards({ summary, loading, error }) {
  if (error) {
    return (
      <div className="alert alert-warning" role="status">
        <span>Unable to load summary metrics: {error}</span>
      </div>
    );
  }

  if (loading || !summary) {
    return (
      <div className="summary-grid" aria-busy="true">
        {["Active Incidents", "Critical Active", "Avg MTTR", "Open Actions", "Resolved"].map(
          (label) => (
            <div key={label} className="summary-card">
              <div className="summary-label">{label}</div>
              <div className="summary-value">...</div>
            </div>
          )
        )}
      </div>
    );
  }

  return (
    <section className="summary-grid" aria-label="Incident summary metrics">
      <div className="summary-card">
        <div className="summary-label">Active Incidents</div>
        <div className="summary-value">{summary.activeIncidents}</div>
        <div className="summary-hint">Out of {summary.totalIncidents} total</div>
      </div>

      <div className="summary-card">
        <div className="summary-label">Critical Active</div>
        <div className={`summary-value ${summary.criticalActiveIncidents > 0 ? "critical" : ""}`}>
          {summary.criticalActiveIncidents}
        </div>
        <div className="summary-hint">Unresolved SEV1 / SEV2</div>
      </div>

      <div className="summary-card">
        <div className="summary-label">Average MTTR</div>
        <div className="summary-value">{formatDuration(summary.avgDurationMinutes)}</div>
        <div className="summary-hint">Across resolved incidents</div>
      </div>

      <div className="summary-card">
        <div className="summary-label">Open Action Items</div>
        <div className="summary-value">{summary.openActionItems}</div>
        <div className="summary-hint">Pending postmortem tasks</div>
      </div>

      <div className="summary-card">
        <div className="summary-label">Resolved</div>
        <div className="summary-value">{summary.resolvedIncidents}</div>
        <div className="summary-hint">With documented root cause</div>
      </div>
    </section>
  );
}
