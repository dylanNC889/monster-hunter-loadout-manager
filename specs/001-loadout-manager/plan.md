# Implementation Plan: Monster Hunter Loadout Manager

**Branch**: `001-loadout-manager` | **Date**: 2026-07-02 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-loadout-manager/spec.md`

## Summary

A personal-scale web app to build, validate, save, and share Monster Hunter
loadouts. v1 launches with **Monster Hunter World** data on a multi-game-ready
schema. Correctness of skill aggregation, set/group bonuses, and decoration-slot
fitting is the core value and is implemented as a **pure, framework-agnostic
TypeScript domain module** developed test-first. The app is a single **Next.js
(React + TypeScript)** full-stack project; **Supabase** provides managed
Postgres + managed auth (email/password + social) + row-level security for
privacy-by-default. Game data is a **read-only, versioned, provenance-stamped
static JSON asset** generated offline from an established open community dataset and
validated against a JSON Schema. This stack is deliberately minimal to match the
personal/friends audience and the constitution's simplicity principle.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 20 LTS

**Primary Dependencies**: Next.js (App Router, React 18), Supabase
(`@supabase/supabase-js` + Auth + Postgres + RLS), Zod (runtime validation & data
schema enforcement), Radix UI primitives (accessible components), TanStack Query
(server-state on the client). Dev/test: Vitest, Playwright + axe-core, Supabase CLI
(typed DB schema generation), Ajv (JSON Schema validation of game data in the import
pipeline).

**Storage**:
- User data (accounts, loadouts, share links, progress): **PostgreSQL** (Supabase
  managed) with row-level security.
- Game reference data: **read-only versioned static JSON** bundled with the app
  (`data/<title>/<version>/`), never written at runtime.

**Testing**: Vitest for unit (domain logic — the correctness core) and integration
tests; Playwright (+ axe-core) for end-to-end journeys and accessibility checks on
primary flows.

**Target Platform**: Modern evergreen browsers, responsive for desktop and mobile
viewports; server runs on a Node runtime (managed platform such as Vercel, or a
single small node — see research.md).

**Project Type**: Web application (single full-stack Next.js project with a
versioned REST API under `/api/v1`).

**Performance Goals**: Build recalculation feels instant — target < 100 ms perceived
for any single loadout change (achieved client-side via pure domain functions; no
round-trip). Standard responsive page interactions at personal scale.

**Constraints**: WCAG 2.1 AA on primary flows (browse, build, save, share); game
data read-only, versioned, and provenance-stamped; privacy-by-default via RLS; no
raw passwords stored (delegated to managed auth); versioned API contract.

**Scale/Scope**: Personal/private — the owner plus invited friends, order of tens of
users and low-tens concurrent sessions; no horizontal scaling required. Feature
scope: 5 user stories, 21 functional requirements; single title (MH World) at launch
on a multi-game-ready data model.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan complies | Status |
|-----------|------------------------|--------|
| I. Spec-Driven Development | Plan traces directly to spec FRs/SCs; design artifacts reference requirement IDs; scope changes go back to the spec. | ✅ Pass |
| II. Test-First Quality | Domain logic (skills, set bonuses, slot-fit, validation) is a pure module built test-first with Vitest; every FR maps to a test; Playwright E2E covers each user story. Enforced in `/speckit-tasks` ordering (tests precede implementation). | ✅ Pass |
| III. Game-Data Integrity | Game data is read-only versioned static JSON, validated against a published JSON Schema in the import pipeline, stamped with title/version/provenance (FR-008); loadouts reference entities by stable IDs. | ✅ Pass |
| IV. User Data Ownership & Privacy | Private-by-default via Postgres RLS scoped to `auth.uid()`; managed auth (no raw passwords); minimal PII; export & delete supported (FR-014). Sharing is explicit/opt-in and revocable. | ✅ Pass |
| V. Simplicity & Multi-Game Extensibility | Single full-stack app + one managed backend provider (Supabase) — minimal moving parts for a personal-scale app. Game variance isolated behind a per-title data folder + a title-loader/adapter; core calc is title-agnostic. | ✅ Pass |

**Technology & Data Standards**: web app ✅, WCAG 2.1 AA target ✅, versioned API
contract (`/api/v1`, OpenAPI in `contracts/`) ✅, per-title isolated data ✅,
secrets git-ignored (env vars, `.env*` ignored) ✅.

**Result**: No violations. Complexity Tracking is empty (see below).

## Project Structure

### Documentation (this feature)

```text
specs/001-loadout-manager/
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 output — decisions + rationale + alternatives
├── data-model.md        # Phase 1 output — DB tables + RLS + read-only game-data model
├── quickstart.md        # Phase 1 output — setup + validation scenarios
├── contracts/
│   └── openapi.yaml     # Phase 1 output — versioned REST API v1 contract
├── checklists/
│   └── requirements.md  # Spec quality checklist (from /speckit-specify)
└── tasks.md             # Phase 2 output (/speckit-tasks — NOT created here)
```

### Source Code (repository root)

```text
app/                          # Next.js App Router
├── (marketing)/              # public landing
├── build/                    # loadout builder (US1) — client-interactive
├── loadouts/                 # saved collection: list/edit (US2)
├── share/[token]/            # public read-only shared build (US3)
├── auth/                     # sign-in / sign-up / callback (US4)
└── api/v1/                   # versioned REST API route handlers
    ├── loadouts/
    ├── shares/
    └── account/              # export / delete (FR-014)

