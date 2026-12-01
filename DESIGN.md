# DESIGN.md — Warehouse Management System

> This is the specification the code implements. If the code and this file disagree, the code is wrong or this file is out of date. Fix one of them before submitting.

## 1. How I read the brief

A small, single-warehouse stock system. A 5×5 floor (columns A–E, rows 1–5) with **A1 as the transfer point** and **24 storage locations**, each holding at most one pallet. One shuttle moves pallets between A1 and storage, and every operation completes immediately.

The system has three jobs:

1. **Show where everything is.** A live map that every logged-in user can see.
2. **Change stock safely.** Load and unload, for technicians and admins only, without ever creating an impossible state.
3. **Explain the past.** Occupancy over the last 7 days, for auditors and admins.

I kept it deliberately simple. The scope is small, so every extra moving part is something I'd have to defend in an interview without adding much for the user.

## 2. Assumptions

| Area | Assumption | Why |
| --- | --- | --- |
| Floor | Fixed 5×5 layout defined in code, not in the database. | The brief fixes it. A table of 25 static rows adds migrations and nothing else. |
| A1 | Never stores a pallet. Load passes through it instantly; unload puts the pallet there and removes it from stock in the same step. | The brief calls A1 transient and asks for no tray-clear step. |
| Pallet identity | `pallet_number` and `barcode` are each unique **among pallets currently in stock**. An unloaded pallet's number can come back later. | Real pallets get reused. Uniqueness only matters for what's on the floor. |
| Pallet records | Unloading keeps the row and marks it `UNLOADED`. Nothing is hard-deleted. | Keeps an audit trail and makes the 7-day history possible to derive. |
| Re-loading | Loading always creates a new pallet record. | Each stay in the warehouse is its own record with its own timestamps. |
| Roles | Each user has exactly one role: `ADMIN`, `AUDITOR` or `TECHNICIAN`. | Matches the brief's table. One field, one check. |
| Admin creation | Admins create auditors and technicians only. Admin accounts come from the seed command or `createsuperuser`, and the API can't change an ADMIN account's role or access (400). Admins can still reset any other user's password. | The brief says admins "assign auditor or technician roles". It also limits privilege escalation. |
| Removing access | Means deactivating (`is_active = false`), not deleting. Deactivation also deletes the user's token, so open sessions end at once. | Keeps `loaded_by`/`unloaded_by` history intact. Django's auth already rejects inactive users. |
| Shuttle | One shuttle, `SH-01`, with status and battery stored in the DB and seeded. Read-only in the UI. | The brief says editing and simulation aren't needed. |
| Time | All timestamps stored in UTC. Daily history buckets are UTC calendar days. | One unambiguous rule. Documented in the dashboard and below. |
| Real-time | The map and dashboard poll every 3 seconds while the tab is visible (shuttle every 10 s). | Meets the 5-second requirement with no WebSocket infrastructure. |

## 3. Data model

Three app tables plus DRF's token table.

```mermaid
erDiagram
    USER ||--o{ PALLET : "loaded_by"
    USER ||--o{ PALLET : "unloaded_by"
    USER ||--o| TOKEN : "has"
    USER {
        int id PK
        string username UK
        string role "ADMIN | AUDITOR | TECHNICIAN"
        bool is_active
    }
    PALLET {
        int id PK
        string pallet_number
        string barcode
        string product_name
        int quantity
        string location "B2..E5"
        string status "IN_STOCK | UNLOADED"
        datetime loaded_at
        datetime unloaded_at "nullable"
        int loaded_by FK
        int unloaded_by FK "nullable"
    }
    SHUTTLE {
        int id PK
        string identifier UK
        string status
        int battery_percent "0-100"
        datetime updated_at
    }
```

**Database-level guarantees** (these hold even if application code has a bug or two requests race):

- `UniqueConstraint(fields=["location"], condition=Q(status="IN_STOCK"))`: one pallet per location.
- `UniqueConstraint(fields=["pallet_number"], condition=Q(status="IN_STOCK"))`
- `UniqueConstraint(fields=["barcode"], condition=Q(status="IN_STOCK"))`
- `CheckConstraint`: `quantity >= 1`, `battery_percent` between 0 and 100.

