# Tasks: Monster Hunter Loadout Manager

**Input**: Design documents from `/specs/001-loadout-manager/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/openapi.yaml, quickstart.md

**Tests**: INCLUDED and required — the constitution mandates Test-First (Principle II,
NON-NEGOTIABLE). Within each story, tests are written and must FAIL before implementation.

**Organization**: Tasks are grouped by user story (priority order) so each is an
independently testable, deployable increment.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: US1–US5 (user-story phases only; Setup/Foundational/Polish have no label)
- Exact file paths are included in each task.

## Path Conventions

Single full-stack Next.js project at repo root (per plan.md): `app/`, `components/`,
`lib/` (`domain/`, `data/`, `db/`, `auth/`), `data/`, `scripts/`, `supabase/`, `tests/`.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization and tooling.

- [X] T001 Initialize Next.js (App Router) + TypeScript project at repo root (`package.json`, `tsconfig.json`, `next.config.mjs`, base `app/layout.tsx` and `app/page.tsx`)
- [X] T002 [P] Configure ESLint + Prettier in `.eslintrc.cjs` and `.prettierrc`
- [X] T003 [P] Configure Vitest (unit + integration projects) in `vitest.config.ts`
- [X] T004 [P] Configure Playwright + axe-core in `playwright.config.ts` and `tests/e2e/axe.ts`
- [X] T005 [P] Add `.env.example` and confirm `.env*` is git-ignored (Supabase URL/anon/service-role keys)
- [X] T006 Initialize Supabase local dev config in `supabase/config.toml` (CLI stack)
- [X] T007 [P] Add npm scripts (`dev`, `test:unit`, `test:integration`, `test:e2e`, `test`, `import:mh-world`) to `package.json`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure every user story depends on.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T008 Define shared domain + game-model TypeScript types (SkillGrant, Selection, normalized GameData, entities) in `lib/domain/types.ts`
- [X] T009 [P] Author game-data JSON Schema (weapons, armor, decorations, charms, skills, set/group bonuses, provenance) in `data/schema/gamedata.schema.json`
- [X] T010 [P] Add a small hand-written MH World fixture dataset for tests in `tests/fixtures/mh-world/` (schema-valid, known-correct builds)
- [X] T011 Implement read-only game-data loader + title registry in `lib/data/registry.ts` (loader folded into the registry rather than a separate `loader.ts`)
- [X] T012 [P] Test (write first — must FAIL): import pipeline output is schema-valid and records title, data version, and source/provenance in `tests/integration/import.test.ts` (FR-008; Principle III)
- [X] T013 Implement offline import pipeline (fetch → transform → Ajv-validate → write `data/mh-world/<version>/*.json` + `provenance.json`) in `scripts/import-data/mh-world.ts` (FR-007, FR-008)
      - Imports **MHWorldData**, pinned to commit `be73622`: 178 skills, 3544 weapons (1767 Iceborne), 1595 armor, 404 decorations, 317 charms, 69 set bonuses. Joins are by English name and all resolve; validated by Ajv **and** a referential-integrity pass (no dangling skill/bonus refs, no duplicate ids, every bonus has gear that feeds it).
      - Licensing verified: MHWorldData's build code is MIT, but the game data is Capcom's and is not covered by it. Recorded in `NOTICE` and stamped into `provenance.json`.
      - `lib/data/registry.ts` serves this bundle (via the generated `data/mh-world/current.ts` pointer), so FR-007 holds for the running app. `lib/data/rise.ts` remains as the second title.
      - Superseded mhw-db.com, whose weapons stop at the base game (max rarity 8, zero Iceborne) and which records no innate weapon skills at all. MHWorldData has 276 weapons with innate skills, so skill-based search (FR-010) works on weapons again.
      - `data/mh-world/<version>/` is keyed on the upstream commit, so a re-import is reproducible rather than minting a new version per day.
- [X] T014 Create Supabase migration for `profile`, `loadout`, `share_link` tables + indexes in `supabase/migrations/0001_core.sql`
- [X] T015 Add RLS policies (owner-scoped) + `get_shared_loadout(token)` SECURITY DEFINER function + profile auto-insert trigger in `supabase/migrations/0002_rls.sql`
- [X] T016 Generate typed DB types to `lib/db/types.ts` and add Supabase server/browser client helpers in `lib/db/client.ts`
- [X] T017 [P] Add API v1 error helper + JSON response conventions (matches `contracts/openapi.yaml` Error schema) in `lib/api/respond.ts`
- [X] T018 [P] Build accessible app shell: root layout, nav, and active-title context provider in `app/layout.tsx`, `lib/data/title-context.tsx`, and `components/app-shell/`

**Checkpoint**: Foundation ready — user stories can now proceed.

---

## Phase 3: User Story 1 - Build & validate a loadout (Priority: P1) 🎯 MVP

**Goal**: Assemble a weapon + 5 armor + decorations + charm from MH World data and see
correct aggregated skills, set/group bonuses, wasted-point flags, and slot-fit validity
with instant recalculation.

**Independent Test**: Open `/build`, assemble a full loadout, confirm skills/bonuses match
known-correct values and invalid decoration placement is rejected (no account needed).

### Tests for User Story 1 (write first — must FAIL before implementation) ⚠️

- [X] T019 [P] [US1] Unit tests for skill aggregation + max-level capping/wasted points (fixtures) in `tests/unit/skills.test.ts` (FR-002, FR-003)
- [X] T020 [P] [US1] Unit tests for set/group bonus threshold activation in `tests/unit/bonuses.test.ts` (FR-004)
- [X] T021 [P] [US1] Unit tests for decoration slot-fit + build validation (incl. partial builds) in `tests/unit/validate.test.ts` (FR-005)
- [X] T022 [P] [US1] E2E + axe test for the build flow in `tests/e2e/build.spec.ts` (FR-001, FR-006, SC-006)
- [X] T023 [P] [US1] E2E test for gear search/filter by name/skill/slot in `tests/e2e/search.spec.ts` (FR-010)

### Implementation for User Story 1

- [X] T024 [P] [US1] Implement skill aggregation + capping in `lib/domain/skills.ts` (FR-002, FR-003)
- [X] T025 [P] [US1] Implement set/group bonus evaluation in `lib/domain/bonuses.ts` (FR-004)
      - Fixed: bonuses were counted by `setId`, but one bonus spans several sets (Bazel α and Bazel β both feed "Bazelgeuse Protection"), so mixing them never activated the bonus though it does in game. Pieces now carry a `bonusId` and are counted by that. Weapons may carry one too — MH World's Kjarr weapons count as a piece toward Kulve Taroth Essence.
- [X] T026 [P] [US1] Implement slot-fit + build validation in `lib/domain/validate.ts` (FR-005)
- [X] T027 [US1] Implement the compose/recompute entry point in `lib/domain/build.ts` (depends on T024–T026; FR-006)
- [X] T028 [US1] Load game data on the client via TanStack Query in `lib/data/useGameData.ts`
      - Built without TanStack Query: the bundle is statically imported and indexed in a `useMemo`, so there is nothing async to cache. The data chunk is ~87 kB gzipped (1015 kB raw). Revisit if data ever moves behind a fetch.
- [X] T029 [P] [US1] Build gear picker components (weapon/armor/charm) with search+filter in `components/build/GearListbox.tsx` (FR-001, FR-010)
      - The main gear slots use `GearListbox`: a custom accessible listbox (role=listbox, arrow/Enter keyboard nav) with rich rows — name, rarity chip, slot pips, stats, granted skills. The full list is **virtualized** (only in-view rows are in the DOM, fixed 46px height), so the 3544-item weapon list scrolls smoothly and stays light for assistive tech. Filter/narrow/sort logic is shared with the decoration dropdowns via `usePickerModel` (components/build/picker-model.ts).
      - Baseline controls (category, sort, search) sit above the list; a **"More filters"** toggle reveals advanced filters — grants-skill, min-rarity, min-slot, and (weapons) element. The toggle badges the active-filter count and offers Clear.
      - Sort options are per gear type: weapons by rarity/attack/affinity/slots/slot-value/name; armor by rarity/defense/slots/slot-value/name; charms by rarity/name. Backed by weapon attack/affinity/element and armor defense, added to the imported bundle.
- [X] T030 [P] [US1] Build decoration slot editor in `components/build/DecorationSlots.tsx` (FR-005)
      - Each slot reuses `GearPicker`, so it narrows by decoration size (size-4 first), sorts by rarity, and searches by name or granted skill — a size-4 slot otherwise offers all 404 decorations, 299 of them size-4 combo jewels. Slots are labelled per owning piece (`Weapon slot 1`, `Head slot 2`) to stay unique.
- [X] T031 [P] [US1] Build skills + set-bonus results panel in `components/build/SkillsPanel.tsx` (FR-002–004)
- [X] T032 [US1] Assemble the builder page wiring instant recompute + validity display in `app/build/page.tsx` (depends on T027–T031; FR-006, SC-005)

**Checkpoint**: US1 is a fully functional, demoable MVP (the build calculator).

---

## Phase 4: User Story 4 - Accounts & authentication (Priority: P1)

**Goal**: Register, sign in/out via managed auth (email/password + social); account gates
private collections. Includes account export/delete (FR-014).

**Independent Test**: Register, sign out, sign back in, reach the private area; wrong
credentials rejected with a non-revealing error.

### Tests for User Story 4 (write first — must FAIL) ⚠️

- [ ] T033 [P] [US4] E2E test for register / sign-in / sign-out + bad-credential rejection in `tests/e2e/auth.spec.ts` (FR-011, FR-012)
      - Blocked: needs a live Supabase Auth (GoTrue), which needs Docker + the Supabase CLI, or hosted-project credentials in `.env.local`. None are present, so this cannot be written and verified yet.
- [X] T034 [P] [US4] Integration test for account export + delete cascade in `tests/integration/account.test.ts` (FR-014)

### Implementation for User Story 4

- [X] T035 [US4] Configure Supabase Auth providers (email/password + Google/Discord) in `supabase/config.toml` and document env keys (FR-011)
- [X] T036 [P] [US4] Session/route-guard helpers + middleware in `lib/auth/session.ts` and `middleware.ts` (FR-013)
- [X] T037 [P] [US4] Auth UI: sign-in, sign-up, and OAuth callback pages in `app/auth/` (FR-011, FR-012)
- [X] T038 [US4] Account API: `GET /api/v1/account/export` and `DELETE /api/v1/account` in `app/api/v1/account/route.ts` (FR-014)

**Checkpoint**: Auth works; private areas are gated; users can export/delete their data.

---

## Phase 5: User Story 2 - Save & manage loadouts (Priority: P2)

**Goal**: Signed-in users save named loadouts (+notes) privately and can list, open, edit,
rename, duplicate, and delete them, persisting across sessions.

**Independent Test**: Save a named loadout, sign out/in, confirm it persists; a second
account cannot see it.

### Tests for User Story 2 (write first — must FAIL) ⚠️

- [X] T039 [P] [US2] Integration tests for loadouts CRUD + RLS owner-scoping in `tests/integration/loadouts.test.ts` (FR-013, FR-015–017)
- [X] T040 [P] [US2] E2E test for save/edit/rename/duplicate/delete/persist in `tests/e2e/loadouts.spec.ts` (SC-003)

### Implementation for User Story 2

- [X] T041 [US2] Loadouts API (list/create/get/put/delete) in `app/api/v1/loadouts/route.ts` and `app/api/v1/loadouts/[id]/route.ts` with server-side `lib/domain` validation before persist (FR-015, FR-005)
- [X] T042 [P] [US2] Duplicate endpoint in `app/api/v1/loadouts/[id]/duplicate/route.ts` (FR-016)
- [X] T043 [P] [US2] Loadouts collection UI (list/open/rename/delete) in `app/loadouts/page.tsx` (built inline; no `components/loadouts/` extraction)
- [X] T044 [US2] Add "Save"/"Save as" from the builder wired to the loadouts API in `app/build/page.tsx` (FR-015)

**Checkpoint**: US1 + US2 + US4 work independently; loadouts persist privately.

---

## Phase 6: User Story 3 - Share a loadout (Priority: P2)

**Goal**: Enable a revocable, read-only share link viewable without an account; signed-in
viewers can copy a shared build into their own collection.

**Independent Test**: Share a loadout, open the link logged-out (read-only), revoke it
(link stops resolving), and copy it from a second account.

### Tests for User Story 3 (write first — must FAIL) ⚠️

- [X] T045 [P] [US3] Integration tests for share create/resolve/revoke + copy in `tests/integration/shares.test.ts` (FR-018–021)
- [X] T046 [P] [US3] E2E test for read-only shared view + revoke + copy-to-own in `tests/e2e/share.spec.ts` (SC-004)

### Implementation for User Story 3

- [X] T047 [US3] Share API: `POST`/`DELETE /api/v1/loadouts/[id]/share` in `app/api/v1/loadouts/[id]/share/route.ts` (FR-018, FR-020)
- [X] T048 [US3] Public resolver `GET /api/v1/shares/[token]` via `get_shared_loadout` in `app/api/v1/shares/[token]/route.ts` (FR-019)
- [X] T049 [P] [US3] Copy endpoint `POST /api/v1/shares/[token]/copy` in `app/api/v1/shares/[token]/copy/route.ts` (FR-021)
- [X] T050 [P] [US3] Public read-only shared build page in `app/share/[token]/page.tsx` (FR-019)
- [X] T051 [US3] Share/revoke controls + copy action, built inline in `app/loadouts/page.tsx` (no `ShareControls.tsx` extraction) (FR-018, FR-020, FR-021)

**Checkpoint**: Sharing works end-to-end and is revocable; manager remains usable without it.

---

## Phase 7: User Story 5 - Browse & switch game titles (Priority: P3)

**Goal**: Select the active title; selectable gear/skills reflect only that title; builds
cannot mix titles. Launches with MH World; registry-driven so adding a title is data-only.

**Independent Test**: Switch the active title; confirm gear/skill lists change and no
cross-title mixing is possible.

### Tests for User Story 5 (write first — must FAIL) ⚠️

- [X] T052 [P] [US5] E2E test for title switching + cross-title isolation in `tests/e2e/titles.spec.ts` (FR-009)
- [X] T053 [P] [US5] Unit test asserting registry/loader isolation (adding a title = data only) in `tests/unit/registry.test.ts` (SC-007)

### Implementation for User Story 5

- [X] T054 [US5] Title selector UI wired to the active-title context in `components/app-shell/TitleSelector.tsx` (FR-009)
- [X] T055 [US5] Enforce title consistency in builder + on persist (reject cross-title selections) in `lib/domain/validate.ts` and `app/api/v1/loadouts/route.ts`

**Checkpoint**: All five user stories independently functional.

---

## Phase 8: Polish & Cross-Cutting Concerns

**Purpose**: Quality, correctness, and release-readiness across stories.

- [X] T056 [P] Handle stale/removed gear when opening a loadout after a data-version change (graceful notice) in `lib/data/stale.ts`, `app/build/page.tsx`, and `app/loadouts/page.tsx`
      - Pure detection/pruning in `lib/data/stale.ts`. Opening a build with vanished gear now clears just that gear, keeps the rest, and explains why; the loadouts list flags stale saves. Previously it rendered a blank picker beside an `UNKNOWN_ENTITY` validation error.
      - Exercised for real by the MHWorldData migration, which re-derived every entity id.
- [X] T057 [P] Performance check: verify instant (<100 ms) recompute on typical edits (SC-005) in `tests/unit/perf.test.ts`
      - Times `computeBuild` + `explainSkills` on a fully-equipped build against the real imported dataset (worst case). ~0.07 ms per recompute — 200 runs + the validity check complete in ~14 ms, far under the 100 ms bound.
- [X] T058 [P] Accessibility sweep (keyboard + axe) across build/save/share flows (SC-006)
- [ ] T059 Security/RLS review: confirm no cross-account access and shares are read-only + revocable (Principle IV)
      - RLS half done: found and fixed a hole where any signed-in user could read another user's private loadout by forging a `share_link` row and resolving it through the SECURITY DEFINER resolver (`supabase/migrations/0003_share_link_integrity.sql`). Now asserted by `tests/integration/{loadouts,shares,account}.test.ts`, which run the real migrations against PGlite.
      - Remaining: review of the auth flows themselves, which rides with T033.
- [X] T060 [P] Documentation: update `README.md` with setup + `import:mh-world` usage
      - New `README.md`: local-mode quick start, optional Supabase setup, `import:mh-world` (provenance/NOTICE), the PGlite RLS test harness, and project structure.
- [X] T061 Run `quickstart.md` validation scenarios end-to-end and confirm all suites green
      - All suites green: 106 Vitest (unit + integration) + 44 Playwright (incl. axe), tsc + lint clean. `quickstart.md` reconciled with the real tree (npm not pnpm, integration `.test.ts` filenames, local-mode-without-Supabase, T033 auth e2e flagged pending).

---

## Dependencies & Execution Order

### Phase Dependencies
- **Setup (P1)** → no dependencies.
- **Foundational (P2)** → depends on Setup; **blocks all user stories**.
- **User Stories (P3–P7)** → all depend on Foundational.
  - US1 (P1) has no dependency on other stories (pure calculator).
  - US4 (P1, auth) blocks the *persistence* parts of US2 and US3.
  - US2 (P2) depends on US4 (needs an account); builds on US1's builder.
  - US3 (P2) depends on US2 (shares a saved loadout) + US4.
  - US5 (P3) depends only on Foundational (registry/loader).
- **Polish (P8)** → after the desired stories are complete.

### Recommended completion order
Setup → Foundational → **US1 (MVP)** → US4 → US2 → US3 → US5 → Polish.

### Within Each User Story
- Tests written and FAILING before implementation (constitution Principle II).
- Domain/model → services/endpoints → UI/integration.

### Parallel Opportunities
- Setup: T002–T005, T007 in parallel.
- Foundational: T009/T010 in parallel; T012 (import test) in parallel; T017/T018 in parallel (distinct files).
- US1: T019–T023 (tests) in parallel; then T024–T026 (domain files) in parallel; T029–T031 (components) in parallel.
- Each story's `[P]` tests can run together; distinct component/endpoint files marked `[P]` can be built in parallel.

---

## Parallel Example: User Story 1

```bash
# 1) Write failing tests together:
Task: "Unit tests for skill aggregation in tests/unit/skills.test.ts"
Task: "Unit tests for set/group bonuses in tests/unit/bonuses.test.ts"
Task: "Unit tests for slot-fit/validation in tests/unit/validate.test.ts"
Task: "E2E+axe build flow in tests/e2e/build.spec.ts"
Task: "E2E gear search/filter in tests/e2e/search.spec.ts"

# 2) Then implement the pure domain files in parallel:
Task: "Implement lib/domain/skills.ts"
Task: "Implement lib/domain/bonuses.ts"
Task: "Implement lib/domain/validate.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1 only)
1. Setup → 2. Foundational → 3. US1 → **STOP & validate** the build calculator → demo.

### Incremental Delivery
Foundation → US1 (MVP demo) → US4 (accounts) → US2 (save) → US3 (share) → US5 (titles) →
Polish. Each story is an independently testable increment that doesn't break prior ones.

---

## Notes
- `[P]` = different files, no incomplete dependencies.
- Every functional requirement maps to at least one test (Principle II); verify tests fail first.
- Commit after each task or logical group.
- Stop at any checkpoint to validate a story independently.
- Total: 61 tasks (Setup 7, Foundational 11, US1 14, US4 6, US2 6, US3 7, US5 4, Polish 6).
