# Quickstart & Validation Guide: Build Target Planner

**Feature**: 002-build-planner

A run/validation guide, not implementation detail. See [plan.md](./plan.md),
[data-model.md](./data-model.md), [research.md](./research.md), and
[contracts/openapi.yaml](./contracts/openapi.yaml).

## Prerequisites
- Feature 001 running (see `README.md`). Node 20+, npm, a modern browser.
- (Optional, for cloud goals + cross-device progress) a configured Supabase project.

## Setup
1. `npm install` (no new runtime dependencies).
2. Generate the planner reference bundle (extends the existing import):
   `npm run import:mh-world`
   - Additionally writes `data/mh-world/<version>/planner.json` (recipes, items,
     sources, quests) + updates `provenance.json`.
   - Fails if the planner JSON Schema **or** referential-integrity checks fail
     (Game-Data Integrity gate).
3. `npm run dev` → open http://localhost:3000. The planner lives at `/plan`.
   - **Local mode works with no backend**: goals + progress persist in the browser.
4. (Optional cloud) apply `supabase/migrations/0004_goals.sql` for the `goal` table +
   owner-scoped RLS.

## Test commands
- Planner domain + import transform: `npm run test:unit`
- Goal RLS + account export/delete-includes-goals (PGlite, no Docker): `npm run test:integration`
- Planner journeys + a11y: `npm run test:e2e`
- All Vitest: `npm test`

## Validation scenarios (map to spec user stories)

### US1 — Set a build as a goal (P1)
1. From a saved loadout, mark it as a goal → **expect** a goal capturing that build's
   gear for its title (FR-001, FR-002).
2. Edit the source loadout → **expect** the goal is unchanged (snapshot); re-sync
   explicitly → **expect** the goal updates (FR-002).
3. Assemble a target directly in the planner and save it as a goal, without using the
   loadout save flow (FR-001, US1 scenario 3).
- **Automated**: `tests/integration` (goal create + RLS), `tests/e2e/plan-goal.spec.ts`.

### US2 — Materials needed (P1)
1. Open a goal with known recipes → **expect** each craftable piece lists materials,
   quantities, and forge/upgrade cost (FR-004).
2. **Expect** the aggregated total sums shared materials across pieces **and** upgrade
   steps, deduplicated (FR-005) — verified against a hand-computed fixture (SC-003).
3. A non-craftable piece (e.g. a Kjárr weapon) → **expect** its acquisition method, not
   an empty recipe (FR-006).
- **Automated**: `tests/unit/planner-requirements.test.ts` (SC-001, SC-003).

### US3 — Where to get each material (P2)
1. A monster material → **expect** the source monster + method (carve/break/capture/
   reward) and rank (FR-007).
2. A multi-source material → **expect** all sources listed, lowest-rank/most-accessible
   flagged (FR-008).
3. A gathered material → **expect** its location/condition (FR-007).
- **Automated**: `tests/unit/planner-sources.test.ts`.

### US4 — Rank & quest unlocks (P2)
1. A craftable piece → **expect** its required rank shown; **expect** the forge-unlock
   *quest* marked as an unavailable data point where MHWorldData lacks it (FR-015),
   with material-source quests shown instead (FR-009, research D3).
2. Set a self-reported hunter rank below the goal's rank → **expect** higher-rank
   elements flagged **locked** (FR-010).
- **Automated**: `tests/unit/planner-gating.test.ts`, `tests/e2e/plan-gating.spec.ts`.

### US5 — Track progress (P2)
1. Mark materials collected / pieces crafted → **expect** remaining + completion update
   (FR-012).
2. Reopen later → **expect** progress preserved (FR-013); across 100 update/reopen
   cycles with zero loss (SC-004).
3. All materials for a piece collected → **expect** it shown ready-to-craft (FR-012).
- **Automated**: `tests/unit/planner-progress.test.ts`, `tests/integration` (persistence).

### US6 — Progression path & blockers (P3)
1. A goal with several gated elements → **expect** an ordered set of quests/ranks toward
   it, with current blockers and the next step highlighted (FR-011).
- **Automated**: `tests/e2e/plan-progression.spec.ts`.

### Optionality (SC-007, FR-016)
1. Complete the entire loadout-manager experience (build → save → share) without ever
   opening `/plan` → **expect** no planner data loaded (the bundle is code-split).
- **Automated**: assert the builder route does not import `planner.json`.

## Definition of done
- All `npm test` + `npm run test:e2e` suites green (unit + integration + e2e/a11y).
- Every FR has ≥1 asserting test (Principle II); the requirements/sources/gating core
  matches hand-verified fixtures 100% (SC-001, SC-003).
- `import:mh-world` produces a schema-valid, referentially-clean `planner.json` with
  provenance (Principle III, FR-014).
- Goals private + owner-scoped (RLS), included in account export/delete (Principle IV).
- The loadout manager runs unchanged with the planner untouched (SC-007, FR-016).