Partial unique indexes work on both SQLite and PostgreSQL, so local and hosted behave the same way.

## 4. Permissions

Enforced in DRF permission classes on every view. The UI hides what a role can't use, but the UI is not where security lives.

| Capability | Admin | Auditor | Technician |
| --- | :-: | :-: | :-: |
| Log in, view map, pallet details, shuttle | ✅ | ✅ | ✅ |
| Load / unload | ✅ | ❌ (403) | ✅ |
| Dashboard (stats, history, activity) | ✅ | ✅ | ❌ (403) |
| User admin (create, role, password, deactivate) | ✅ | ❌ (403) | ❌ (403) |

Unauthenticated requests to anything except `/health/` and `/api/auth/login/` get 401.

## 5. Workflows

### Load

1. Technician opens **Load** (or clicks a free cell and picks **Load a pallet here**, which pre-selects it). The destination dropdown lists only locations that are currently free (taken from the latest map poll).
2. Submits pallet number, barcode, product name, quantity and destination.
3. The API validates fields, then inside a transaction:
   - Rejects with **409** if the destination is occupied, or the pallet number or barcode is already in stock.
   - Creates the pallet as `IN_STOCK` with `loaded_by` and `loaded_at`.
   - If a concurrent request wins the race, the DB constraint raises `IntegrityError`. The API turns that into the same 409 ("taken by another operation").
4. The UI shows a success toast, closes the dialog and refetches the map. On error it keeps the dialog open with the entered values and shows the message. On 409 it also refetches the map so the dropdown reflects reality.

### Unload

1. Technician selects an occupied location and clicks **Unload**.
2. A confirmation dialog names the pallet and location, because this removes it from stock.
3. The API looks up the in-stock pallet at that location (none means **409** "already empty"), then runs a conditional update: `filter(pk=pallet.pk, status=IN_STOCK).update(status=UNLOADED, unloaded_at=now, unloaded_by=user)`.
   - If 0 rows change, someone else unloaded it between the read and the update. The API returns **409** and the UI refreshes.
   - The conditional update is atomic on both databases, so two technicians can't both unload the same pallet.
4. A1 is never written to. Unload means "passed through A1 and left the warehouse".

### Map refresh and other sessions

- The map query runs every **3 s** with TanStack Query `refetchInterval`. Polling pauses when the tab is hidden and resumes on focus.
- After the user's own load or unload, the map is invalidated and refetched immediately.
- Worst-case lag for changes from another session: about 3 s plus request time, inside the 5 s target.

## 6. Validation

The backend is the authority. The frontend repeats the basic checks only to give faster feedback.

