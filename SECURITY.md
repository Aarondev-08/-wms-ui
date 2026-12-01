# SECURITY.md — Warehouse Management System

Scope: a demo app with synthetic data on free hosting. The goal is sensible defaults I can explain line by line, not enterprise hardening.

## 1. What we're protecting against

| Threat | Main control |
| --- | --- |
| A logged-in user doing something their role shouldn't | Server-side DRF permission classes on every view |
| Someone guessing passwords | Login throttling, 12-char minimum, generic error messages |
| Leaked demo passwords | Env vars only. Never in the repo, docs, logs or test artefacts. |
| Corrupting stock with bad or racing input | Serializer validation + DB constraints + atomic conditional updates |
| Injection / XSS | Django ORM (parameterised SQL), React escaping, no raw HTML |
| Another website calling the API from a user's browser | CORS allow-list. Token isn't a cookie, so CSRF doesn't apply. |

## 2. Authentication

- **DRF `TokenAuthentication`.** Login returns a random 40-char token. The client sends `Authorization: Token <token>`.
- Passwords are hashed by Django (PBKDF2-SHA256 by default). Plaintext is never stored or logged.
- Password validators: minimum length **12**, plus Django's common-password and numeric-only checks.
- **Login throttle:** `ScopedRateThrottle`, 10 attempts per minute per IP on `/api/auth/login/` (429 when exceeded). The rate comes from `LOGIN_THROTTLE_RATE`. `evaluation.json` raises it to 200/min for the throwaway local evaluation server only, because the e2e suite logs in many times. The hosted API doesn't set it, so it keeps 10/min.
- **No user enumeration:** a wrong username and a wrong password give the same message ("Invalid username or password"). Inactive users get that message too.
- **Token revocation:**
  - Logout deletes the token.
  - Admin password reset deletes that user's token, so existing sessions end.
  - Deactivation deletes the user's token, and DRF also rejects tokens of inactive users.
- **Known gap:** tokens don't expire on a timer. Acceptable for a demo. Next step would be an expiry column checked in a custom auth class.

### Why tokens in `localStorage`

UI and API live on different domains. Cookie sessions would need `SameSite=None; Secure` cookies plus CSRF tokens across origins, which is more code and more ways to get it wrong. The trade-off: any XSS could read the token. Mitigations: React escapes output by default, there's no `dangerouslySetInnerHTML`, no user-supplied HTML or markdown is rendered, and dependencies are kept minimal.

## 3. Authorisation

One permission class per rule, in `accounts/permissions.py`:

| Class | Allows |
| --- | --- |
| `IsAuthenticated` (DRF default) | Any active, logged-in user |
| `IsAdmin` | `role == ADMIN` |
| `IsStockOperator` | `role in {ADMIN, TECHNICIAN}` |
| `IsDashboardViewer` | `role in {ADMIN, AUDITOR}` |

- `DEFAULT_PERMISSION_CLASSES = [IsAuthenticated]`, so a new view is closed by default. Only `/health/` and login opt out explicitly.
- Every endpoint has a test proving the denied roles get **403** (see `accounts/tests`, `warehouse/tests`).
- The UI hides buttons and routes by role, purely for usability. The API is the gate.

### Admin safeguards

- Admins can create or assign only `AUDITOR` and `TECHNICIAN`. Requests for `ADMIN` get 400.
- An admin can't deactivate or change the role of their own account (prevents lock-out), and ADMIN accounts can't be changed through the API at all.
- Users are deactivated, never deleted, so history stays attributable.

## 4. Input and data integrity

- All writes go through DRF serializers with explicit field rules (see DESIGN.md §6). Unknown fields are ignored and never written.
- Location codes are checked against a fixed allow-list (`warehouse/layout.py`).
- **The database enforces the invariants that matter:** one in-stock pallet per location, unique in-stock pallet number and barcode, positive quantity. A bug in Python can't create an impossible warehouse.
- Unload uses a conditional `UPDATE … WHERE status='IN_STOCK'`, so double-unloads are impossible even under concurrency.
- The ORM is used everywhere. There's no raw SQL.

## 5. Transport and HTTP settings

Production (`DJANGO_ENV=production`):

```python
DEBUG = False
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = True
SECURE_HSTS_SECONDS = 3600          # short on purpose for a demo domain
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
```

- `DJANGO_SECRET_KEY` is required in production. Settings raises at startup if it's missing, instead of silently using a default.
- CORS: `django-cors-headers` with an explicit `CORS_ALLOWED_ORIGINS` (the hosted UI URL). Outside production, `http://localhost:*` and `http://127.0.0.1:*` are also allowed so the evaluator's random ports work.
- `ALLOWED_HOSTS` comes from env, never `*`.
- `DEBUG=False` means errors return generic JSON, not stack traces.
- Django's admin site is **not** mounted, and there's no session or CSRF middleware because nothing uses cookies. User management goes through the role-checked API only.
- The API renders JSON only (DRF's browsable HTML API is turned off).

## 6. Secrets and credentials

| Secret | Where it lives | Never in |
| --- | --- | --- |
| Hosted demo passwords | Render env vars + the submission form | Repo, README, `evaluation.json`, test output |
| `DJANGO_SECRET_KEY` | Render env var | Repo |
| Neon `DATABASE_URL` | Render env var | Repo |
| Local test passwords | Your shell or an uncommitted `.env` | Repo |

- `.env` is in `.gitignore` in both repos. `.env.example` has placeholders only (`change-me-admin-12+` etc.).
- **Playwright artefacts:** tests read credentials from `process.env` and never `console.log` them. `trace: 'off'` and `video: 'off'` in the evaluation config, because traces record typed input values. Screenshots on failure are fine since password fields are masked. `test-results/` and `playwright-report/` are git-ignored except for the summary I commit deliberately.
- Before submitting: `git log -p | grep -i -E "password|secret|DATABASE_URL"` on both repos to check nothing slipped in history.

## 7. Dependencies

- Few dependencies, pinned in `requirements.txt` and `package-lock.json`.
- Checked with `pip-audit` and `npm audit --omit=dev` before submission. Results noted in the README.

## 8. Known limitations

- No token expiry or refresh (see §2).
- Token in `localStorage` is readable by XSS (see §2 for mitigations).
- No MFA and no account lockout beyond IP throttling. The throttle uses Django's local-memory cache, so it resets on restart and isn't shared across instances. Fine for a single free instance.
- No audit log of admin user changes.
- Free-tier hosting: no WAF, no DDoS protection, cold starts.
