import { BrowserRouter, Link, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import IncidentDetailPage from "./pages/IncidentDetailPage";
import IncidentsPage from "./pages/IncidentsPage";
import ServicesPage from "./pages/ServicesPage";

/**
 * Root application shell defining routes for the Incidents dashboard,
 * Incident detail/postmortem page, and Service registry.
 */
export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <Navbar />
        <main className="container">
          <Routes>
            <Route path="/" element={<IncidentsPage />} />
            <Route path="/incidents/:id" element={<IncidentDetailPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route
              path="*"
              element={
                <div className="state-box">
                  <p style={{ marginTop: 0, fontWeight: 600 }}>Page not found.</p>
                  <Link to="/" className="btn btn-primary btn-sm">
                    Return to Incident Ledger
                  </Link>
                </div>
              }
            />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
