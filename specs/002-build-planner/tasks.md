---
description: "Task list for Build Target Planner (Feature 002)"
---

# Tasks: Build Target Planner

**Input**: Design documents from `/specs/002-build-planner/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/openapi.yaml

**Tests**: INCLUDED — the constitution makes test-first NON-NEGOTIABLE for domain
logic, and SC-001/SC-003 require matching known-correct fixtures. Domain tests are
written before their implementation and must fail first.

**Organization**: Grouped by user story (priority order) so each is independently
implementable and testable. MVP = US1 + US2.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependency on incomplete tasks)
- **[Story]**: US1–US6, mapping to spec.md user stories
- File paths are exact; `<version>` = the imported bundle version dir (e.g. `mhwd-be73622`)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Planner-specific scaffolding. No new runtime dependencies (reuses the 001 stack).

- [X] T001 [P] Author the planner JSON Schema (items, recipes with steps, item sources, quests, monsters, provenance) in `data/schema/planner.schema.json` (FR-014)
- [X] T002 [P] Define planner domain + data types (`Item`, `Recipe`, `RecipeStep`, `ItemSource`, `Quest`, `Monster`, `Goal`, `Progress`) in `lib/domain/planner/types.ts` (data-model.md)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The import pipeline, the read-only bundle + loader, and the goal store — every user story reads planner data or persists goals.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [X] T003 Test (write first — MUST FAIL): planner import output is schema-valid AND referentially coherent (every recipe material, source item, quest, and monster ref resolves; no duplicate ids) in `tests/integration/planner-import.test.ts` (FR-014, FR-015, Principle III)
- [X] T004 Implement the offline planner import — fetch `armor_craft_ext`, `weapon_craft`, `charm_craft`, `item_base`, `monster_rewards`, `reward_conditions_base`, `location_items`, `quest_base`, `quest_rewards`, `quest_monsters`; transform → recipes (weapon upgrade chains via `previous_en`, Create+Upgrade), items, ordered item-sources, quests; Ajv-validate + integrity pass — in `scripts/import-data/planner.ts` (FR-004–FR-009, FR-014)
- [X] T005 Wire the planner import into `npm run import:mh-world`, scoped to gear-reachable data (research D1); generate the committed `data/mh-world/<version>/planner.json` + provenance stamp + a generated `data/mh-world/planner-current.ts` pointer (FR-014, FR-016)
- [X] T006 [P] Read-only, per-title planner loader that is dynamically imported (code-split) so it loads only under `/plan`, in `lib/data/planner.ts` (FR-014, FR-016, SC-007)
- [X] T007 [P] Supabase migration: `goal` table (`owner_id`, `title_id`, `data_version`, `name`, `selection` jsonb, `collected` jsonb, `crafted` jsonb, `hunter_rank`) + owner-scoped RLS policies + `updated_at` trigger in `supabase/migrations/0004_goals.sql` (FR-013)
- [X] T008 [P] Add a `/plan` nav entry + route skeleton that lazy-loads the planner bundle only here (keeps the loadout manager unaffected) in `app/plan/page.tsx` and the app shell (FR-016, SC-007)

**Checkpoint**: Planner data importable, validated, loadable; goal storage exists — user stories can begin.

---

## Phase 3: User Story 1 — Set a build as a target goal (Priority: P1) 🎯 MVP

**Goal**: Create, view, rename, and delete private goals — from a saved loadout, a shared build, or a directly-assembled target — as an independent snapshot.

**Independent Test**: Create a goal from a saved loadout, reopen the planner later, and confirm the goal persists with the exact target gear; editing the source loadout does not change it.

### Tests for User Story 1 ⚠️ (write first)

- [X] T009 [P] [US1] Integration test: goal create/list/get/rename/delete + RLS owner-scoping (a second account cannot see or touch the first's goals) against PGlite in `tests/integration/goals.test.ts` (FR-001, FR-003, FR-013)
- [X] T010 [P] [US1] Unit test: a goal snapshot is independent of later source-loadout edits, and explicit re-sync overwrites the snapshot, in `tests/unit/goal-snapshot.test.ts` (FR-002)
- [X] T011 [P] [US1] E2E: create a goal from a saved loadout, from a shared build, and by assembling a target directly; it persists across reload, in `tests/e2e/plan-goal.spec.ts` (US1 scenarios 1–3)

### Implementation for User Story 1

- [X] T012 [P] [US1] Goal input parse/validate — title present, `selection` validated against the title's gear (reuse `lib/domain` validation) — in `lib/server/goal-input.ts` (FR-001, FR-002)
- [X] T013 [P] [US1] Browser-local goal store (create/list/get/update/delete, snapshot semantics) in `lib/local/goal-store.ts`, mirroring `lib/local/store.ts` (FR-001–003, local mode)
- [X] T014 [US1] Goals API: `GET` list / `POST` create (from `fromLoadoutId`, `fromShareToken`, or direct `selection`) in `app/api/v1/goals/route.ts` (FR-001, FR-002)
- [X] T015 [US1] Goal API: `GET` / `PUT` (rename + explicit re-sync) / `DELETE` in `app/api/v1/goals/[id]/route.ts` (FR-002, FR-003)
- [X] T016 [P] [US1] "Set as goal" action from the builder, the loadouts list, and the shared-build view in `app/build/page.tsx`, `app/loadouts/page.tsx`, `app/share/[token]/page.tsx` (FR-001, FR-017 loadout→goal)
- [X] T017 [US1] Goals collection UI: list / create / rename / delete + "assemble a target directly" entry in `app/plan/page.tsx` and `components/planner/GoalList.tsx` (FR-003, US1 scenario 3)

**Checkpoint**: Goals can be created from any source and managed privately — independently testable.

---

## Phase 4: User Story 2 — See the materials needed (Priority: P1) 🎯 completes MVP

**Goal**: Per craftable piece, show materials + quantities + forge/upgrade cost; show a deduplicated grand total summed across pieces and upgrade steps; show non-craftable pieces by acquisition method.

**Independent Test**: Open a goal whose pieces have known recipes; the per-piece and aggregated totals match hand-verified values, including shared materials summed across pieces and upgrade steps.

### Tests for User Story 2 ⚠️ (write first)

- [ ] T018 [P] [US2] Unit test: per-piece materials and the aggregated deduplicated total, summed across an upgrade chain and shared across pieces, against a hand-verified fixture, in `tests/unit/planner-requirements.test.ts` (FR-004, FR-005, SC-001, SC-003)
- [ ] T019 [P] [US2] Unit test: a non-craftable piece yields its acquisition method (or a surfaced gap), not an empty recipe, in `tests/unit/planner-requirements.test.ts` (FR-006, FR-015)
- [ ] T020 [P] [US2] E2E: open a goal and see per-piece materials + the grand-total list in `tests/e2e/plan-materials.spec.ts` (US2)

### Implementation for User Story 2

- [ ] T021 [US2] Implement requirements aggregation — walk each piece's craft chain (armor/charm one step; weapon `previous_en` Create+Upgrade), sum and dedupe across the whole goal — in `lib/domain/planner/requirements.ts` (FR-004, FR-005)
- [ ] T022 [US2] Represent non-craftable pieces by acquisition method / surfaced gap in `lib/domain/planner/requirements.ts` (FR-006, FR-015)
- [ ] T023 [US2] Goal detail page + materials table (per-piece and aggregated, with costs) in `app/plan/[goalId]/page.tsx` and `components/planner/MaterialsTable.tsx` (FR-004, FR-005)

**Checkpoint**: MVP — a build becomes a full materials plan. Stop and validate US1 + US2.

---

## Phase 5: User Story 3 — See where to get each material (Priority: P2)

**Goal**: For each material, show its source(s): monster + method + rank, gathering location, or quest reward — with the most accessible option flagged.

**Independent Test**: For a goal with materials that have known sources, each shows its correct monster/method or location, and multi-source materials list all options with the most accessible indicated.

### Tests for User Story 3 ⚠️ (write first)

- [ ] T024 [P] [US3] Unit test: source resolution and most-accessible ordering (rank LR<HR<MR, then chance desc), across monster / gather / quest kinds, in `tests/unit/planner-sources.test.ts` (FR-007, FR-008)

### Implementation for User Story 3

- [ ] T025 [US3] Implement source resolution + ordering in `lib/domain/planner/sources.ts` (FR-007, FR-008)
- [ ] T026 [US3] Per-material source display (monster + method + rank + %, gather location, recommended-source flag) in `components/planner/MaterialSources.tsx`, wired into the goal detail page (FR-007, FR-008)

**Checkpoint**: Every material shows where to get it.

---

## Phase 6: User Story 4 — See rank and quest unlock requirements (Priority: P2)

**Goal**: Show each piece's / source's required rank and unlock context; flag elements gated above the player's self-reported rank as locked; surface the forge-unlock-quest gap honestly.

**Independent Test**: For a goal with gated pieces, each shows the correct required rank and the material-source quests; set a low self-reported rank and higher-rank elements are flagged locked.

### Tests for User Story 4 ⚠️ (write first)

- [ ] T027 [P] [US4] Unit test: required-rank per piece/source, locked flags vs a self-reported hunter rank, and the forge-unlock gap surfaced (material-source quests shown instead), in `tests/unit/planner-gating.test.ts` (FR-009, FR-010, FR-015)

### Implementation for User Story 4

- [ ] T028 [US4] Implement gating — required rank per piece/source, locked vs `hunter_rank`, and gap markers where forge-unlock data is absent (research D3) — in `lib/domain/planner/gating.ts` (FR-009, FR-010, FR-015)
- [ ] T029 [US4] Self-reported hunter-rank input + locked/unlock indicators in `components/planner/Gating.tsx`, wired into the goal detail page (FR-009, FR-010)

**Checkpoint**: The player can see what's reachable now and what's gated.

---

## Phase 7: User Story 5 — Track acquisition progress (Priority: P2)

**Goal**: Mark materials collected and pieces crafted; see remaining requirements and completion; persist across sessions.

**Independent Test**: Mark some materials collected, reopen later, confirm state persisted and remaining/total counts updated; a piece with all materials collected shows ready-to-craft.

### Tests for User Story 5 ⚠️ (write first)

- [ ] T030 [P] [US5] Unit test: remaining + overall completion from `collected`/`crafted`; a piece is ready-to-craft when its materials are complete, in `tests/unit/planner-progress.test.ts` (FR-012)
- [ ] T031 [P] [US5] Integration test: progress PATCH persists, is owner-scoped, and survives reopen across many update/reopen cycles (SC-004) in `tests/integration/goal-progress.test.ts` (FR-012, FR-013)

### Implementation for User Story 5

- [ ] T032 [US5] Implement progress computation (remaining, completion, ready-to-craft) in `lib/domain/planner/progress.ts` (FR-012)
- [ ] T033 [US5] Progress API: `PATCH` collected / crafted / hunter-rank in `app/api/v1/goals/[id]/progress/route.ts` (FR-012)
- [ ] T034 [P] [US5] Progress persistence in the local goal store in `lib/local/goal-store.ts` (FR-012, FR-013, local mode)
- [ ] T035 [US5] Checklist UI — mark materials collected / pieces crafted + a completion meter — in `components/planner/Checklist.tsx`, wired into the goal detail page (FR-012)

**Checkpoint**: The plan is a working, persistent checklist.

---

## Phase 8: User Story 6 — Progression path and blockers (Priority: P3)

**Goal**: Present an ordered path of quests/ranks toward the goal and highlight current blockers and the next actionable step.

**Independent Test**: For a goal with multiple gated elements, the planner surfaces an ordered set of unlock steps and highlights which are currently blocking.

### Tests for User Story 6 ⚠️ (write first)

- [ ] T036 [P] [US6] Unit test: ordered progression path (by rank then stars) and next-step / blocker highlighting given the player's progress, in `tests/unit/planner-progression.test.ts` (FR-011)

### Implementation for User Story 6

- [ ] T037 [US6] Implement progression ordering + blocker detection in `lib/domain/planner/gating.ts` (FR-011)
- [ ] T038 [US6] Progression path UI (ordered steps, next actionable, current blockers) in `components/planner/ProgressionPath.tsx`, wired into the goal detail page (FR-011)
- [ ] T039 [P] [US6] E2E: progression path + gating shown end-to-end for a gated goal in `tests/e2e/plan-progression.spec.ts` (US6)

**Checkpoint**: All six stories independently functional.

---

## Phase 9: Polish & Cross-Cutting Concerns

- [ ] T040 Goal → loadout conversion: `POST /api/v1/loadouts/from-goal/[id]` + a "save as loadout" action on a goal in `app/api/v1/loadouts/from-goal/[id]/route.ts` and `components/planner/` (FR-017)
- [ ] T041 Include goals in account export and account-delete cascade; extend `app/api/v1/account/route.ts` and assert in `tests/integration/account.test.ts` (FR-013, Principle IV)
- [ ] T042 [P] Optionality guard: assert the builder route does not import the planner bundle (code-split) — a build-graph / module-boundary check in `tests/e2e/` or a unit assertion (FR-016, SC-007)
- [ ] T043 [P] Accessibility sweep (keyboard + axe) across the planner flows (goals list, goal detail, checklist) in `tests/e2e/` (WCAG 2.1 AA)
- [ ] T044 [P] Stale-goal handling: a goal saved against an older `data_version` whose gear/materials changed shows a graceful notice (reuse the `lib/data/stale` pattern) in `lib/data/planner.ts` + `app/plan/[goalId]/page.tsx` (FR-015, edge cases)
- [ ] T045 Data-gap surfacing pass: materials with no source and non-craftable pieces without acquisition get clear UI indicators, not empty rows, in `components/planner/` (FR-015)
- [ ] T046 [P] Docs: extend `README.md` + this feature's `quickstart.md` with the planner, `import:mh-world` planner output, and `/plan` usage
- [ ] T047 Run `quickstart.md` validation scenarios end-to-end and confirm all suites green (unit + integration + e2e/a11y)
- [ ] T048 [P] Performance check: requirements/sources/gating recompute for a full goal stays < 100 ms in `tests/unit/planner-perf.test.ts` (SC-002)

---

## Dependencies & Execution Order

### Phase dependencies

- **Setup (Phase 1)**: no dependencies.
- **Foundational (Phase 2)**: depends on Setup — **blocks all user stories** (they read planner data / persist goals).
- **User Stories (Phase 3–8)**: depend on Foundational. US1 first (goals exist); US2–US6 build on a goal but their domain cores are independently unit-testable via fixtures.
- **Polish (Phase 9)**: depends on the relevant stories being complete.

### User-story dependencies

- **US1 (P1)**: after Foundational. No dependency on other stories.
- **US2 (P1)**: needs a goal (US1) for the UI; the requirements domain (T021) is independently testable with fixtures.
- **US3 (P2)**: needs materials (US2 requirements) for context; the sources domain is independently testable.
- **US4 (P2)**: needs pieces/sources (US2/US3) for context; the gating domain is independently testable.
- **US5 (P2)**: needs requirements (US2) to compute remaining; independently testable domain + API.
- **US6 (P3)**: needs gating (US4) quests; independently testable ordering domain.

### Within each story

- Tests written first and must fail before implementation.
- Domain (pure) before UI. Models/types (Phase 1) before services. Services before endpoints.

### Parallel opportunities

- Setup: T001, T002 in parallel.
- Foundational: T006, T007, T008 in parallel after T004/T005 (T003→T004→T005 are sequential; the loader, migration, and route skeleton are independent).
- Per story: all `[P]` test tasks in parallel; the four domain modules (requirements/sources/gating/progress) live in different files and can be built in parallel once their tests exist.

---

## Parallel Example: User Story 1

```bash
# Tests first (parallel):
Task: "Integration test: goal CRUD + RLS in tests/integration/goals.test.ts"       # T009
Task: "Unit test: goal snapshot independence in tests/unit/goal-snapshot.test.ts"   # T010
Task: "E2E: create goal from loadout/share/direct in tests/e2e/plan-goal.spec.ts"   # T011

# Then independent implementation files (parallel):
Task: "Goal input validation in lib/server/goal-input.ts"                            # T012
Task: "Local goal store in lib/local/goal-store.ts"                                  # T013
```

---

## Implementation Strategy

### MVP first (US1 + US2)

1. Phase 1 Setup → Phase 2 Foundational (import + bundle + loader + goal table).
2. Phase 3 US1 (create/manage goals) → validate independently.
3. Phase 4 US2 (materials + aggregation) → **STOP and validate the MVP**: a build becomes a full, correct materials plan.

### Incremental delivery

US3 (sources) → US4 (gating) → US5 (progress) → US6 (progression path), each an independently testable, shippable increment. Polish (Phase 9) folds in goal↔loadout conversion (FR-017), account export/delete, the optionality guard (SC-007), stale-goal handling, and the docs/perf/quickstart pass.

---

## Notes

- `[P]` = different files, no incomplete-task dependency.
- Domain modules in `lib/domain/planner/` are pure and title-agnostic (Principle V); every FR maps to a test (Principle II).
- Planner reference data is read-only, versioned, provenance-stamped, and code-split (Principles III, FR-016).
- Commit after each task or logical group; verify domain tests fail before implementing.
