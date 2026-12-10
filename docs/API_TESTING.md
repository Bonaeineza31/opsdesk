# OpsDesk Backend API & Thunder Client Testing Guide

Base URL (local development): `http://localhost:8080`

> **Note:** On startup (`npm start` or `npm run db:setup`), the backend verifies whether the `users` and `tickets` tables exist in PostgreSQL, automatically runs `backend/src/db/schema.sql` if either is missing, and inserts sample dummy users and sample dummy tickets when empty.

---

## Thunder Client Quick Setup

1. Start the backend server:
   ```powershell
   cd backend
   npm start
   ```
2. In VS Code, open **Thunder Client** and optionally create an **Environment** (e.g. `OpsDesk Local`):
   - `baseUrl` = `http://localhost:8080`
   - `token` = *(leave empty; paste the JWT returned from `POST /api/auth/login`)*
3. For protected endpoints:
   - Open the **Auth** tab → select **Bearer** → paste your JWT (or `{{token}}`), **or**
   - Add a Header: `Authorization: Bearer <your_token>`.
4. For `POST` and `PATCH` requests with JSON bodies:
   - Open the **Body** tab → select **JSON** (Thunder Client automatically sets `Content-Type: application/json`).

---

## Seeded Test Accounts (Dummy Data)

| Role | Email | Password | Permissions |
| :--- | :--- | :--- | :--- |
| `admin` | `admin@acmobility.test` | `AdminPass123!` | Full access (all tickets, users, role updates, delete tickets, dashboard) |
| `support_staff` | `support@acmobility.test` | `SupportPass123!` | View all tickets, update status/fields, assign tickets, list users, dashboard |
| `employee` | `employee@acmobility.test` | `EmployeePass123!` | Create tickets, view only own tickets |

---

## Allowed Enum Values

- **`department`**: `IT`, `Operations`, `Fleet`, `Finance`, `HR`, `Customer Support`
- **`priority`**: `low`, `medium`, `high`, `critical`
- **`status`**: `open`, `in_progress`, `resolved`, `closed`
- **`role`**: `employee`, `support_staff`, `admin`

---

## 1. Health & Root Endpoints

### `GET /` — API Info
- **Auth:** None
- **URL:** `http://localhost:8080/`
- **Expected Response (`200 OK`):**
  ```json
  {
    "name": "OpsDesk API",
    "status": "ok",
    "version": "1.0.0"
  }
  ```

### `GET /health` — Health Check
- **Auth:** None
- **URL:** `http://localhost:8080/health`
- **Expected Response (`200 OK`):**
  ```json
  {
    "status": "ok"
  }
  ```

---

## 2. Authentication Endpoints

### `POST /api/auth/register` — Register a New Employee
- **Auth:** None
- **URL:** `http://localhost:8080/api/auth/register`
- **Notes:** Self-registration always assigns role `employee` (even if `role` is sent in the body). Password must be at least 6 characters.
- **Body (JSON):**
  ```json
  {
    "name": "Alice Test",
    "email": "alice@acmobility.test",
    "password": "Password123!",
    "department": "Operations"
  }
  ```
- **Expected Response (`201 Created`):**
  ```json
  {
    "user": {
      "id": 4,
      "name": "Alice Test",
      "email": "alice@acmobility.test",
      "role": "employee",
      "department": "Operations",
      "created_at": "2026-12-10T08:00:00.000Z"
    }
  }
  ```
- **Error Responses:** `400` (missing/invalid fields or password `< 6` chars), `409` (duplicate email).

### `POST /api/auth/login` — Login & Get JWT Token
- **Auth:** None
- **URL:** `http://localhost:8080/api/auth/login`
- **Body (JSON):**
  ```json
  {
    "email": "admin@acmobility.test",
    "password": "AdminPass123!"
  }
  ```
