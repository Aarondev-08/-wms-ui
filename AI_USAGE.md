# AI_USAGE.md

> **Draft. Edit this before submitting** so it describes what you actually did. The brief asks for an accurate summary, not a polished one.

## Tools

- **Claude (desktop app):** planning. Turned the brief into the spec docs (`DESIGN.md`, `ARCHITECTURE.md`, `SECURITY.md`, `AGENTS.md`) and a phased build guide, and checked my machine setup (Python 3.12 alongside 3.10, Node 26).
- **Claude Code (CLI, in VS Code):** implementation. Generated the Django API, the React UI, the backend tests and the Playwright suite from those docs, ran them, and updated the docs where the code differed.

## What AI was used for

| Task | How |
| --- | --- |
| Interpreting the brief | Discussed assumptions (A1 never stores; unload keeps the row; uniqueness only among in-stock pallets; derived history) and wrote them into DESIGN.md before any code |
| Backend | Settings, custom user + role, permission classes, `services.py` (load/unload/history), serializers, views, `seed_demo` |
| Frontend | API client, auth context and route guard, map grid, load/unload dialogs, dashboard, users and shuttle pages |
| Tests | 44 Django API tests and 16 Playwright e2e tests |
| Docs | README files; DESIGN/ARCHITECTURE/SECURITY updated to match the final code |

## How the output was checked

- Ran `python manage.py test` (44 passed) and `npm test` (16 passed, twice in a row to check the tests clean up after themselves).
- Ran `seed_demo` twice and confirmed user and pallet counts didn't change on the second run.
- Checked phone width (375 px, no horizontal scroll, details as a bottom sheet) and desktop (1280 px) with screenshots.
- `tsc -b` in strict mode, `oxlint`, and a production build.
- *(Add your own: manual two-browser check, hosted login with all three accounts, fresh-clone dry run.)*

## Concrete corrections made during the build

- Removed Django's `AuthenticationMiddleware`: without session middleware it crashed every request, and the API doesn't need it because DRF authenticates tokens itself.
- The first seed left 15 of 24 locations occupied, against a target of about 10, and the number varied with the random draw. Changed it to choose exactly 10 pallets that stay in stock, with the rest unloaded before "now".
- The login throttle (10/min) would have failed the e2e suite, which logs in about 30 times. It's now configurable via `LOGIN_THROTTLE_RATE`: raised in `evaluation.json` for the local evaluation server only, default unchanged for hosted.
- The default red/green pair failed a colour-blindness check. Switched to dark red (occupied) and light green (free) so they also differ in lightness, plus text labels on every cell and a numbers table under the chart.
- The scaffold came with newer versions than planned (Vite 8, TypeScript 7, MUI 9, DRF 3.18, oxlint instead of ESLint). Kept them and updated the docs.
- Added the rule that ADMIN accounts can't be changed via the API, and that deactivation deletes the user's token immediately. Both are documented in DESIGN.md and SECURITY.md.

## Remaining uncertainty

- Hosted deployment (Render + Neon) *(fill in once deployed and verified)*.
- The 5-second sync test depends on the 3 s poll plus request time. It passed locally, but a slow evaluation machine leaves less margin.
- `pip-audit` not yet run *(run it and record the result)*.
