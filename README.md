# NexOps

**NexOps** is a Service Usage Operations Dashboard — an enterprise-grade operational analytics platform for monitoring service usage, regional performance, reliability, reported costs, latency, and source data integrity across cloud regions and services.

Built with **FastAPI**, **React**, **Vite**, and **Recharts**, with a strict focus on **data completeness, transparent auditing, and exact metric reconciliation**.

---

## Live Deployment

- **Frontend (Vercel):** https://nexops-mu.vercel.app
- **Backend API (Render):** https://nex-ops.onrender.com
- **API Docs (Swagger):** https://nex-ops.onrender.com/docs
- **Health Check:** https://nex-ops.onrender.com/health
- **GitHub Repository:** https://github.com/yodhanjn/NexOps

> On Render's free tier, the first request after inactivity may take ~30–60 seconds while the backend wakes up.

---

## Features

- **Executive Overview (Section A)** — 6 headline KPI cards (Total Requests, Total Errors, Overall Error Rate, Total Reported Cost, Average Daily p95 Latency, Records Analysed) with methodology disclosures and live reconciliation checks.
- **Regional Analytics (Section B)** — Horizontal bar comparisons for Requests, Errors, Error Rate, Reported Cost, and Avg Daily p95 by region, an interactive **Region × Service Performance Matrix** heatmap (supporting 5 selectable metrics and marking unprovisioned pairs as unavailable rather than zero), and a sortable regional performance table.
- **Service Analytics (Section C)** — Traffic share distribution bar, horizontal comparisons across all five operational metrics, and a sortable service comparison table with region tags and quality badges.
- **Time-Series Analytics (Section D)** — Single-axis daily charts for Requests, Errors, Error Rate, Reported Cost, and Avg Daily p95 (with gaps rendered truthfully when latency is missing), plus toggleable multi-series trend charts by region and by service.
- **Data Quality & Reliability (Section E)** — Non-destructive source audit detecting negative costs, missing latency values, exact duplicate copies, conflicting same-day key collisions, inconsistent service casing, missing fields, and service date coverage gaps.
- **Automated Operational Insights (Section F)** — Six dynamically recalculated observations highlighting peak traffic, errors, and cost concentration with concise context and operational rationale.
- **Automatic Filtering** — Sticky filter bar supporting date range, region, and service filters that apply automatically with debouncing, `AbortController` stale-response cancellation, inline validation, active filter chips, and graceful empty states.

---

## Technology Stack

**Backend**
- Python 3
- FastAPI
- Uvicorn
- JSON source dataset (`backend/data/service-usage.json`, preserved unmodified)

**Frontend**
- React 19
- Vite 8
- JavaScript (ES Modules)
- Recharts 3
- Custom CSS design system (light enterprise theme, responsive from 375px to 1440px+)

---

## Project Structure

```text
nexops/
├── backend/
│   ├── data/
│   │   └── service-usage.json   # Original unmodified source dataset (241 records)
│   ├── tests/
│   │   └── test_api.py          # Automated pytest + FastAPI TestClient suite
│   ├── main.py                  # FastAPI analytics & data-quality audit API
│   └── requirements.txt
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── components/          # Modular dashboard sections & shared primitives
│   │   ├── services/api.js      # Centralized API client with AbortSignal support
│   │   ├── utils/formatters.js  # Reusable number/currency/date/sorting helpers
│   │   ├── App.jsx              # State, auto-filtering, and section composition
│   │   ├── App.css              # Light-theme enterprise design system
│   │   └── index.css            # CSS custom properties & base styles
│   ├── eslint.config.js
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── start.sh                     # Single-command launcher for backend + frontend
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Python 3.10+** (tested with Python 3.12)
- **Node.js 18+ and npm** (to run the React/Vite frontend)
- **macOS / Linux shell** for `start.sh` (Windows users can use the two-terminal manual commands below)

---

## Installation

### 1. Backend setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r requirements.txt
cd ..
```

### 2. Frontend setup

```bash
cd frontend
npm install
cd ..
```

---

## Running the Dashboard

### Option A: Single command (macOS / Linux)

```bash
chmod +x start.sh   # first time only
./start.sh
```