middleware.ts                 # Next.js route guard for protected pages (US4)
components/                   # accessible UI (Radix-based) — builder, gear pickers, skill panel
lib/
├── domain/                   # PURE, title-agnostic core (test-first): skills, set-bonus,
│                             #   slot-fit, build validation. No framework/DB imports.
├── data/                     # game-data loader + per-title adapter/registry (read-only)
├── db/                       # Supabase server/client, typed queries, RLS-aware access
└── auth/                     # session helpers

data/                         # bundled, versioned, read-only game reference data
├── schema/                   # JSON Schema for game data (Ajv-validated in pipeline)
└── mh-world/<data-version>/  # imported+transformed MH World data (weapons, armor, ...)

scripts/
└── import-data/              # offline: fetch → transform → validate → write data/ (+ provenance)

supabase/
└── migrations/               # SQL schema + RLS policies

tests/
├── unit/                     # Vitest — domain logic (the correctness core, SC-001)
├── integration/              # Vitest — API + DB (RLS scoping, persistence)
└── e2e/                      # Playwright + axe — user journeys US1–US5, a11y (SC-006)
```

**Structure Decision**: Single full-stack **Next.js** project (the plan template's
"web application" shape, unified rather than split frontend/backend because the
personal scale does not justify two deployables). The **`lib/domain`** module is the
architectural centerpiece — pure functions with no framework or DB dependencies —
so correctness is unit-testable in isolation and reused identically on client and
server. Game-title variance is isolated in **`data/<title>/`** plus a loader in
**`lib/data`**, so adding a title is data + registration only (Principle V, SC-007).

## Complexity Tracking

> No constitution violations. No entries required.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |

## Phase Outputs

- **Phase 0** → [research.md](./research.md) — all technology decisions resolved (no
  remaining NEEDS CLARIFICATION).
- **Phase 1** → [data-model.md](./data-model.md), [contracts/openapi.yaml](./contracts/openapi.yaml),
  [quickstart.md](./quickstart.md); agent context (`CLAUDE.md`) updated to reference this plan.

## Post-Design Constitution Re-Check

Re-evaluated after Phase 1 design: the data model keeps game data read-only and
loadouts referencing entities by stable IDs (III); RLS policies enforce
private-by-default and owner-scoped access with an explicit, revocable share path
(IV); the API is versioned with an OpenAPI contract (Standards); domain logic
remains framework/DB-free (II, V). **No new violations introduced.**

## Next Step

Run `/speckit-tasks` to generate the ordered, test-first task breakdown from this
plan and the design artifacts.
