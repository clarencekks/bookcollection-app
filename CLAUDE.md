# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

藏書室 (Book Collection) — a responsive personal book-collection web app: React 19 + Vite 7 frontend served by an Express 5 server, with Supabase (Auth + Postgres with RLS) as the backend. UI text and the READMEs are in Traditional Chinese. See `README.md` (setup/deploy) and `TECHNICAL_README.md` (architecture, design rationale, OpenSpec workflow).

**Read `AGENTS.md` too** — its rules apply here (OpenSpec branch skill, mandatory code-review step before delivery/archive).

## Commands

Node >= 22.12. On Windows PowerShell, use `npm.cmd` / `npx.cmd` / `openspec.cmd` to avoid `.ps1` execution-policy issues.

```sh
npm ci
npx supabase start            # local Supabase (Docker); applies supabase/migrations
npm run dev                   # Express + Vite middleware on http://localhost:5173 (reads .env)
npm run build                 # vite build -> dist/
npm start                     # production mode: serves dist/
npm test                      # node --test (unit tests in test/, currently ISBN only)
node --test test/isbn.test.js # single unit test file
```

`.env` (copy from `.env.example`) needs `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` — public values only, since `VITE_*` ends up in the browser bundle. Local services: Studio :54323, Mailpit (auth emails) :54324, API :54321, Postgres :54322.

### E2E (Playwright)

E2E runs against a **separate** Supabase stack (ports 55320–55324, config `e2e/supabase.toml`, generated workdir `.e2e-local/`) so it can coexist with the dev stack. Playwright starts its own app server on :5174.

```sh
npx playwright install chromium
npm run e2e:services -- start          # must be running first; playwright.config.js fails fast otherwise
npm run test:e2e
npx playwright test e2e/library.e2e.js # single spec file
npx playwright test -g "test name"     # single test by title
npm run e2e:services -- stop
```

- Specs are `e2e/*.e2e.js`. `scanner.e2e.js` runs only in the `mobile-chromium` project (Pixel 7, synthetic camera); all others run in `chromium`. Workers = 1.
- `e2e/fixtures.js` provides an `accounts` fixture that creates confirmed users via the admin key and deletes them afterward; import `test`/`expect` from there, not from `@playwright/test`.
- `e2e:services start` copies `supabase/migrations/*.sql` into `.e2e-local`, so new migrations reach E2E only after restarting services.

### OpenSpec

```sh
openspec list                        # active changes
openspec list --specs
openspec validate <change> --strict
openspec validate --all --strict --no-interactive
```

## Architecture

- **No backend for app data.** The browser talks to Supabase directly with the user's session (`src/main.jsx` creates the single client and passes it down as a prop). Account isolation is enforced **only by Postgres RLS** (`auth.uid()` vs `owner_id` / `user_id`) — any new table needs RLS policies plus explicit `revoke`/`grant` in a migration under `supabase/migrations/`.
- **Express (`server.js`)** does two things: in `--dev` it mounts Vite as middleware (no separate Vite dev server); otherwise it serves `dist/` and SPA routes (`/`, `/reset-password` — add any new client route there). Its only API is `GET /api/metadata/:isbn`, a timeout-bounded proxy to Open Library that returns `{title, author, cover_url}`, `null`, or 400/502.
- **Auth flow** lives in `src/main.jsx`: modes `sign-in | sign-up | forgot | recovery | expired`, driven by `onAuthStateChange` (`PASSWORD_RECOVERY` → recovery). The signed-in tree is keyed by `session.user.id` so all state resets on account switch.
- **ISBN handling**: `src/isbn.js` `normalizeIsbn` validates checksums and converts ISBN-10 → ISBN-13; shared by server, UI, and scanner. Lookups first match the already-loaded personal collection client-side, and only query Open Library when entering the add flow. Metadata fills only empty fields and never overwrites user edits; lookup failure must still allow manual entry.
- **Data model**: one `books` row = one physical copy (duplicate ISBNs allowed; title is the only required bibliographic field). The collection is paged-loaded entirely into the browser and searched client-side (small-library assumption). `member_settings` holds per-user theme, applied via `document.documentElement.dataset.theme` (`src/member-settings.jsx`, CSS in `src/styles.css`).
- **Scanner** (`src/scanner.jsx`) uses `@zxing/browser`; requires a secure origin and must release the camera stream on exit.

## Workflow

Development is spec-driven with OpenSpec: current behavior in `openspec/specs/`, in-flight work in `openspec/changes/<change>/` (proposal, design, tasks, delta specs), completed work in `openspec/changes/archive/`. The issue tracker is local OpenSpec (`docs/agents/issue-tracker.md`). Typical flow: read main spec → propose → review → apply → verify → code review → archive.

- When using `openspec-propose`, also follow `.agents/skills/openspec-change-branch/SKILL.md` (create a branch named after the change once `changeRoot` is known) and report the branch outcome.
- Before reporting an OpenSpec change as delivered or archiving it: run relevant tests, then load the **project's** `.agents/skills/code-review/SKILL.md` (not the built-in review), passing the verified base commit/merge-base, untracked implementation files, and concrete delta spec paths. Record base, spec paths, test results, and Standards/Spec findings; fix blocking findings and rerun. If anything is unavailable, report the review as incomplete.