This starts both the FastAPI backend (`http://127.0.0.1:8000`) and the Vite frontend, checks for missing dependencies with helpful error messages, and stops both processes cleanly on `Ctrl+C`.

Vite uses port `5173` by default, or automatically selects the next available port (e.g., `5174`, `5175`) if busy. Always open the exact **Local** URL printed by Vite in your terminal. The backend CORS configuration accepts any `http://localhost:<port>` or `http://127.0.0.1:<port>` origin.

### Option B: Run manually in two terminals

Terminal 1 (Backend):
```bash
cd backend
source venv/bin/activate
uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Terminal 2 (Frontend):
```bash
cd frontend
npm run dev
```

- Dashboard UI: Use the exact **Local** URL printed by Vite (typically `http://localhost:5173`, or the next available port)
- Backend API: `http://127.0.0.1:8000`
- Interactive API docs (Swagger): `http://127.0.0.1:8000/docs`

### Optional environment variables

- Backend: `CORS_ORIGINS` (comma-separated additional origins beyond `http://localhost:*` and `http://127.0.0.1:*`).
- Frontend: `VITE_API_URL` (defaults to `http://127.0.0.1:8000`).

---

## API Documentation

All analytical endpoints accept optional query parameters: `start_date` (`YYYY-MM-DD`), `end_date` (`YYYY-MM-DD`), `service`, and `region`. Invalid date ranges (`start_date > end_date`) return **HTTP 400**.

| Endpoint | Method | Description |
| --- | --- | --- |
| `/` | GET | API welcome & version metadata |
| `/health` | GET | Service health check |
| `/api/filters` | GET | Dynamic list of services, regions, date bounds, and record count |
| `/api/services` | GET | Normalized service names |
| `/api/regions` | GET | Normalized region names |
| `/api/usage` | GET | Filtered raw records |
| `/api/summary` | GET | Headline KPI totals & data-quality summary |
| `/api/services/summary` | GET | Per-service rollups with traffic/cost shares |
| `/api/regions/summary` | GET | Per-region rollups with traffic/cost shares |
| `/api/regions/matrix` | GET | Region × Service matrix (`available: false` for missing combos) |
| `/api/usage/trends` | GET | Chronological daily aggregates (requests, errors, rate, cost, avg p95) |
| `/api/regions/trends` | GET | Daily request time series pivoted by region |
| `/api/services/trends` | GET | Daily request time series pivoted by service |
| `/api/data-quality` | GET | Full non-destructive data-quality audit |
| `/api/dashboard` | GET | Combined atomic snapshot powering flicker-free auto-filtering |

---

## Metric Definitions

- **Error Rate (%)** — `total_errors / total_requests × 100` (volume-weighted across aggregated records, never an unweighted average of record-level rates).
- **Reported Cost (USD)** — Sum of reported `cost_usd` values across filtered records. Negative values remain included and are disclosed separately.
- **Average Daily p95 Latency (ms)** — Arithmetic mean of non-null daily `p95_ms` observations. Missing entries are excluded from the denominator and explicitly disclosed. *This is not a pooled/overall 95th percentile.*
- **Duplicate Count** — Number of extra copies beyond the first occurrence of an exact duplicate record.
- **Missing-Value Count** — Count of records with `null`, missing, or blank values in the audited field.

---

## Data-Quality Audit Methodology & Findings

The source dataset (`backend/data/service-usage.json`, **241 records** covering `2026-10-01` through `2026-10-30`, **4 regions**, **8 normalized services**) is **never modified, filtered out, or deduplicated silently**. All aggregations reconcile across regions, services, daily trends, and the matrix.

Verified findings in the source dataset:

