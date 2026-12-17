import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import IncidentFormModal from "../components/IncidentFormModal";
import StatusBadge from "../components/StatusBadge";
import SummaryCards from "../components/SummaryCards";
import {
  createIncident,
  extractApiError,
  fetchIncidents,
  fetchIncidentSummary,
  fetchServices,
} from "../services/api";
import { formatDateTime, formatDuration } from "../utils/formatters";

const INITIAL_FILTERS = {
  search: "",
  status: "",
  severity: "",
  environment: "",
  service: "",
  sort: "newest",
};

/**
 * Primary dashboard showing live operational summary cards, multi-criteria
 * incident filters, and the real-time incident feed backed by MongoDB.
 */
export default function IncidentsPage() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [incidents, setIncidents] = useState([]);
  const [services, setServices] = useState([]);
  const [summary, setSummary] = useState(null);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingSummary, setLoadingSummary] = useState(true);
  const [listError, setListError] = useState("");
  const [summaryError, setSummaryError] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);

  // Debounce free-text search to avoid firing an API call on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filters.search);
    }, 250);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const loadMetadata = useCallback(async () => {
    setLoadingSummary(true);
    setSummaryError("");
    try {
      const [servicesData, summaryData] = await Promise.all([
        fetchServices(),
        fetchIncidentSummary(),
      ]);
      setServices(servicesData);
      setSummary(summaryData);
    } catch (error) {
      setSummaryError(extractApiError(error, "Failed to load summary metrics."));
    } finally {
      setLoadingSummary(false);
    }
  }, []);

  const loadIncidents = useCallback(async () => {
    setLoadingList(true);
    setListError("");
    try {
      const data = await fetchIncidents({
        ...filters,
        search: debouncedSearch,
      });
      setIncidents(data);
    } catch (error) {
      setListError(extractApiError(error, "Failed to load incidents."));
    } finally {
      setLoadingList(false);
    }
  }, [filters.status, filters.severity, filters.environment, filters.service, filters.sort, debouncedSearch]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  function handleFilterChange(event) {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  }

  function handleResetFilters() {
    setFilters(INITIAL_FILTERS);
    setDebouncedSearch("");
  }

  async function handleCreateIncident(payload) {
    await createIncident(payload);
    await Promise.all([loadIncidents(), loadMetadata()]);
  }

  const hasActiveFilters = Boolean(
    filters.search ||
      filters.status ||
      filters.severity ||
      filters.environment ||
      filters.service
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Incident Ledger</h1>
          <p className="page-subtitle">
            Track active outages, enforce postmortem root causes, and monitor MTTR.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-primary"
          disabled={services.length === 0}
          onClick={() => setIsModalOpen(true)}
        >
          + Log Incident
        </button>
      </div>

      {services.length === 0 && !loadingSummary && !summaryError && (
        <div className="alert alert-warning">
          <span>
            No services are registered yet. Register a service before logging an incident.
          </span>
          <Link to="/services" className="btn btn-secondary btn-sm">
            Go to Services
          </Link>
        </div>
      )}

      <SummaryCards summary={summary} loading={loadingSummary} error={summaryError} />

      <div className="panel" style={{ marginBottom: "16px" }}>
        <div className="filters-bar" style={{ marginBottom: 0 }}>
          <input
            type="search"
            name="search"
            className="input"
            value={filters.search}
            onChange={handleFilterChange}
            placeholder="Search title or summary..."
            aria-label="Search incidents"
          />

          <select
            name="status"
            className="select"
            value={filters.status}
            onChange={handleFilterChange}
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            <option value="investigating">investigating</option>
            <option value="identified">identified</option>
            <option value="monitoring">monitoring</option>
            <option value="resolved">resolved</option>
          </select>

          <select
            name="severity"
            className="select"
            value={filters.severity}
            onChange={handleFilterChange}
            aria-label="Filter by severity"
          >
            <option value="">All Severities</option>
            <option value="SEV1">SEV1</option>
            <option value="SEV2">SEV2</option>
            <option value="SEV3">SEV3</option>
            <option value="SEV4">SEV4</option>
          </select>

          <select
            name="environment"
            className="select"
            value={filters.environment}
            onChange={handleFilterChange}
            aria-label="Filter by environment"
          >
            <option value="">All Envs</option>
            <option value="production">production</option>
            <option value="staging">staging</option>
            <option value="development">development</option>
          </select>

          <select
            name="service"
            className="select"
            value={filters.service}
            onChange={handleFilterChange}
            aria-label="Filter by service"
          >
            <option value="">All Services</option>
            {services.map((svc) => (
              <option key={svc._id} value={svc._id}>
                {svc.name}
              </option>
            ))}
          </select>

          <select
            name="sort"
            className="select"
            value={filters.sort}
            onChange={handleFilterChange}
            aria-label="Sort incidents"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="severity">Highest Severity</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleResetFilters}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {listError ? (
        <div className="alert alert-error" role="alert">
          <span>{listError}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadIncidents}>
            Retry
          </button>
        </div>
      ) : loadingList ? (
        <div className="state-box" aria-busy="true">
          Loading incidents from MongoDB...
        </div>
      ) : incidents.length === 0 ? (
        <div className="state-box">
          <p style={{ marginTop: 0, fontWeight: 600 }}>
            {hasActiveFilters
              ? "No incidents match your current filters."
              : "No incidents have been logged yet."}
          </p>
          {hasActiveFilters ? (
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetFilters}>
              Clear Filters
            </button>
          ) : (
            services.length > 0 && (
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setIsModalOpen(true)}
              >
                Log First Incident
              </button>
            )
          )}
        </div>
      ) : (
        <div className="incident-list">
          {incidents.map((incident) => {
            const totalActions = incident.actionItems?.length || 0;
            const completedActions =
              incident.actionItems?.filter((item) => item.completed).length || 0;

            return (
              <article key={incident._id} className="incident-row">
                <div className="incident-row-main">
                  <Link to={`/incidents/${incident._id}`} className="incident-title-link">
                    {incident.title}
                  </Link>

                  <div className="incident-badges">
                    <StatusBadge type="severity" value={incident.severity} />
                    <StatusBadge type="status" value={incident.status} />
                    <StatusBadge value={incident.environment} />
                    {incident.service && (
                      <StatusBadge value={incident.service.name} />
                    )}
                  </div>

                  <p className="incident-summary-preview">{incident.summary}</p>
                </div>

                <div className="incident-row-meta">
                  <span>Started: {formatDateTime(incident.startedAt)}</span>
                  <span>
                    {incident.status === "resolved"
                      ? `MTTR: ${formatDuration(incident.durationMinutes)}`
                      : "Ongoing"}
                  </span>
                  <span>
                    Actions: {completedActions}/{totalActions}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <IncidentFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreateIncident}
        services={services}
      />
    </div>
  );
}
