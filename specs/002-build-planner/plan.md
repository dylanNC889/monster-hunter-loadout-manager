# Implementation Plan: Build Target Planner

**Branch**: `002-build-planner` | **Date**: 2026-07-17 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/002-build-planner/spec.md`

## Summary

An **optional, independent** companion to the loadout manager (Feature 001). A
player marks a build as a *goal*, and the planner computes what it takes to make
it: per-piece and aggregated **materials** (summed across upgrade trees), **where**
each material comes from (monster + method, gathering location, or quest reward,
with rank), the **rank/quest gating**, and a persistent **acquisition checklist**.

The planner reuses 001's stack unchanged: a **pure `lib/domain` correctness core**
(built test-first) computes requirements/sources/gating from **read-only, versioned,
per-title bundled JSON**; **Next.js** serves it; **Supabase + RLS** (or browser-local
storage) persists goals and progress privately. Planner reference data is a
**separate, code-split bundle** so the loadout manager never loads it — satisfying
the optionality requirement (FR-016, SC-007).

A data-join spike against MHWorldData (pinned commit `be73622`) confirmed feasibility
before planning — see [research.md](./research.md): recipes/materials/sources/quests
all join by English name; armor recipes cover 100% of pieces, weapons 71% (the rest
are non-craftable Kjárr/Safi/event → FR-006), charms 98%; all 907 recipe materials
resolve to items; 93% of materials have a source; weapon upgrade trees aggregate
via `previous_en`. The one confirmed gap — no explicit forge-unlock-quest mapping —
is handled by rank gating plus material-source quests, with the gap surfaced (FR-015).

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 20+ (same toolchain as 001).

**Primary Dependencies**: Next.js (App Router, React), Supabase
(`@supabase/supabase-js` + Auth + Postgres + RLS). Dev/test: Vitest, Playwright +
axe-core, PGlite (in-process Postgres for RLS integration tests), Ajv (schema
validation in the import pipeline), tsx (import script runner). **No new runtime
dependencies** — the planner is built entirely on the 001 stack.

**Storage**:
- Planner reference data (recipes, items, sources, quests): **read-only versioned
  static JSON**, bundled per title under `data/<title>/<version>/planner.json`,
  code-split so it loads only on the planner route.
- User data (goals + progress): **PostgreSQL** (Supabase, RLS) when signed in;
  **browser localStorage** in local mode — mirroring 001's dual persistence.

**Testing**: Vitest unit tests for the planner domain core (requirements
aggregation, source resolution, gating, progress) and the import transform; Vitest
integration tests for goal/progress RLS via PGlite; Playwright + axe for the planner
user journeys and accessibility.

**Target Platform**: Modern evergreen browsers, responsive desktop + mobile; Node
runtime for the server/API.

**Project Type**: Web application — extends the single full-stack Next.js project;
adds a `/plan` route section and `/api/v1/goals*` endpoints.

**Performance Goals**: Requirements/sources/gating recompute is **instant (< 100 ms)**
for a goal, computed client-side from bundled data (no round-trip) — same bar as
001's build recompute (SC-002 "under 2 minutes" to a full plan is comfortably met).

**Constraints**: WCAG 2.1 AA on the planner flows (view goal, materials, sources,
checklist); planner data read-only, versioned, provenance-stamped, isolated per
title; goals/progress private-by-default via RLS; the loadout manager MUST remain
fully usable and MUST NOT load planner data if no goal is used (FR-016, SC-007);
missing recipe/source/unlock data is surfaced, never faked (FR-015).

**Scale/Scope**: Personal/private scale (tens of users). Feature scope: 6 user
stories, 17 functional requirements. One title (MH World) at launch on the same
multi-game-ready data model. Planner reference data is scoped to gear-reachable
materials/sources/quests (see research.md), not the full item/monster/quest catalog.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan complies | Status |
|-----------|------------------------|--------|
| I. Spec-Driven Development | Plan traces to spec FR/SC ids; design artifacts reference requirement ids; the join spike is recorded in research.md before any code. | ✅ Pass |
| II. Test-First Quality | The planner's correctness core — material aggregation across upgrade trees (FR-005), source resolution (FR-007/008), rank gating (FR-009/010), progress math (FR-012) — is a pure `lib/domain/planner` module built test-first with known-correct fixtures (SC-001, SC-003). Every FR maps to a test; E2E covers each story. | ✅ Pass |
| III. Game-Data Integrity | Planner data is read-only versioned bundled JSON, validated against a new `data/schema/planner.schema.json` + a referential-integrity pass, stamped with the same MHWorldData commit/provenance (FR-014); goals reference gear/materials by stable ids. Missing data surfaced, not faked (FR-015). | ✅ Pass |
| IV. User Data Ownership & Privacy | Goals + progress private-by-default: owner-scoped RLS (cloud) or browser-local; goals included in 001's account export + delete-cascade (FR-013). No new PII. | ✅ Pass |
| V. Simplicity & Multi-Game Extensibility | No new dependencies; reuses 001's domain/data/db patterns. Planner data isolated per title; adding a title = supply its planner data only (SC-006). Pure core is title-agnostic. Bundle scoped + code-split to avoid weighing down the manager (Principle V, FR-016). | ✅ Pass |

**Technology & Data Standards**: web app ✅; WCAG 2.1 AA on planner flows ✅;
versioned API (`/api/v1/goals*`, OpenAPI in `contracts/`) ✅; per-title isolated data
✅; secrets git-ignored ✅.

**Result**: No violations. Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/002-build-planner/
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 — decisions, the data-join spike, alternatives
├── data-model.md        # Phase 1 — read-only planner data model + goal/progress tables + RLS
├── quickstart.md        # Phase 1 — setup + validation scenarios (map to US1–US6)
├── contracts/
│   └── openapi.yaml     # Phase 1 — /api/v1/goals* contract
├── checklists/
│   └── requirements.md  # Spec quality checklist (from /speckit-specify)
└── tasks.md             # Phase 2 output (/speckit-tasks — NOT created here)
```

