import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { fetchHealth } from "../services/api";

/**
 * Top navigation bar with route links and a live backend health indicator.
 * Surfacing API connectivity upfront makes server-offline states immediately visible.
 */
export default function Navbar() {
  const [healthState, setHealthState] = useState("checking");

  useEffect(() => {
    let cancelled = false;

    async function checkApiHealth() {
      try {
        const result = await fetchHealth();
        if (!cancelled) {
          setHealthState(result.status === "ok" ? "ok" : "error");
        }
      } catch {
        if (!cancelled) {
          setHealthState("error");
        }
      }
    }

    checkApiHealth();
    return () => {
      cancelled = true;
    };
  }, []);

  const healthLabel =
    healthState === "ok"
      ? "API & DB Online"
      : healthState === "checking"
        ? "Checking API..."
        : "API Offline";

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <div style={{ display: "flex", alignItems: "center", gap: "20px", flexWrap: "wrap" }}>
          <NavLink to="/" className="brand">
            <span className="brand-mark">IL</span>
            <span>IncidentLedger</span>
          </NavLink>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              Incidents
            </NavLink>
            <NavLink
              to="/services"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              Services
            </NavLink>
          </nav>
        </div>

        <div className="health-pill" title="Backend & MongoDB connection status">
          <span className={`health-dot ${healthState}`} />
          <span>{healthLabel}</span>
        </div>
      </div>
    </header>
  );
}