| Field | Rule |
| --- | --- |
| `pallet_number` | Required, trimmed, uppercased, 1–32 chars, `A-Z 0-9 - _` only |
| `barcode` | Required, trimmed, 4–64 chars, letters and digits only (no checksum enforced, since the barcode format isn't specified) |
| `product_name` | Required, trimmed, 1–100 chars |
| `quantity` | Integer, 1–100000 |
| `destination` | Must be one of the 24 storage codes (case-insensitive input, stored uppercase). `A1` is rejected with a specific message. |
| Unload location | Must be a storage code. Empty location → 409. `A1` → 400. |
| Username | Django rules, unique |
| Password | Django validators with a 12-character minimum |

Error shape: field errors use DRF's `{"field": ["message"]}` with status 400. Business conflicts return `{"detail": "..."}` with 409. Permission failures return 403, missing or invalid tokens 401.

## 7. Failure handling

| Scenario | Behaviour |
| --- | --- |
| Two users load into the same free location | One wins. The other gets 409 from the DB constraint, and the UI refreshes. |
| Two users unload the same location | One wins. The other gets 409 ("already empty"). |
| Technician's map is stale | The server re-checks everything. The UI never trusts its own cached view for writes. |
| Duplicate pallet number or barcode in stock | 409 naming the conflicting field |
| Token revoked (logout, password reset, deactivation) | Next request returns 401. The UI clears the session and redirects to login. |
| Admin tries to deactivate or change the role of their own account, change an ADMIN account, or assign the ADMIN role | 400 with an explanation |
| Wrong username, wrong password or inactive user at login | 400 with the same message for all three (no user enumeration) |
| Too many login attempts | 429 from the login throttle |
| API asleep (free-tier cold start) | Login shows "Waking up the server, this can take up to a minute" after 5 s, not a silent spinner. |
| Network error during a mutation | Error toast. The dialog keeps its inputs. No optimistic update, so nothing has to be rolled back. |
| Unknown route in UI | 404 page with a link home |
| Role lacks access to a page | UI redirects to the map with a message. The API would return 403 anyway. |

## 8. Auditor dashboard and the history chart

**Current stats:** occupied, free and total storage (24), occupancy %, plus a table of in-stock pallets (filtered in the browser by pallet number, barcode, product or location) and the 20 most recent load/unload events. The chart is a stacked bar per day (occupied + free = 24), with a table of the same numbers underneath so no value depends on colour or hover.

**What a daily value means:** for each of the last 7 UTC days *D* (today and the 6 days before):

> occupied(D) = pallets whose `loaded_at ≤ cutoff(D)` and whose `unloaded_at` is empty or `> cutoff(D)`
> cutoff(D) = 23:59:59.999 UTC on day D, or **now** for today
> free(D) = 24 − occupied(D)

This is the end-of-day stock level. History isn't stored anywhere. It's **derived from pallet timestamps**, so:

- Today's bar always equals the live map count.
- Every real load and unload, hosted or local, automatically shows up in the history.
- There's no snapshot table that can drift out of sync, and no scheduled job to forget about.

**Sample history:** on an empty pallet table, `seed_demo` creates 22 pallet records with back-dated `loaded_at`/`unloaded_at` across the previous 7 days, using a fixed random seed (`random.Random(2026)`). The same seed always produces the same pattern relative to the moment you ran it. Exactly 10 stay in stock (they form the current map). The other 12 were unloaded 2–48 hours after loading, always before "now" (they shape the history). A location is only reused after its previous pallet left, so the sample never breaks the one-pallet rule.

**Trade-off:** computing 7 counts on every dashboard request is trivial at this scale. With millions of pallets I'd add a nightly snapshot table.

## 9. Seeding and idempotency

`python manage.py seed_demo`:

- Reads `EVAL_ADMIN_USERNAME/PASSWORD`, `EVAL_AUDITOR_*`, `EVAL_TECHNICIAN_*`. Fails with a clear message and non-zero exit if any are missing.
- Creates or updates each demo user (`update_or_create` by username): sets the role, `is_active = true` and the password from env. Running it twice never duplicates accounts.
- Creates shuttle `SH-01` only if it doesn't exist.
- Creates sample pallets **only if the pallet table is empty**, so it never touches real data.

There's no destructive reset command. Playwright tests clean up after themselves instead (see the UI README).

## 10. Trade-offs I made on purpose

| Choice | Alternative | Why I chose it |
| --- | --- | --- |
| Polling (3 s) | WebSockets / SSE | Meets the requirement. No Channels/Redis. Works on free hosting with sleeping instances. |
| DRF token auth | Session cookies, JWT | UI and API are on different domains, so cross-site cookies plus CSRF are fiddly. JWT adds refresh logic. Tokens are one table and easy to revoke. |
| Layout in code | `Location` table | Fixed by the brief. Fewer migrations, nothing to seed. |
| Derived history | Snapshot table + cron | Always consistent and nothing scheduled. Fine at this scale. |
| Role field on custom User | Django Groups/permissions | One field, one permission class per rule. Easy to read and explain. |
| No optimistic UI | Optimistic updates | Wrong optimistic state in a warehouse is worse than a 200 ms wait. |

## 11. Deferred and not done

- Token expiry and refresh (tokens last until logout, password reset or deactivation).
- Editing a pallet in place (unload and re-load instead).
- Moving a pallet between storage locations.
- Shuttle status changing with operations.
- Pagination on the in-stock table (at most 24 rows).
- Audit log of admin actions on users.
