# OpsDesk — Internal IT Support Ticketing System

Build a full-stack internal IT support ticketing system for **AC Mobility** using **Node.js** (backend + frontend, deployed to **Render** and **Vercel**).

> **Data Policy:** Use **dummy data only**. Never commit real company, employee, Tap&Go, or customer data.

## What You Choose
You choose your own **database** (e.g., SQLite, PostgreSQL, MySQL, MongoDB), packages, frontend framework, and project structure (`package.json` at root or separate `backend/` + `frontend/` folders).

## Repository Rules
- **No direct pushes to `main`.** Work in feature branches and open Pull Requests.
- **Peer review required.** Every PR requires teammate review and approval before merging.
- **Automated tests must pass.** Your PR is automatically checked and marked by GitHub Actions.
- **Write your own tests.** `npm test` must run real tests written by your team.
- **Do not edit protected files** (`.github/`, `tests/acceptance/`, `README.md`).

---

## Backend `package.json` Scripts (root or `backend/`)
- `"start"` — start HTTP server listening on `process.env.PORT || 8080`
- `"test"` — run your team's tests (must not be a placeholder)
- `"build"` *(optional)* — build step if needed
- `"lint"` *(optional)* — linter if configured

---

## API & Challenge Contract

### `01` — Project Setup & Health
- Backend `package.json` (in `.`, `backend/`, `server/`, or `api/`) defines `"start"` and a real `"test"` script.
- `GET /health` → `200` `{ "status": "ok" }`
- `GET /` → `200` (non-empty response)

### `02` — User Authentication
Seeded dummy accounts on startup (idempotent; never expose `password` or `password_hash`):
- `admin@acmobility.test` / `AdminPass123!` (`admin`)
- `support@acmobility.test` / `SupportPass123!` (`support_staff`)
- `employee@acmobility.test` / `EmployeePass123!` (`employee`)

Endpoints:
- `POST /api/auth/register` (`name`, `email`, `password`, `department`) → `201` `{ "user": { ... } }` (always role `employee`; duplicate email → `400`/`409`; invalid or password `< 6` chars → `400`/`422`)
- `POST /api/auth/login` (`email`, `password`) → `200` `{ "token": "...", "user": { ... } }` (`401` on invalid credentials)
- `GET /api/auth/me` (`Authorization: Bearer <token>`) → `200` `{ "user": { ... } }` (`401` if unauthenticated)

### `03` — Ticket Creation
- Allowed `department`: `IT`, `Operations`, `Fleet`, `Finance`, `HR`, `Customer Support`
- Allowed `priority`: `low`, `medium`, `high`, `critical`
- `POST /api/tickets` (`title`, `description`, `department`, `priority`) → `201` `{ "ticket": { "id", "title", "description", "department", "priority", "status": "open", "created_by", "assigned_to": null, ... } }` (`401` unauthenticated, `400`/`422` invalid input)

### `04` — Ticket Management
- Allowed `status`: `open`, `in_progress`, `resolved`, `closed`
- `GET /api/tickets` (supports `?status=`, `?priority=`, `?department=`) → `200` `{ "tickets": [...] }`
- `GET /api/tickets/:id` → `200` `{ "ticket": {...} }` or `404`
- `PATCH /api/tickets/:id` → `200` `{ "ticket": {...} }`
- `PATCH /api/tickets/:id/assign` (`{ "assigned_to": <user_id> }`) → `200` `{ "ticket": {...} }` (assignee must be `support_staff` or `admin`)
- `DELETE /api/tickets/:id` → `200`/`204`

### `05` — Role-Based Access Control
- Self-registration never grants `admin` or `support_staff`.
- `employee`: sees only own tickets (`GET /api/tickets` & `GET /api/tickets/:id` → `403` on others'); cannot change ticket `status`, assign, delete, list users, or change roles (`403`).
- `support_staff`: sees all tickets, can update `status`, assign tickets, and `GET /api/users`; cannot delete tickets or change user roles (`403`).
- `admin`: full access, including `DELETE /api/tickets/:id` and `PATCH /api/users/:id/role` (`{ "role": "..." }`).
- `GET /api/users` → `200` `{ "users": [...] }` (`support_staff` / `admin` only; `403` for `employee`).

### `06` — Dashboard
- `GET /api/dashboard/summary` (`support_staff` / `admin` only; `403` for `employee`, `401` unauthenticated) → `200`:
  `{ "total_tickets", "unresolved_tickets", "resolved_tickets", "by_status": { "open", "in_progress", "resolved", "closed" }, "by_priority": { "low", "medium", "high", "critical" }, "by_department": { ... } }`

### `07` — Deployment (Render & Vercel)
- Enable **CORS** on the backend so the Vercel frontend can call the Render backend API.
- `.env.example` documenting required environment variables (without real secrets).
- `docs/DEPLOYMENT.md` explaining how to deploy and connect the frontend (Vercel) and backend (Render), including live URLs.
- Substantive `npm test` suite.

---

## Running Acceptance Tests Locally (Python)

To install the Python packages required by the automated acceptance test suite (`tests/acceptance/requirements.txt`) and test locally before pushing:

```bash
# 1. Create and activate a virtual environment
python -m venv .venv
# Linux / macOS:
source .venv/bin/activate
# Windows PowerShell:
.venv\Scripts\Activate.ps1

# 2. Install acceptance test packages
pip install -r tests/acceptance/requirements.txt

# 3. Start your Node.js server in another terminal (npm start), then run:
pytest tests/acceptance -v
```

