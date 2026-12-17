import { useCallback, useEffect, useState } from "react";
import ServiceFormModal from "../components/ServiceFormModal";
import StatusBadge from "../components/StatusBadge";
import {
  createService,
  deleteService,
  extractApiError,
  fetchServices,
  updateService,
} from "../services/api";

/**
 * Service Registry page for creating, updating, and safely deleting microservices
 * while displaying live active and total incident counts per service.
 */
export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);

  const loadServices = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchServices();
      setServices(data);
    } catch (err) {
      setError(extractApiError(err, "Failed to load services."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  function openCreateModal() {
    setEditingService(null);
    setIsModalOpen(true);
  }

  function openEditModal(service) {
    setEditingService(service);
    setIsModalOpen(true);
  }

  async function handleSaveService(payload) {
    setActionError("");
    if (editingService) {
      await updateService(editingService._id, payload);
    } else {
      await createService(payload);
    }
    await loadServices();
  }

  async function handleDeleteService(service) {
    setActionError("");
    const confirmed = window.confirm(`Delete service "${service.name}"?`);
    if (!confirmed) return;

    try {
      setBusyId(service._id);
      await deleteService(service._id);
      await loadServices();
    } catch (err) {
      // Displays 409 Conflict clearly when linked incidents prevent deletion.
      setActionError(extractApiError(err, "Failed to delete service."));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Service Registry</h1>
          <p className="page-subtitle">
            Manage monitored services, team ownership, and criticality tiers.
          </p>
        </div>

        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          + Register Service
        </button>
      </div>

      {actionError && (
        <div className="alert alert-error" role="alert">
          <span>{actionError}</span>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setActionError("")}
          >
            Dismiss
          </button>
        </div>
      )}

      {error ? (
        <div className="alert alert-error" role="alert">
          <span>{error}</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={loadServices}>
            Retry
          </button>
        </div>
      ) : loading ? (
        <div className="state-box" aria-busy="true">
          Loading services from MongoDB...
        </div>
      ) : services.length === 0 ? (
        <div className="state-box">
          <p style={{ marginTop: 0, fontWeight: 600 }}>No services registered yet.</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreateModal}>
            Register First Service
          </button>
        </div>
      ) : (
        <div className="services-grid">
          {services.map((service) => (
            <article key={service._id} className="service-card">
              <div>
                <div className="service-card-header">
                  <h2 className="service-name">{service.name}</h2>
                  <StatusBadge type="tier" value={service.tier} />
                </div>

                <p style={{ margin: "6px 0", fontSize: "0.84rem", color: "var(--text-subtle)" }}>
                  Owner: <strong>{service.ownerTeam}</strong>
                </p>

                <p style={{ margin: "8px 0 0", fontSize: "0.88rem", color: "var(--text-muted)" }}>
                  {service.description || "No description provided."}
                </p>
              </div>

              <div>
                <div className="service-stats">
                  <span>
                    Active incidents: <strong>{service.activeIncidents}</strong>
                  </span>
                  <span>
                    Total incidents: <strong>{service.totalIncidents}</strong>
                  </span>
                </div>

                <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openEditModal(service)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={busyId === service._id}
                    onClick={() => handleDeleteService(service)}
                  >
                    {busyId === service._id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ServiceFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleSaveService}
        initialData={editingService}
      />
    </div>
  );
}