- **Expected Response (`200 OK`):**
  ```json
  {
    "token": "<jwt-token>",
    "user": {
      "id": 1,
      "name": "OpsDesk Admin",
      "email": "admin@acmobility.test",
      "role": "admin",
      "department": "IT",
      "created_at": "2026-12-10T08:00:00.000Z"
    }
  }
  ```
- **Error Responses:** `401` (invalid email or password).

### `GET /api/auth/me` — Get Current Authenticated User
- **Auth:** Bearer Token (any role)
- **URL:** `http://localhost:8080/api/auth/me`
- **Expected Response (`200 OK`):**
  ```json
  {
    "user": {
      "id": 1,
      "name": "OpsDesk Admin",
      "email": "admin@acmobility.test",
      "role": "admin",
      "department": "IT",
      "created_at": "2026-12-10T08:00:00.000Z"
    }
  }
  ```
- **Error Responses:** `401` (missing or invalid token).

---

## 3. Ticket Endpoints

### `POST /api/tickets` — Create a Ticket
- **Auth:** Bearer Token (any authenticated user)
- **URL:** `http://localhost:8080/api/tickets`
- **Body (JSON):**
  ```json
  {
    "title": "Printer offline in Finance room",
    "description": "Network printer does not respond to print jobs since this morning.",
    "department": "Finance",
    "priority": "medium"
  }
  ```
- **Expected Response (`201 Created`):**
  ```json
  {
    "ticket": {
      "id": 6,
      "title": "Printer offline in Finance room",
      "description": "Network printer does not respond to print jobs since this morning.",
      "department": "Finance",
      "priority": "medium",
      "status": "open",
      "created_by": 3,
      "assigned_to": null,
      "created_at": "2026-12-10T08:05:00.000Z",
      "updated_at": "2026-12-10T08:05:00.000Z"
    }
  }
  ```
- **Error Responses:** `401` (unauthenticated), `400` (invalid/missing fields).

### `GET /api/tickets` — List & Filter Tickets
- **Auth:** Bearer Token
- **URL:** `http://localhost:8080/api/tickets`
- **Optional Query Parameters:**
  - `?status=open`
  - `?priority=high`
  - `?department=Fleet`
  - Combined example: `http://localhost:8080/api/tickets?department=Fleet&priority=high`
- **RBAC:**
  - `employee`: returns only tickets where `created_by` matches their user ID.
  - `support_staff` / `admin`: returns all tickets matching filters.
- **Expected Response (`200 OK`):**
  ```json
  {
    "tickets": [ ... ]
  }
  ```

### `GET /api/tickets/:id` — Get Ticket by ID
- **Auth:** Bearer Token
- **URL:** `http://localhost:8080/api/tickets/1`
- **Expected Response (`200 OK`):**
  ```json
  {
    "ticket": { ... }
  }
  ```
