import axios from "axios";

const rawApiUrl = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  "http://localhost:5000/api"
)
  .trim()
  .replace(/\/+$/, "");

// Ensure the base URL ends with /api whether or not the deployer included it in VITE_API_URL.
const API_BASE_URL = rawApiUrl.endsWith("/api") ? rawApiUrl : `${rawApiUrl}/api`;

/**
 * Shared Axios instance configured for the Express backend.
 * Uses a 30s timeout to accommodate free-tier hosting cold starts while still surfacing offline errors.
 */
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    "Content-Type": "application/json",
  },
});

/**
 * Normalizes Axios errors into a concise user-facing message, handling
 * network/offline errors, structured express-validator arrays, and 4xx/5xx messages.
 */
export function extractApiError(error, fallbackMessage = "Something went wrong.") {
  if (!error.response) {
    return "Cannot reach the API server. Verify that the backend service is running and reachable.";
  }

  const data = error.response.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) {
    return data.errors.map((item) => item.message).join(" ");
  }

  return data?.message || fallbackMessage;
}

// Health check
export async function fetchHealth() {
  const response = await apiClient.get("/health");
  return response.data;
}

// Service endpoints
export async function fetchServices() {
  const response = await apiClient.get("/services");
  return response.data.data;
}

export async function createService(payload) {
  const response = await apiClient.post("/services", payload);
  return response.data.data;
}

export async function updateService(id, payload) {
  const response = await apiClient.patch(`/services/${id}`, payload);
  return response.data.data;
}

export async function deleteService(id) {
  const response = await apiClient.delete(`/services/${id}`);
  return response.data;
}

// Incident endpoints
export async function fetchIncidentSummary() {
  const response = await apiClient.get("/incidents/summary");
  return response.data.data;
}

export async function fetchIncidents(filters = {}) {
  // Strip empty filter values so only active query parameters are sent.
  const params = {};
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      params[key] = value;
    }
  }
  const response = await apiClient.get("/incidents", { params });
  return response.data.data;
}

export async function fetchIncidentById(id) {
  const response = await apiClient.get(`/incidents/${id}`);
  return response.data.data;
}

export async function createIncident(payload) {
  const response = await apiClient.post("/incidents", payload);
  return response.data.data;
}

export async function updateIncident(id, payload) {
  const response = await apiClient.patch(`/incidents/${id}`, payload);
  return response.data.data;
}

export async function deleteIncident(id) {
  const response = await apiClient.delete(`/incidents/${id}`);
  return response.data;
}

// Postmortem action item endpoints
export async function addActionItem(incidentId, payload) {
  const response = await apiClient.post(`/incidents/${incidentId}/actions`, payload);
  return response.data.data;
}

export async function updateActionItem(incidentId, actionId, payload) {
  const response = await apiClient.patch(
    `/incidents/${incidentId}/actions/${actionId}`,
    payload
  );
  return response.data.data;
}

export async function deleteActionItem(incidentId, actionId) {
  const response = await apiClient.delete(
    `/incidents/${incidentId}/actions/${actionId}`
  );
  return response.data.data;
}
