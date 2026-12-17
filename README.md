# IncidentLedger

**A full-stack MERN application for tracking production incidents, enforcing postmortem root-cause documentation, calculating Mean Time to Resolve (MTTR), and managing follow-up remediation action items.**

---

## 1. Project Overview & Problem Statement

Small engineering and DevOps teams frequently coordinate production outages in ad-hoc chat threads and leave postmortem action items scattered across documents or spreadsheets. Over time, root causes go undocumented, preventive fixes are forgotten, and teams lose visibility into service reliability and Mean Time to Resolve (MTTR).

**IncidentLedger** provides a clean, structured operational ledger where teams can:
- Maintain a registry of monitored services and team ownership.
- Log and track incidents from investigation through resolution.
- Enforce postmortem root-cause documentation before an incident can be closed.
- Track embedded follow-up remediation action items directly alongside each incident.

---

## 2. Features & Functionality

1. **Service Registry (CRUD + Referential Integrity)**
   - Register microservices/components with unique lowercase names, owner teams, criticality tiers (`critical`, `high`, `standard`), and descriptions.
   - Prevents duplicate service names (`409 Conflict`).
   - Blocks deletion of a service if incidents still reference it (`409 Conflict`), while displaying live active and total incident counts per service.

2. **Incident Lifecycle Management (CRUD + Domain Rules)**
   - Create, view, edit, and delete incidents across `investigating` → `identified` → `monitoring` → `resolved`.
   - **Strict Resolution Rule:** Rejects resolving an incident unless a `rootCause` (minimum 5 characters) is documented.
   - **Automatic MTTR Calculation:** Automatically sets `resolvedAt` and computes `durationMinutes` from `startedAt` via Mongoose lifecycle hooks; clears both if an incident is reopened.

3. **Postmortem Remediation Action Items (Embedded Subdocuments)**
   - Add, toggle (`completed`), and remove follow-up engineering tasks inside an incident's detail view, each with an owner and optional due date.

4. **Search, Multi-Filter & Sorting**
   - Filter incidents by `status`, `severity` (`SEV1`–`SEV4`), `environment` (`production`, `staging`, `development`), or `service`.
   - Debounced text search across incident titles and summaries, plus sorting (`newest`, `oldest`, `severity`).

5. **Live Operational Analytics Summary**
   - Real-time MongoDB `$facet` aggregation (`GET /api/incidents/summary`) displaying active incidents, active critical (`SEV1`/`SEV2`) count, average MTTR, open action items, and resolved total.

6. **Validation, Error Handling & Resilience**
   - Matching client-side and server-side validation rules.
   - Centralized Express error-handling middleware normalizing invalid ObjectIds (`400`), validation failures (`400`), duplicate keys (`409`), and unexpected server errors (`500` without leaking internal stack traces).
   - Live API & database health pill in the navigation bar plus explicit loading, empty, and error/retry states on every view.

---

## 3. Technologies Used

### Backend
- **Node.js** & **Express.js (`^4.21.2`)** — REST API routing and middleware pipeline
- **MongoDB** & **Mongoose (`^8.9.5`)** — Schema modeling, `ObjectId` refs, embedded subdocuments, validation, hooks, and `$facet` aggregation
- **express-validator (`^7.2.1`)** — Declarative request body and query validation
- **cors (`^2.8.5`)** — Cross-origin configuration for the React frontend
- **dotenv (`^16.4.7`)** — Environment variable management
- **nodemon (`^3.1.9`)** — Development auto-reload

### Frontend
- **React (`^18.3.1`)** & **React DOM (`^18.3.1`)** — Component UI
- **React Router DOM (`^6.28.0`)** — Client-side routing (`/`, `/incidents/:id`, `/services`)
- **Axios (`^1.7.9`)** — Shared HTTP client and API error normalization
- **Vite (`^6.0.5`)** — Frontend dev server and production build tool

---

## 4. Application Architecture

### Overview
- **Data Modeling:** `Incident` references `Service` via `ObjectId` because services exist independently and are shared across many incidents. Postmortem `actionItems` are embedded as subdocuments inside `Incident` because each task belongs exclusively to one incident and is always loaded with its detail view.
- **Request Flow:** React components call typed helpers in `src/services/api.js` → Express routes validate input with `express-validator` and `validateObjectId` → controllers execute Mongoose queries/`save()` (ensuring lifecycle hooks run) → `errorHandler.js` formats errors consistently.

