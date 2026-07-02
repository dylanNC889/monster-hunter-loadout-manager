# Quickstart & Validation Guide: Monster Hunter Loadout Manager

**Date**: 2026-07-02 | **Feature**: 001-loadout-manager

This is a run/validation guide, not implementation detail. It shows how to stand the
app up and the scenarios that prove each user story works. See [plan.md](./plan.md),
[data-model.md](./data-model.md), and [contracts/openapi.yaml](./contracts/openapi.yaml).

## Prerequisites
- Node.js 20 LTS and a package manager (pnpm recommended)
- Supabase CLI (local stack) or a Supabase project
- A modern browser

## Setup
1. Install dependencies: `pnpm install`
2. Configure environment (`.env.local`, git-ignored):
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (server-only; never exposed to the client)
3. Apply the database schema + RLS: `supabase db reset` (runs `supabase/migrations/`)
4. Generate typed DB client: `supabase gen types typescript --local > lib/db/types.ts`
5. Build the game data (offline import → transform → validate):
   `pnpm run import:mh-world`
   - Writes `data/mh-world/<version>/*.json` + `provenance.json`
   - Fails the build if JSON Schema validation fails (Game-Data Integrity gate)
6. Run the app: `pnpm dev` → open the printed local URL

## Test commands
- Unit (domain correctness core): `pnpm test:unit`
- Integration (API + RLS): `pnpm test:integration`
- End-to-end + accessibility: `pnpm test:e2e`
- All: `pnpm test`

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
  `tests/e2e/build.spec.ts` drives the UI + axe a11y check (SC-006).

### US4 — Accounts & auth (P1)
1. Register via email/password or social sign-in; sign out; sign back in.
2. **Expect**: access to the private collection after sign-in; wrong credentials
   rejected with a non-revealing error (FR-011, FR-012).
- **Automated**: `tests/e2e/auth.spec.ts`.

### US2 — Save & manage loadouts (P2)
1. Signed in, save the build with a name + notes (FR-015).
2. Sign out/in → **expect** it persists intact (SC-003).
3. Edit, rename, duplicate, delete → **expect** each reflected; `updated_at` bumps.
4. From a second account → **expect** the first account's loadout is not visible
   (FR-013, RLS).
- **Automated**: `tests/integration/loadouts.spec.ts` (RLS owner-scoping),
  `tests/e2e/loadouts.spec.ts`.

### US3 — Share a loadout (P2)
1. On a saved loadout, enable sharing → copy the link (FR-018).
2. Open the link in a logged-out browser → **expect** the build renders read-only
   with computed skills/bonuses (FR-019, SC-004).
3. Revoke sharing → **expect** the link no longer resolves (FR-020).
4. As a second signed-in user, open a shared link and copy it → **expect** a private
   copy in your own collection (FR-021).
- **Automated**: `tests/integration/shares.spec.ts` (resolver + revoke),
  `tests/e2e/share.spec.ts`.

### US5 — Browse & switch titles (P3)
1. Switch the active title → **expect** selectable gear/skills reflect only that
   title; builds cannot mix titles (FR-009).
- **Automated**: `tests/e2e/titles.spec.ts` (single title at launch; test asserts the
  registry/loader isolation so adding a title is data-only — SC-007).

## Definition of done for this feature
- All `pnpm test` suites green (unit + integration + e2e/a11y).
- Every FR has at least one asserting test (constitution Principle II).
- `import:mh-world` produces schema-valid data with `provenance.json` (Principle III).
- RLS verified: no cross-account access; shares read-only + revocable (Principle IV).