### Source Code (repository root) — additions to the 001 layout

```text
app/
├── plan/                     # planner section (US1–US6) — CODE-SPLIT from the builder
│   ├── page.tsx              #   goals list (create/rename/delete)
│   └── [goalId]/page.tsx     #   goal detail: materials, sources, gating, checklist
└── api/v1/
    └── goals/                # goals CRUD + progress (cloud mode)
        ├── route.ts          #   GET list / POST create (from loadout, share, or direct)
        └── [id]/
            ├── route.ts      #   GET / PUT / DELETE one goal
            └── progress/route.ts  # PATCH collected/crafted/hunter-rank

components/planner/           # accessible planner UI (materials table, source list, checklist)

lib/
├── domain/planner/           # PURE, title-agnostic core (test-first):
│   ├── requirements.ts       #   per-piece + aggregated materials, upgrade-tree summed (FR-004/005)
│   ├── sources.ts            #   material→sources, sorted most-accessible-first (FR-007/008)
│   ├── gating.ts             #   rank gating vs self-reported rank; progression order (FR-009/010/011)
│   ├── progress.ts           #   remaining/complete from collected/crafted (FR-012)
│   └── types.ts              #   planner data + goal types
├── data/planner.ts           # read-only loader for the code-split planner bundle (per title)
└── local/goal-store.ts       # browser-local goals+progress (local mode), mirrors local/store.ts

data/
├── schema/planner.schema.json          # NEW schema for the planner bundle (Ajv-validated)
└── mh-world/<version>/planner.json     # NEW code-split bundle: recipes, items, sources, quests

scripts/import-data/          # EXTENDED: emit planner.json alongside gamedata.json
                              #   (fetch recipe/item/reward/quest/location CSVs → transform → validate)

supabase/migrations/
└── 0004_goals.sql            # NEW: goal table + owner-scoped RLS; account export/delete includes goals

tests/
├── unit/                     # planner requirements/sources/gating/progress + import transform (SC-001/003)
├── integration/              # goal RLS via PGlite; account export/delete includes goals
└── e2e/                      # Playwright + axe — US1–US6 planner journeys
```

**Structure Decision**: Extend the single full-stack Next.js project rather than add
a service — the planner shares the domain/data/db patterns and the personal scale
does not justify a second deployable. The planner's correctness lives in a **pure
`lib/domain/planner`** module (no framework/DB), unit-tested against known-correct
fixtures, exactly like 001's build core. Planner reference data is a **separate
per-title bundle** (`planner.json`) loaded only on the `/plan` route, keeping the
loadout manager independent and unweighted (FR-016, SC-007). Adding a title remains
data-only (Principle V, SC-006).

## Complexity Tracking

> No constitution violations. No entries required.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |

## Phase Outputs

- **Phase 0** → [research.md](./research.md) — the MHWorldData join spike and eight
  design decisions; no remaining NEEDS CLARIFICATION.
- **Phase 1** → [data-model.md](./data-model.md), [contracts/openapi.yaml](./contracts/openapi.yaml),
  [quickstart.md](./quickstart.md); agent context (`CLAUDE.md`) updated to reference this plan.

## Post-Design Constitution Re-Check

Re-evaluated after Phase 1: planner reference data stays read-only, versioned, and
provenance-stamped, referenced by stable ids (III); goal/progress RLS is owner-scoped
and private-by-default with export/delete via 001's account flow (IV); the API is
versioned with an OpenAPI contract (Standards); the planner core is framework/DB-free
and title-agnostic, and the bundle is code-split so the manager is unaffected (II, V,
FR-016). **No new violations introduced.**

## Next Step

Run `/speckit-tasks` to generate the ordered, test-first task breakdown from this
plan and the Phase 1 design artifacts.
