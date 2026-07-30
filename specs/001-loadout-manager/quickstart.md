# Quickstart & Validation Guide: Monster Hunter Loadout Manager

**Date**: 2026-07-02 | **Feature**: 001-loadout-manager

This is a run/validation guide, not implementation detail. It shows how to stand the
app up and the scenarios that prove each user story works. See [plan.md](./plan.md),
[data-model.md](./data-model.md), and [contracts/openapi.yaml](./contracts/openapi.yaml).

## Prerequisites
- Node.js 20+ and npm
- A modern browser
- (Optional, for accounts/cloud saves/shares) a Supabase project or the Supabase CLI

## Setup
1. Install dependencies: `npm install`
2. Run the app: `npm run dev` → open http://localhost:3000. **Local mode works with
   no configuration** — the builder, gear search/filter, browser-saved loadouts, and
   URL share links all function without a backend.
3. The game data ships committed under `data/mh-world/<version>/`. To regenerate it
   (offline import → transform → validate): `npm run import:mh-world`
   - Writes `data/mh-world/<version>/*.json` + `provenance.json`
   - Fails if JSON Schema **or** referential-integrity validation fails (Game-Data
     Integrity gate)

### Optional: enable the Supabase backend
1. Copy `.env.example` to `.env.local` (git-ignored) and fill in:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only; never exposed to the client)
2. Apply the schema + RLS by running `supabase/migrations/` in order (`supabase db reset`
   with the CLI, or the SQL editor).
3. Regenerate typed DB client if the schema changes:
   `supabase gen types typescript --local > lib/db/types.ts`

Without this, the Supabase-backed API routes return `503` and `/api/v1/health` reports
`supabaseConfigured: false`.

## Test commands
- Unit (domain core, data helpers, import transform, perf): `npm run test:unit`
- Integration (RLS/auth/shares against real Postgres via PGlite — no Docker): `npm run test:integration`
- End-to-end + accessibility: `npm run test:e2e`
- All Vitest: `npm test`

## Validation scenarios (map to spec user stories)

### US1 — Build & validate a loadout (P1)
1. Open `/build`, select **Monster Hunter World**.
2. Add a weapon, five armor pieces, decorations, and a charm from the pickers.
3. **Expect**: the skills panel shows aggregated skills with correct levels and any
   active set/group bonuses (FR-002, FR-004); recalculation is instant (SC-005).
4. Place a level-3 decoration into a level-2 slot → **expect** rejection with an
   explanation (FR-005, US1 scenario 2).
5. Overload a skill past its max → **expect** it capped with wasted points flagged
   (FR-003).
- **Automated**: `tests/unit` asserts known-correct builds (SC-001);
  `tests/unit/perf.test.ts` guards <100 ms recompute (SC-005);
  `tests/e2e/build.spec.ts` drives the UI + axe a11y check (SC-006).

### US4 — Accounts & auth (P1)
1. Register via email/password or social sign-in; sign out; sign back in.
2. **Expect**: access to the private collection after sign-in; wrong credentials
   rejected with a non-revealing error (FR-011, FR-012).
- **Automated**: `tests/e2e/auth.spec.ts` — **pending (T033)**: this e2e needs a live
  Supabase Auth (GoTrue), so it is not yet written. The auth UI, session guards, and
  account API are implemented and manually verifiable once `.env.local` is configured.

### US2 — Save & manage loadouts (P2)
1. Signed in, save the build with a name + notes (FR-015).
2. Sign out/in → **expect** it persists intact (SC-003).
3. Edit, rename, duplicate, delete → **expect** each reflected; `updated_at` bumps.
4. From a second account → **expect** the first account's loadout is not visible
   (FR-013, RLS).
- **Automated**: `tests/integration/loadouts.test.ts` (RLS owner-scoping) and
  `tests/integration/account.test.ts` (export + delete cascade), `tests/e2e/loadouts.spec.ts`.

### US3 — Share a loadout (P2)
1. On a saved loadout, enable sharing → copy the link (FR-018).
2. Open the link in a logged-out browser → **expect** the build renders read-only
   with computed skills/bonuses (FR-019, SC-004).
3. Revoke sharing → **expect** the link no longer resolves (FR-020).
4. As a second signed-in user, open a shared link and copy it → **expect** a private
   copy in your own collection (FR-021).
- **Automated**: `tests/integration/shares.test.ts` (resolver + revoke + copy, incl. a
  regression for the share_link ownership hole), `tests/e2e/share.spec.ts`.

### US5 — Browse & switch titles (P3)
1. Switch the active title → **expect** selectable gear/skills reflect only that
   title; builds cannot mix titles (FR-009).
- **Automated**: `tests/e2e/titles.spec.ts` (single title at launch; test asserts the
  registry/loader isolation so adding a title is data-only — SC-007).

## Definition of done for this feature
- All `npm test` + `npm run test:e2e` suites green (unit + integration + e2e/a11y).
- Every FR has at least one asserting test (constitution Principle II) — except the
  auth-flow e2e (T033), pending a live Supabase Auth.
- `import:mh-world` produces schema-valid data with `provenance.json` (Principle III).
- RLS verified: no cross-account access; shares read-only + revocable (Principle IV) —
  covered by the PGlite integration tests, which also caught and now guard a share_link
  ownership hole.
