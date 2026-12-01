# ARCHITECTURE.md — Warehouse Management System

Two repositories, one database, no other moving parts.

## 1. System overview

```mermaid
flowchart LR
    subgraph Browser
        UI[React + TS SPA<br/>MUI, TanStack Query]
    end
    subgraph API["Django + DRF (gunicorn)"]
        AUTH[accounts app<br/>login, users, roles]
        WH[warehouse app<br/>map, load, unload,<br/>dashboard, shuttle]
        SVC[services.py<br/>business rules]
    end
    DB[(SQLite local<br/>PostgreSQL hosted)]

    UI -- "HTTPS JSON<br/>Authorization: Token …" --> AUTH
    UI -- "poll /api/warehouse/map/ every 3s" --> WH
    WH --> SVC --> DB
    AUTH --> DB
```

| Layer | Choice | Version |
| --- | --- | --- |
| Frontend | React + TypeScript, Vite | React 19, TypeScript 7, Vite 8 |
| UI library | MUI (Material UI) | 9.x |
| Server state | TanStack Query (polling, cache invalidation) | 5.x |
| Routing | React Router | 7.x |
| Charts | Recharts | 3.x |
| E2E tests | Playwright (Chromium) | 1.65 |
| Lint | oxlint (from the Vite template) | 1.x |
| Backend | Django + Django REST Framework | Django 5.2 LTS, DRF 3.18 |
| Auth | DRF `TokenAuthentication` | — |
| DB | SQLite (local), PostgreSQL (hosted) | — |
| Runtimes | Python 3.12, Node 26 (22+ works) | — |

## 2. API repository layout (`wms-api`)

```
wms-api/
├── manage.py
├── requirements.txt
├── evaluation.json
├── .env.example
├── README.md
├── config/
│   ├── settings.py        # env-driven: SQLITE_PATH, DATABASE_URL, CORS, hosts
│   ├── urls.py
│   └── wsgi.py
├── accounts/
│   ├── models.py          # User(AbstractUser) + role field
│   ├── permissions.py     # IsAdmin, IsStockOperator, IsDashboardViewer
│   ├── serializers.py
│   ├── views.py           # login, logout, me, user admin
│   └── tests/
└── warehouse/
    ├── layout.py          # COLUMNS, ROWS, TRANSFER_POINT, STORAGE_CODES
    ├── models.py          # Pallet, Shuttle
    ├── services.py        # load_pallet(), unload_location(), occupancy_history()
    ├── serializers.py
    ├── views.py           # thin: validate → call service → serialize
    ├── management/commands/seed_demo.py
    └── tests/
```

`accounts/tests/helpers.py` holds the shared `RoleTestCase` (one user per role plus a token client for each).

**Rule:** views never hold business logic. `services.py` is the one place where warehouse rules live. That makes them testable without HTTP and easy to point at in an interview.

## 3. API endpoints

All endpoints except `/health/` and login need `Authorization: Token <token>`.

| Method | Path | Roles | Purpose |
| --- | --- | --- | --- |
| GET | `/health/` | public | `{"status":"ok"}` after a DB ping |
| POST | `/api/auth/login/` | public (throttled) | `{token, user}`. Bad credentials or inactive user: 400 `{"detail": "Invalid username or password."}` |
| POST | `/api/auth/logout/` | any | Deletes token |
| GET | `/api/auth/me/` | any | Current user and role |
| GET | `/api/warehouse/map/` | any | 25 cells in row order (A1, B1 … E5): `{code, row, column, kind: "transfer" \| "storage", pallet \| null}` |
| GET | `/api/pallets/{id}/` | any | Pallet detail |
| POST | `/api/pallets/load/` | admin, technician | Load. 201 / 400 / 409 |
| POST | `/api/locations/{code}/unload/` | admin, technician | Unload. 200 / 400 / 409 |
| GET | `/api/dashboard/` | admin, auditor | Counts, 7-day history, in-stock list, recent activity |
| GET | `/api/shuttle/` | any | `{identifier, status, battery_percent, updated_at}` |
| GET / POST | `/api/users/` | admin | List / create (role must be AUDITOR or TECHNICIAN) |
| PATCH | `/api/users/{id}/` | admin | `{role?, is_active?}`: change role, deactivate (also deletes their token) or reactivate. 400 for your own account or an ADMIN account |
| POST | `/api/users/{id}/set-password/` | admin | Reset password and revoke token |

## 4. UI repository layout (`wms-ui`)

```
wms-ui/
├── package.json
├── vite.config.ts           # HOST/PORT, maps API base URL env vars
├── playwright.config.ts     # chromium only, list + json reporters, no webServer
├── README.md  DESIGN.md  ARCHITECTURE.md  SECURITY.md  AI_USAGE.md  AGENTS.md
├── .env.example  .nvmrc
├── src/
│   ├── main.tsx  App.tsx    # providers + routes
│   ├── config.ts            # API_BASE_URL, MAP_POLL_MS
│   ├── theme.ts             # MUI theme + map/chart colours
│   ├── format.ts            # date formatting
│   ├── types.ts             # shared TS types mirroring API JSON
│   ├── api/
│   │   ├── client.ts        # fetch wrapper: token header, JSON, 401 handling, ApiError
│   │   └── queries.ts       # useMap, useDashboard, useLoad, useUnload, ...
│   ├── auth/
│   │   ├── session.ts       # localStorage read/write of {token, user}
│   │   ├── AuthContext.tsx  # token + user, login/logout
│   │   └── RequireRole.tsx  # route guard
│   ├── components/
│   │   ├── AppLayout.tsx    # AppBar + responsive nav drawer
│   │   ├── WarehouseGrid.tsx
│   │   ├── LocationCell.tsx
│   │   ├── Legend.tsx
│   │   ├── PalletDetails.tsx
│   │   ├── LoadDialog.tsx
│   │   └── ConfirmUnloadDialog.tsx
│   └── pages/
│       ├── LoginPage.tsx  MapPage.tsx  DashboardPage.tsx
│       ├── UsersPage.tsx  ShuttlePage.tsx  NotFoundPage.tsx
└── tests/
    ├── global-setup.ts      # checks env vars + API /health/
    ├── helpers/api.ts       # token login, find free cell, load/unload for setup and cleanup
    └── e2e/*.spec.ts
```

