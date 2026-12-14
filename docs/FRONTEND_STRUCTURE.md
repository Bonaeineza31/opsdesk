# Frontend structure

`frontend/src` is split by responsibility so no file has to do everything.

| Folder | Role (backend equivalent) | What lives there |
| --- | --- | --- |
| `models/` | Models | TypeScript types: `Ticket`, `ApiUser`, `DashboardSummary`, … |
| `services/` | API layer | One file per resource (`auth`, `ticket`, `user`, `department`, `dashboard`) on top of `http.ts` |
| `hooks/` | Controllers | State and actions: `useSession`, `useWorkspace`, `useDepartments`, `useUsers`, `useNotice` |
| `routes/` | Routes | `pages.ts` registers every page and the permission needed to open it; `paths.ts` gives each page its URL |
| `policies/` | Policy | `permissions.ts`: `can(role, permission)` – the single place that defines what each role may do |
| `pages/` | Views | One component per screen (`OverviewPage`, `TicketsPage`, `UsersPage`, …) |
| `components/` | UI pieces | `layout/` (sidebar, top bar), `tickets/`, `users/`, `common/` (badges, modal, …) |
| `utils/` | Helpers | Formatting, ticket filtering/activity, chart maths |
| `styles/` | Styles | `base.css` for the app, `admin.css` for admin screens |
| `__tests__/` | Tests | All unit/UI tests and `setup.ts` |

`App.tsx` and `main.tsx` are the only files at the root of `src/`. `App.tsx` just wires the hooks,
layout and the active page together.

## Browser history and security

`hooks/usePageRouting.ts` ties pages to URLs (`/tickets`, `/users`, …):

- Back/Forward move between OpsDesk pages.
- While signed in, pressing Back on the first page keeps you in the app instead of sending you
  to the site you came from.
- After signing out, Back only ever shows the login screen; the token is cleared and no protected
  page is rendered without a session.
- If the browser restores a page from its back/forward cache, the app reloads and re-checks the
  session.
- `frontend/vercel.json` rewrites every path to `index.html` (so refreshing `/tickets` works), sends
  `Cache-Control: no-store` for pages, and adds `X-Frame-Options`, `nosniff` and `Referrer-Policy`.

## Roles

| | Employee | Support staff | Admin |
| --- | --- | --- | --- |
| Create tickets | yes | yes | yes |
| Read tickets | own only | **all requests** | all requests |
| Edit / delete tickets | no | no | **yes** |
| Manage users (create, read, update, delete) | no | no | **yes** |
| Add departments | no | no | **yes** |

The UI enforces this with `policies/permissions.ts`. On the API, admin-only endpoints are
`POST/GET/PATCH/DELETE /api/users`, `POST /api/departments` and `DELETE /api/tickets/:id`.
`GET /api/departments` is public so the sign-up form can use it. Departments come only from the database (no list is built into the frontend); admins add and remove them with `POST` and `DELETE /api/departments`.

Note: the API still lets support staff update and assign tickets (`PATCH /api/tickets/:id`),
because the acceptance tests in `tests/acceptance/` require it. The support UI simply does not
offer those actions.
