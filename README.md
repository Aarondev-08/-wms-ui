# Warehouse Management System (wms-ui)

A small web app for running a 5×5 automated warehouse. Columns A–E, rows 1–5. **A1 is the transfer point** where pallets enter and leave; the other **24 locations** each hold one pallet. A shuttle moves pallets between A1 and storage, and every operation completes instantly.

| Role | Can do |
| --- | --- |
| **Admin** | Everything, plus user management: create users, reset passwords, assign AUDITOR/TECHNICIAN, deactivate/reactivate |
| **Technician** | Load and unload pallets |
| **Auditor** | Read-only, plus the dashboard (current stats, 7-day occupancy chart, in-stock pallets, recent activity) |

Every role can log in and see the live warehouse map, pallet details and the shuttle status. **Every restriction is enforced by the API.** The UI only hides what a role can't use.

## Links

| | |
| --- | --- |
| UI repository | https://github.com/Aarondev-08/-wms-ui |
| API repository | https://github.com/Aarondev-08/-wms-api ([API setup README](https://github.com/Aarondev-08/-wms-api#readme)) |
| Hosted UI | https://<ui-name>.onrender.com (login: https://<ui-name>.onrender.com/login) |
| Hosted API | https://<api-name>.onrender.com (health: `/health/`) |

Docs: [DESIGN.md](DESIGN.md) (spec, assumptions, workflows, history chart) · [ARCHITECTURE.md](ARCHITECTURE.md) (stack, endpoints, layout, deployment) · [SECURITY.md](SECURITY.md) · [AI_USAGE.md](AI_USAGE.md) · [AGENTS.md](AGENTS.md)

## Stack

React 19 + TypeScript 7 + Vite 8 · MUI 9 · TanStack Query 5 (3-second polling) · React Router 7 · Recharts 3 · Playwright 1.65 (Chromium). API: Django 5.2 + DRF 3.18, token auth, SQLite locally and PostgreSQL hosted.

## Supported runtimes

- **Node.js 26** (npm 12). Node 22 LTS also works (`engines: >=22`, `.nvmrc` = 26)
- **Python 3.12** for the API

## Run it locally

You need the API running first. See the [API README](https://github.com/Aarondev-08/-wms-api#readme). In short:

```bash
# Terminal 1: API (in wms-api)
py -3.12 -m venv .venv && .venv\Scripts\activate      # macOS/Linux: python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate --noinput
python manage.py seed_demo                             # reads EVAL_* (from env or .env)
python manage.py runserver 127.0.0.1:8000 --noreload
```

```bash
# Terminal 2: UI (in wms-ui)
cp .env.example .env        # Windows: copy .env.example .env, then use the same EVAL_* values as the API
npm install
npm start                   # http://127.0.0.1:5173 (honours HOST and PORT)
```

```bash
# Terminal 3: end-to-end tests (API and UI already running)
npx playwright install chromium   # first time only
npm test
```

Other scripts: `npm run build` (type-check + production build into `dist/`), `npm run typecheck`, `npm run lint` (oxlint).

## Environment variables

| Variable | Used by | Purpose |
| --- | --- | --- |
| `HOST`, `PORT` | dev server | Bind address/port (default `127.0.0.1:5173`) |
| `VITE_API_BASE_URL` → `API_BASE_URL` → `REACT_APP_API_BASE_URL` | app | API base URL; the first one set wins (default `http://127.0.0.1:8000`). Baked in at start/build time. |
| `UI_BASE_URL` / `BASE_URL` | tests | UI the tests open (default `http://127.0.0.1:5173`) |
| `API_BASE_URL` | tests | API used for test setup/cleanup (fallback `VITE_API_BASE_URL`) |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | tests | Full JSON report path (default `test-results/results.json`) |
| `EVAL_ADMIN_USERNAME/PASSWORD`, `EVAL_AUDITOR_*`, `EVAL_TECHNICIAN_*` | tests | Demo credentials; must match what the API was seeded with |

`.env` is optional and git-ignored. Real environment variables always win over it.

## Demo accounts

Hosted usernames: `demo_admin`, `demo_auditor`, `demo_technician`. Passwords are **not** in this repository; they're supplied separately. Locally, accounts come from your own `EVAL_*` values via `python manage.py seed_demo`.

## Tests

### End-to-end (Playwright, this repo)

Command: **`npm test`** (non-interactive, Chromium only, one worker, `list` + full `json` reporters, no `webServer`: the API and UI must already be running).

| Spec | What it proves |
| --- | --- |
| `auth.spec.ts` | Each role logs in and sees only its nav items; wrong password shows the error; logged-out visits redirect to `/login` |
| `rbac.spec.ts` | Auditor has no load/unload controls **and** the API returns 403 for their load/unload; technician is redirected away from `/users` and `/dashboard` and gets 403 from those endpoints; no token → 401 |
| `stock.spec.ts` | Technician loads a pallet through the dialog → cell turns occupied with the pallet number → details are correct → unloads → cell is free again; a location taken by another session gives the 409 message with inputs kept; quantity 0 is rejected |
| `sync.spec.ts` | A second browser (auditor) sees another session's load and unload within 5 s, without reloading |
| `admin.spec.ts` | Admin creates a technician who can log in, deactivates them, and they can no longer log in; creating an ADMIN via the API is refused |
| `dashboard.spec.ts` | Dashboard numbers equal `GET /api/dashboard/`, history has 7 days and today equals the live count; shuttle page matches the API |

Data: tests never depend on the seeded layout. They find free cells through the API, use unique pallet numbers (`E2E-<timestamp>`), and unload whatever they loaded in `afterEach`. They never reset the database. Credentials come only from `EVAL_*` and are never logged; traces and videos are off.

**Recorded results** (29 Nov 2026, Windows 11, Node 26.13, Chromium from Playwright 1.65, local API on SQLite):

```
npm test  →  16 passed (47.9s)      second consecutive run: 16 passed (48.6s)
```

No failing, flaky or skipped tests in those runs.

### Backend (in wms-api)

`python manage.py test`: 44 tests, all passing on 29 Nov 2026. See the API README.

## Known limitations

- **Hosted cold start:** the Render free API sleeps after 15 minutes idle, and the first request takes about a minute. The login page says so after 5 s.
- Tokens don't expire on a timer (they end at logout, password reset or deactivation). They're stored in `localStorage`; see SECURITY.md for the XSS trade-off.
- The login throttle uses in-memory cache (resets on restart, per instance).
- No moving a pallet between locations, no in-place pallet edits (unload and re-load), no audit log of admin user changes.
- The shuttle's status and battery are read-only values from the database; they don't change with operations.
- The production JS bundle is about 1 MB (309 KB gzipped) because there's no code splitting yet.
- Dependency audit: `npm audit` reported 0 vulnerabilities at install time (29 Nov 2026).