### Folder Structure
```text
incident-ledger/
├── backend/
│   ├── config/
│   │   └── db.js                    # MongoDB connection setup
│   ├── controllers/
│   │   ├── incidentController.js    # Incident CRUD, $facet summary, action items
│   │   └── serviceController.js     # Service CRUD & incident count aggregation
│   ├── middleware/
│   │   ├── errorHandler.js          # 404 & centralized error normalizer
│   │   └── validateRequest.js       # asyncHandler, ObjectId & express-validator checks
│   ├── models/
│   │   ├── Incident.js              # Incident schema, embedded actionItemSchema, MTTR hooks
│   │   └── Service.js               # Service schema with unique name index
│   ├── routes/
│   │   ├── incidentRoutes.js        # /api/incidents routes (/summary ordered before /:id)
│   │   └── serviceRoutes.js         # /api/services routes
│   ├── .env.example
│   ├── package.json
│   ├── seed.js                      # Repeatable sample data seeder
│   └── server.js                    # Express app entry point
├── frontend/
│   ├── src/
│   │   ├── components/              # Navbar, SummaryCards, IncidentFormModal, ServiceFormModal, ActionItemList, StatusBadge
│   │   ├── pages/                   # IncidentsPage, IncidentDetailPage, ServicesPage
│   │   ├── services/
│   │   │   └── api.js               # Axios instance, error normalizer & API calls
│   │   ├── utils/
│   │   │   ├── formatters.js        # Date, MTTR duration & datetime-local helpers
│   │   │   └── validators.js        # Client-side validation matching backend rules
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── incidentLedger_ss/               # Application screenshots embedded in README
└── README.md
```

---

## 5. Setup & Installation Instructions

### Prerequisites
- **Node.js** v18+ and **npm**
- **MongoDB** (local MongoDB instance or MongoDB Atlas connection string)

### 1. Clone the repository
```bash
git clone https://github.com/ruthvikparimi2006/incident-ledger.git
cd incident-ledger
```

### 2. Configure and install the Backend
```bash
cd backend
npm install
cp .env.example .env
```
Edit `backend/.env` and set your MongoDB connection string:
```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
CLIENT_ORIGIN=http://localhost:5173
```
*(Optional)* Seed sample services and incidents:
```bash
npm run seed
```

### 3. Configure and install the Frontend
```bash
cd ../frontend
npm install
cp .env.example .env
```
Verify `frontend/.env`:
```env
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 6. Instructions to Run the Application

Open two terminals from the project root:

**Terminal 1 — Start Backend API (`http://localhost:5000`)**
```bash
cd backend
npm run dev
```
Verify health endpoint: `http://localhost:5000/api/health` → `{"status":"ok","database":"connected",...}`

**Terminal 2 — Start Frontend UI (`http://localhost:5173`)**
```bash
cd frontend
npm run dev
```
Open `http://localhost:5173` in your browser.

---

## 7. Screenshots

### Incident Ledger Dashboard & Summary Metrics
Live operational metrics (`Active Incidents`, `Critical Active`, `Average MTTR`, `Open Action Items`, `Resolved`), multi-filter toolbar, and `API & DB Online` health indicator:

![Incident Ledger Dashboard and Summary Metrics](incidentLedger_ss/dashboard1.png)

### Incident Feed & Multi-Severity Tracking
Real-time list of production and staging incidents with severity, lifecycle status, environment, service tags, MTTR, and postmortem action item progress:

![Incident Ledger Feed](incidentLedger_ss/dashboard2.png)

### Incident Detail, Root Cause & Postmortem Action Items
Single-incident view featuring lifecycle stage transitions, impact summary, root cause analysis, computed Time to Resolve (`1h 25m`), and embedded postmortem remediation tasks:

![Incident Detail and Postmortem Action Items](incidentLedger_ss/incident_detail.png)

### Service Registry
Registered microservices with team ownership, criticality tiers (`critical`, `high`, `standard`), and live active/total incident counts:

![Service Registry](incidentLedger_ss/service.png)

---

## 8. AI Development Experience (Code0)