- **Error Responses:** `401` (unauthenticated), `403` (`employee` accessing another user's ticket), `404` (ticket not found).

### `PATCH /api/tickets/:id` — Update Ticket Status or Details
- **Auth:** Bearer Token (`support_staff` or `admin` only)
- **URL:** `http://localhost:8080/api/tickets/1`
- **Body (JSON — include one or more fields):**
  ```json
  {
    "status": "in_progress",
    "priority": "critical"
  }
  ```
- **Expected Response (`200 OK`):**
  ```json
  {
    "ticket": { ... }
  }
  ```
- **Error Responses:** `401` (unauthenticated), `403` (`employee`), `400` (invalid field value or empty payload), `404` (ticket not found).

### `PATCH /api/tickets/:id/assign` — Assign Ticket to Staff/Admin
- **Auth:** Bearer Token (`support_staff` or `admin` only)
- **URL:** `http://localhost:8080/api/tickets/4/assign`
- **Body (JSON):**
  ```json
  {
    "assigned_to": 2
  }
  ```
- **Notes:** `assigned_to` must be the ID of a user whose role is `support_staff` or `admin` (assigning to an `employee` returns `400`).
- **Expected Response (`200 OK`):**
  ```json
  {
    "ticket": { ... }
  }
  ```
- **Error Responses:** `401` (unauthenticated), `403` (`employee`), `400` (invalid `assigned_to` or non-staff user), `404` (ticket not found).

### `DELETE /api/tickets/:id` — Delete a Ticket
- **Auth:** Bearer Token (`admin` only)
- **URL:** `http://localhost:8080/api/tickets/1`
- **Expected Response (`200 OK`):**
  ```json
  {
    "message": "Ticket deleted"
  }
  ```
- **Error Responses:** `401` (unauthenticated), `403` (`employee` or `support_staff`), `404` (ticket not found).

---

## 4. User Management Endpoints

### `GET /api/users` — List All Users
- **Auth:** Bearer Token (`support_staff` or `admin` only)
- **URL:** `http://localhost:8080/api/users`
- **Expected Response (`200 OK`):**
  ```json
  {
    "users": [
      {
        "id": 1,
        "name": "OpsDesk Admin",
        "email": "admin@acmobility.test",
        "role": "admin",
        "department": "IT",
        "created_at": "..."
      }
    ]
  }
  ```
- **Error Responses:** `401` (unauthenticated), `403` (`employee`).

### `PATCH /api/users/:id/role` — Change a User's Role
- **Auth:** Bearer Token (`admin` only)
- **URL:** `http://localhost:8080/api/users/3/role`
- **Body (JSON):**
  ```json
  {
    "role": "support_staff"
  }
  ```
- **Expected Response (`200 OK`):**
  ```json
  {
    "user": { ... }
  }
  ```
- **Error Responses:** `401` (unauthenticated), `403` (`employee` or `support_staff`), `400` (invalid role), `404` (user not found).

---

## 5. Dashboard Endpoint

### `GET /api/dashboard/summary` — Ticket Summary Metrics
- **Auth:** Bearer Token (`support_staff` or `admin` only)
- **URL:** `http://localhost:8080/api/dashboard/summary`
- **Expected Response (`200 OK`):**
  ```json
  {
    "total_tickets": 5,
    "unresolved_tickets": 3,
    "resolved_tickets": 2,
    "by_status": {
      "open": 2,
      "in_progress": 1,
      "resolved": 1,
      "closed": 1
    },
    "by_priority": {
      "low": 1,
      "medium": 1,
      "high": 2,
      "critical": 1
    },
    "by_department": {
      "IT": 0,
      "Operations": 1,
      "Fleet": 1,
      "Finance": 1,
      "HR": 1,
      "Customer Support": 1
    }
  }
  ```
- **Error Responses:** `401` (unauthenticated), `403` (`employee`).

---

## Suggested Thunder Client Test Flow

1. **Health check:** `GET /health` → verify `200 { "status": "ok" }`.
2. **Login as Employee:** `POST /api/auth/login` with `employee@acmobility.test` / `EmployeePass123!` → copy `token`.
3. **Create & verify employee isolation:**
   - `POST /api/tickets` with employee token → `201`.
   - `GET /api/tickets` with employee token → only sees employee's own tickets.
   - `GET /api/dashboard/summary` or `GET /api/users` with employee token → `403`.
4. **Login as Support Staff:** `POST /api/auth/login` with `support@acmobility.test` / `SupportPass123!` → copy `token`.
   - `GET /api/tickets` → sees all tickets (including seeded samples).
   - `PATCH /api/tickets/:id/assign` with `{"assigned_to": 2}` → `200`.
   - `PATCH /api/tickets/:id` with `{"status": "in_progress"}` → `200`.
   - `GET /api/dashboard/summary` → `200`.
   - `DELETE /api/tickets/:id` → `403` (admin only).
5. **Login as Admin:** `POST /api/auth/login` with `admin@acmobility.test` / `AdminPass123!` → copy `token`.
   - `PATCH /api/users/:id/role` → `200`.
   - `DELETE /api/tickets/:id` → `200`.
