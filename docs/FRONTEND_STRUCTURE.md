# Frontend structure

`frontend/src` is split by responsibility so no file has to do everything.

| Folder | Role (backend equivalent) | What lives there |
| --- | --- | --- |
| `models/` | Models | TypeScript types: `Ticket`, `ApiUser`, `DashboardSummary`, … |
| `services/` | API layer | One file per resource (`auth`, `ticket`, `user`, `department`, `dashboard`) on top of `http.ts` |
| `hooks/` | Controllers | State and actions: `useSession`, `useWorkspace`, `useDepartments`, `useUsers`, `useNotice` |
| `routes/` | Routes | `pages.ts` registers every page, its nav section and the permission needed to open it |
| `permissions.ts` | Policy | `can(role, permission)` – the single place that defines what each role may do |
| `pages/` | Views | One component per screen (`OverviewPage`, `TicketsPage`, `UsersPage`, …) |
| `components/` | UI pieces | `layout/` (sidebar, top bar), `tickets/`, `users/`, `common/` (badges, modal, …) |
| `utils/` | Helpers | Formatting, ticket filtering/activity, chart maths |
| `styles.css`, `styles/` | Styles | Base styles, plus `admin.css` for admin screens |

`App.tsx` only wires the hooks, layout and the active page together. `api.ts` and `data.ts`
re-export from `services/`, `models/` and `utils/` so older imports keep working.

## Roles

| | Employee | Support staff | Admin |
| --- | --- | --- | --- |
| Create tickets | yes | yes | yes |
| Read tickets | own only | **all requests** | all requests |
| Edit / delete tickets | no | no | **yes** |
| Manage users (create, read, update, delete) | no | no | **yes** |
| Add departments | no | no | **yes** |

The UI enforces this with `permissions.ts`. On the API, admin-only endpoints are
`POST/GET/PATCH/DELETE /api/users`, `POST /api/departments` and `DELETE /api/tickets/:id`.
`GET /api/departments` is public so the sign-up form can use it.

Note: the API still lets support staff update and assign tickets (`PATCH /api/tickets/:id`),
because the acceptance tests in `tests/acceptance/` require it. The support UI simply does not
offer those actions.