1. **Exact duplicate record (1 extra copy)** — `2026-10-12`, `payments-api`, `ap-south-1` appears twice identically (`92,895` requests, `280` errors, `$92.04`, `167 ms`). Both copies remain included in totals.
2. **Negative cost entry (1 record)** — `2026-10-09`, `search`, `ap-southeast-1` reports `cost_usd: -130.28`. Retained in totals and disclosed in cost cards and charts.
3. **Missing latency observations (2 records)** — `2026-10-05` (`media-resize`, `us-east-1`) and `2026-10-15` (`auth-api`, `ap-south-1`) have `p95_ms: null`. Excluded from latency denominators (`n=239` of `241`).
4. **Service casing inconsistency & conflicting same-day record (1 record)** — `2026-10-19`, `ap-south-1` contains both `payments-api` (`95,398` requests, `183 ms`, `$96.98`) and `Payments-API` (`588,035` requests, `46 ms`, `$147.03`), while `web-gateway` is missing its `2026-10-19` record (`29` of `30` days). The `Payments-API` metrics closely align with `web-gateway`'s normal profile, indicating a probable upstream mislabelling. It is grouped under normalized `payments-api` and explicitly flagged in Section E without altering the source record.

---

## Running Automated Tests

Automated backend tests use `pytest` and FastAPI `TestClient` (see `backend/tests/test_api.py`). Calculation and filtering tests use an isolated temporary dataset via `tmp_path` so the original dataset (`backend/data/service-usage.json`) is never modified, and a SHA-256 check confirms immutability.

From the project root:

```bash
backend/venv/bin/pytest -v backend/tests
```

Or with the virtual environment activated:

```bash
cd backend
source venv/bin/activate
pytest -v
```

Test coverage includes:
- `/health` endpoint status check
- `/api/services` normalized service list check
- `/api/summary` metric calculation checks (volume-weighted error rate, mean of non-null daily p95, negative cost retention, duplicate copy count, inconsistent service casing)
- Case-insensitive service filtering
- Date-range filtering and empty-range handling
- Invalid date range returning HTTP `400` across all 10 filtered endpoints
- Full dataset reconciliation (regional and service rollups vs. overall totals) and source-file immutability

Frontend verification commands:

```bash
cd frontend
npm run lint
npm run build
```

### Verification Summary

- **Backend tests**: `17 passed` (`backend/venv/bin/pytest -v backend/tests`), covering `/health`, `/api/services`, exact `/api/summary` math on isolated data, case-insensitive service filtering, date filtering, empty results, HTTP `400` validation across all 10 filtered endpoints, rollup reconciliation, and SHA-256 dataset immutability.
- **Frontend lint**: `eslint` passed with `0 errors, 0 warnings`.
- **Frontend build**: `vite build` succeeded cleanly.
- **Startup script**: `bash -n start.sh` passed and executable permission is set.

---

## Deployment Notes

The application is designed to deploy cleanly with separate frontend and backend services:

- **Backend (FastAPI on Render)**:
  - Root directory: `backend`
  - Install dependencies from `backend/requirements.txt` (`pip install -r requirements.txt`).
  - Start command: `uvicorn main:app --host 0.0.0.0 --port $PORT`.
  - Health check path: `/health`.
  - Environment variables:
    - `PYTHON_VERSION` = `3.12.16`
    - `CORS_ORIGINS` = `https://nexops-mu.vercel.app` (no trailing slash; comma-separated if multiple)
- **Frontend (React + Vite on Vercel)**:
  - Root directory: `frontend`
  - Build command: `npm run build`, publishing `dist`.
  - Environment variable (type: **Config**):
    - `VITE_API_URL` = `https://nex-ops.onrender.com` (no trailing slash)

---

## What I Would Improve Next

Extend the data-quality and anomaly-detection capabilities using configurable validation rules and historical comparisons to identify unusual changes in traffic, error rates, and operating costs — and turn those findings into clear, actionable recommendations for decision-making.

Specifically, I would like to add:
- A configurable rule file (for example, YAML or JSON) defining expected schema bounds, allowed service/region lists, and per-service alert thresholds without changing application code.
- Rolling historical baselines (such as 7-day moving averages) to distinguish normal weekday/weekend shifts from genuinely unusual spikes or drops in requests, error rates, and costs.
- Clearer anomaly drill-down views linking flagged records and unusual dates to affected services, regions, and potential billing or telemetry root causes.
- Data-driven action recommendations that analyze observed trends and anomalies to suggest concrete next steps (for example, capacity scaling, reliability investigations, or cost-optimization actions) to support faster operational and business decisions.