### Frontend data flow

- **Server state** (map, dashboard, users, shuttle) lives in TanStack Query only. No Redux, no duplicated copies.
- **Auth state** (token and user) lives in `AuthContext` and is persisted to `localStorage`.
- Polling: map and dashboard every 3 s, shuttle every 10 s. TanStack Query pauses `refetchInterval` while the tab is hidden.
- Load/unload mutations invalidate `['map']` and `['dashboard']` in `onSettled`, i.e. after success **and** after any error (including 409), so the map is always re-synced with the server.
- `client.ts` throws a typed `ApiError {status, detail, fieldErrors}`. Components show `detail`, and forms map `fieldErrors` onto inputs.

### Map rendering

- CSS grid, 5 columns, square cells (`aspect-ratio: 1`). Scales from 320 px phones to desktop.
- Each cell shows its code, a state label (**Free** / **Occupied** / **Transfer**), an icon and its colour. Colour is never the only signal.
- `data-testid="cell-B2"` and `data-state="occupied|free|transfer"` on every cell give stable test selectors.
- Clicking an occupied cell opens pallet details (a side panel on desktop, a bottom sheet on mobile). Technicians and admins get an **Unload** button there. Clicking a free cell says it's free and, for technicians and admins, offers **Load a pallet here**, which pre-selects the destination. A1 isn't clickable.
- Colours: occupied = dark red with white text, free = light green with dark text, A1 = dark slate with a dashed border. The lightness difference keeps them apart for colour-blind users, and the text label does the rest.

## 5. Configuration

### API environment variables

| Variable | Local default | Purpose |
| --- | --- | --- |
| `SQLITE_PATH` | `./db.sqlite3` | SQLite file (used when `DATABASE_URL` is unset) |
| `DATABASE_URL` | unset | PostgreSQL URL for hosted. Takes priority over SQLite. |
| `DJANGO_SECRET_KEY` | dev-only fallback | **Required** when `DJANGO_ENV=production` |
| `DJANGO_ENV` | `development` | `production` turns on HTTPS-only settings |
| `DJANGO_DEBUG` | `0` | |
| `DJANGO_ALLOWED_HOSTS` | `127.0.0.1,localhost` | |
| `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` | Comma-separated. Localhost on any port is also allowed outside production. |
| `LOGIN_THROTTLE_RATE` | `10/min` | Login attempts per IP. `evaluation.json` sets `200/min` for the local evaluation server because the e2e suite logs in about 30 times. Hosted keeps the default. |
| `EVAL_*_USERNAME` / `EVAL_*_PASSWORD` | — | Demo accounts read by `seed_demo` |

### UI environment variables

| Variable | Purpose |
| --- | --- |
| `HOST`, `PORT` | Dev server bind (read in `vite.config.ts`) |
| `VITE_API_BASE_URL` → `API_BASE_URL` → `REACT_APP_API_BASE_URL` | First one set wins. Baked in at build/start time. |
| `UI_BASE_URL` / `BASE_URL` | Playwright target |
| `PLAYWRIGHT_JSON_OUTPUT_FILE` | JSON report path (defaults to `test-results/results.json`) |
| `API_BASE_URL` (tests) | API the tests use for setup and cleanup (fallback `VITE_API_BASE_URL`, then `http://127.0.0.1:8000`) |
| `EVAL_*` | Credentials used by tests |

## 6. Deployment

```mermaid
flowchart LR
    U[User browser] -->|HTTPS| S[Render Static Site<br/>wms-ui]
    U -->|HTTPS API calls| W[Render Free Web Service<br/>gunicorn wms-api]
    W -->|TLS| N[(Neon Postgres<br/>free plan)]
```

| Piece | Provider | Notes |
| --- | --- | --- |
| UI | Render Static Site | Build `npm ci && npm run build`, publish `dist/`, rewrite `/*` → `/index.html` |
| API | Render Free Web Service (native Python, no Docker) | Build: `pip install -r requirements.txt && python manage.py migrate --noinput && python manage.py seed_demo`. Start: `gunicorn config.wsgi` |
| DB | Neon Postgres free plan | Free plan doesn't expire. Render's own free Postgres expires after 30 days, which is too close to the 14-day post-deadline window. |

### Local vs hosted differences

| | Local evaluation | Hosted |
| --- | --- | --- |
| Database | SQLite at `SQLITE_PATH` | Neon PostgreSQL via `DATABASE_URL` |
| HTTPS | No | Yes. `SECURE_SSL_REDIRECT`, HSTS, secure proxy header on. |
| Cold start | None | Render free service sleeps after 15 min idle. First request takes about a minute. |
| Demo passwords | Supplied by evaluator via `EVAL_*` | Set as Render env vars, never committed |
| Behaviour | Identical. Partial unique indexes and conditional updates behave the same on both. | |