I used the **Code0 VS Code Extension** as an engineering review and edge-case verification partner throughout development rather than blindly accepting generated code. At key milestones—after designing the Mongoose schemas, implementing the Express controllers/error middleware, and building the React validation and modal components—I asked Code0 to audit specific files for subtle bugs, lifecycle edge cases, and security leaks. I then independently verified every suggestion against our domain rules, rejected changes that conflicted with our strict business invariants, and tested the fixes live against MongoDB Atlas.

---

## 9. Documented Code0 Development Tasks

### Task 1: Mongoose Schema Lifecycle & Index Review (`Incident.js` & `Service.js`)
- **How Code0 helped:** Flagged potential lifecycle edge cases around `resolvedAt` timestamp ordering (`resolvedAt < startedAt` or future dates), hook execution order (`pre("validate")` vs `pre("save")`), and missing compound indexes for filtered dashboard queries.
- **What I independently verified:** Reviewed each suggestion against our domain requirements. Rejected Code0's suggestion to auto-fill a placeholder `rootCause` string when resolving an incident, because our business rule intentionally blocks resolution until a real root cause is documented. Verified that `this.invalidate()` inside `pre("validate")` produces a structured Mongoose `ValidationError` (`400`) and that updating via `findById()` + `save()` ensures hooks always run.
- **Final outcome:** Added `pre("validate")` timestamp bounds checking (`startedAt <= resolvedAt <= now`), preserved strict `rootCause` rejection, and added `{ status: 1, environment: 1 }` and `{ service: 1, status: 1, resolvedAt: -1 }` compound indexes.

### Task 2: Express Controller & Error-Handling Security Audit (`incidentController.js` & `errorHandler.js`)
- **How Code0 helped:** Audited `getIncidentSummary`'s `$facet` aggregation pipeline for empty-collection / `null` MTTR safety, flagged that unexpected `500` errors echoed raw `err.message` and `CastError` echoed full raw `err.value`, and identified partial-update edge cases (`service: null` and passing `resolvedAt` when `status !== "resolved"`).
- **What I independently verified:** Confirmed MongoDB `$avg` ignores `null` values safely on unresolved incidents, checked that `express-validator` + controller `ObjectId.isValid` guards handle `null` service IDs as `400` rather than `404`, and verified that keeping full `err` logging on the server while returning `"Internal server error."` to clients prevents internal detail leaks.
- **Final outcome:** Updated `errorHandler.js` to return a generic message on `500` errors and truncate `CastError` values to 50 characters, and tightened `incidentController.js` to reject non-empty `resolvedAt` on non-resolved incidents (`400`).

### Task 3: Frontend Form Validation & Timezone Edge-Case Review (`IncidentFormModal.jsx`, `validators.js`, `api.js`)
- **How Code0 helped:** Verified parity between client-side and backend validation rules and highlighted timezone/clock-skew pitfalls when converting `<input type="datetime-local">` values with `new Date(value).toISOString()`.
- **What I independently verified:** Tested `datetime-local` precision (minute-level input without seconds) and small client/server clock skew. Chose a 60-second clock-skew tolerance on both client and backend instead of overly strict `Date.now()` checks, and intentionally preserved typed `rootCause` notes when a user switches status away from `"resolved"` (clearing only validation errors) so engineers do not lose drafted postmortem notes.
- **Final outcome:** Added matching 60-second clock-skew tolerance to `validators.js` and `Incident.js`, and updated `IncidentFormModal.jsx` to clear resolution-only errors cleanly when status changes without wiping user text.

---

## 10. Known Limitations

- **No Authentication or Role-Based Access Control (RBAC):** Intentionally omitted to fit the 72-hour scope and keep focus on clean REST APIs, data modeling, validation, and operational UX. Any user with app access can create, edit, or delete services and incidents.
- **No Automated Test Suite Runner (Jest/Vitest):** Verified via live end-to-end API integration checks, `node --check`, and `vite build` rather than a persisted unit test suite.
- **No Real-Time WebSockets or Pager/Slack Integrations:** Dashboard refreshes on user actions or page reload; automated webhook alerts and live SSE/WebSocket push updates are out of scope.
- **No Pagination on Incident List:** Loads all matching incidents in one query, which works well for small-to-medium teams but would need cursor/page pagination at high volume.
