# Implementation Plan: Build Progression Guides

**Branch**: `003-build-progression-guides` | **Date**: 2026-07-30 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/003-build-progression-guides/spec.md`

## Summary

A **standalone, optional** `/guides` section that turns the curated data in
`docs/curated-builds/` into a browsable, **weapon-based** build-progression reference.
Builds are anchored to checkpoints on three axes — **rank/star**, **story milestone**, and
**target monster (counter)** — at **full curated granularity** (LR tiers → HR → Early/Mid-MR →
MR★ 1–6★/MR50 → Steam→Safi→Fatalis endgame). Each build hands off to the **builder**
("open in builder") and the **planner** ("set as goal").

The feature reuses the 001/002 stack unchanged and adds **no new user-data tables**:
- Guide content ships as a **read-only, versioned, per-title `guides.json` bundle**
  (`data/mh-world/<version>/guides.json`), Ajv-validated against a new
  `data/schema/guides.schema.json`, provenance-stamped with the same MHWorldData commit plus the
  curated-source attributions — **code-split** so the manager/planner never load it (FR-017, SC-006).
- A pure **`lib/domain/guides` core** (test-first) resolves gear ids, orders checkpoints, and
  handles the two fidelity levels.
- **Hand-offs reuse existing paths**: "open in builder" seeds the builder like the current
  share-decode / from-goal → loadout draft; "set as goal" creates a 002 goal via
  `lib/server/goal-input.ts` + `/api/v1/goals`. Guides themselves are read-only, so there is no new
  RLS surface.

A two-pass **name→id resolution spike** against the shipped gamedata bundle (MHWorldData `be73622`)
confirmed feasibility before planning — see [research.md](./research.md). Pass 1 (exact match) gave
deco 99.6% / charm 92.4% / weapon 90.7% / armor 72.0%; the **full resolver** (whitespace/apostrophe/
`+`/level normalization, `[…]`-annotation stripping, matching armor by **display name OR `setName` +
slot + tier**, an abbreviation alias table, a version-rename alias, and a small typo map) reaches
**deco 100% / charm 100% / weapon 99.57% / armor 99.91% — ~99.95% of ~8,200 gear references resolve
to real IDs.** Every Pass-1 "gap" was a naming/version issue, not missing data (Razor Sharp Charm =
single-level charm; γ+ armor present; Teostra = `Kaiser` setName; `Shining Wyvern Blade` = the
pre-v12.0 name for `Platinum Dawn`, which is in the bundle). The final two refs were real MHW:IB gear the **MHWorldData source omits at every commit** (verified on
`be73622` and `master`) — `Adept Stormslinger` (Horizon collab LBG) and `Buff Chest α+` (Buff Body α+
event set). A commit refresh does **not** add them, so both were supplied via a small, additive,
provenance-stamped **`gamedata-supplement.json`** (new ids only; 001/002 untouched — **D9**). With the
supplement the resolver reports **100.00% / 0 residuals** in every category. The import transform
carries the resolver's normalization rules + alias/typo tables (D7), and the guides loader reads
`gamedata ∪ gamedata-supplement.json`.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 20+ (same toolchain as 001/002).

**Primary Dependencies**: Next.js (App Router, React) for the `/guides` UI; the existing
`lib/domain` skill/build engine for validating full builds and computing skills. Dev/test: Vitest,
Playwright + axe-core, Ajv (schema validation in the import pipeline), tsx (import runner).
**No new runtime dependencies** — guides are built entirely on the 001/002 stack.

**Storage**:
- Guide reference data (builds, counter guidance, checkpoints): **read-only versioned static JSON**,
  bundled per title at `data/mh-world/<version>/guides.json`, code-split to load only on `/guides`.
- **No new user-owned storage.** "Set as goal" writes through the existing 002 goal store
  (Supabase + RLS, or browser-local); "open in builder" produces a builder draft, not a persisted row.

**Testing**: Vitest unit tests for the guides domain core (checkpoint ordering, gear-id resolution,
fidelity handling, element-swap) and the import transform (name→id resolution + gap reporting);
Playwright + axe for the US1–US6 guides journeys and accessibility.

**Target Platform**: Modern evergreen browsers, responsive desktop + mobile; Node runtime for build.

**Project Type**: Web application — extends the single full-stack Next.js project; adds a `/guides`
route section. No new API endpoints are required for v1 (data is bundled; hand-offs reuse
`/api/v1/loadouts*` and `/api/v1/goals*`).

**Performance Goals**: Browsing and opening a build are **instant (< 100 ms)**, computed
client-side from the bundled guides data (no round-trip) — comfortably meets SC-001 ("under 1 minute
to find a build").

**Constraints**: WCAG 2.1 AA on the guides flows (browse, view build, open-in-builder, set-as-goal);
guides data read-only, versioned, provenance-stamped, isolated per title; the manager and planner
MUST remain fully usable and MUST NOT load guides data if the guides area is never opened (FR-017,
SC-006); missing/unresolved gear is surfaced, never faked (FR-004/FR-007/FR-015); partial builds are
represented honestly, not as incomplete full builds (FR-006).

**Scale/Scope**: Personal/private scale. Feature scope: 6 user stories, 17 functional requirements.
One title (MH World: Iceborne) at launch on the multi-title-ready data model. Content: ~460+ curated
builds across 14 weapons + the counter roster (Alatreon, Fatalis, Safi, Kulve, 8 Arch-Tempered
elders, 4 specials), at two fidelity levels.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | How this plan complies | Status |
|-----------|------------------------|--------|
| I. Spec-Driven Development | Plan traces to spec FR/SC ids and the recorded clarifications; design artifacts reference requirement ids; the name→id resolution spike is recorded in research.md before any code. | ✅ Pass |
| II. Test-First Quality | The guides correctness core — gear-id resolution + gap detection (FR-004/015), checkpoint ordering across the three axes (FR-002/003), fidelity handling (FR-006/012), element-swap (FR-010) — is a pure `lib/domain/guides` module built test-first against known-correct fixtures (SC-002/005). Full builds are re-validated against the existing skill engine at import. Every FR maps to a test; E2E covers each story. | ✅ Pass |
| III. Game-Data Integrity | Guides data is read-only versioned bundled JSON, validated against `data/schema/guides.schema.json` + a referential-integrity pass (every gear ref resolves to a gamedata id or is flagged), stamped with the MHWorldData commit + curated-source provenance (FR-014/016); builds reference gear by stable id. Unresolved data surfaced, not faked (FR-015). | ✅ Pass |
| IV. User Data Ownership & Privacy | Guides are read-only reference — **no new PII and no new RLS surface**. "Set as goal" reuses 002's owner-scoped goal store (private-by-default, included in account export/delete); "open in builder" is a local draft. | ✅ Pass |
| V. Simplicity & Multi-Game Extensibility | No new dependencies; reuses 001/002 domain/data/db patterns and the existing hand-off endpoints. Guides data isolated per title; adding a title = supply its guides data only (SC-007). Pure core is title-agnostic. Bundle + route code-split so the manager/planner are unaffected (FR-017). v1 deliberately excludes search/user-submissions/ratings (YAGNI). | ✅ Pass |

**Technology & Data Standards**: web app ✅; WCAG 2.1 AA on guides flows ✅; reuses versioned
`/api/v1/*` contracts for hand-offs (no new API) ✅; per-title isolated, code-split data ✅; secrets
git-ignored (no new secrets) ✅.

**Result**: No violations. Complexity Tracking is empty.

## Project Structure

### Documentation (this feature)

```text
specs/003-build-progression-guides/
├── plan.md              # This file (/speckit-plan output)
├── research.md          # Phase 0 — the name→id resolution spike + design decisions
├── data-model.md        # Phase 1 — guides bundle model (GuideBuild, CounterGuidance, Checkpoint)
├── quickstart.md        # Phase 1 — setup + validation scenarios (map to US1–US6)
├── contracts/
│   └── guides.data-contract.md  # Phase 1 — the guides.json bundle contract (+ reused endpoints)
├── checklists/
│   └── requirements.md  # Spec quality checklist (from /speckit-specify)
└── tasks.md             # Phase 2 output (/speckit-tasks — NOT created here)
```

### Source Code (repository root) — additions to the 001/002 layout

```text
app/
└── guides/                    # guides section (US1–US6) — CODE-SPLIT from builder/planner
    ├── page.tsx               #   weapon + axis picker (rank/star · story · counter)
    ├── [weapon]/page.tsx      #   a weapon's checkpoints along the chosen axis (US1/US6)
    ├── build/[buildId]/page.tsx  # build detail: gear, decos, skills, fidelity, attribution (US2)
    └── counter/[monster]/page.tsx # counter builds + Counter Guidance for a monster (US5)

components/guides/             # accessible guides UI (checkpoint list, build card, fidelity badge,
                               #   gap marker, counter-guidance panel, open-in-builder/set-as-goal)

lib/
├── domain/guides/             # PURE, title-agnostic core (test-first):
│   ├── checkpoints.ts         #   axis modeling + ordering (rank/story/counter) (FR-002/003)
│   ├── resolve.ts             #   guide gear refs → gamedata entities; gap detection (FR-004/015)
│   ├── fidelity.ts            #   full vs partial handling; builder-seed shaping (FR-006/012)
│   ├── to-loadout.ts          #   map a GuideBuild → builder draft for open-in-builder (US3)
│   └── types.ts               #   GuideBuild / CounterGuidance / Checkpoint types
└── data/guides.ts             # read-only loader for the code-split guides bundle (per title)

data/
├── schema/guides.schema.json          # NEW schema for the guides bundle (Ajv-validated)
├── mh-world/guides-current.ts         # NEW per-title selector (mirrors planner-current.ts)
├── mh-world/<version>/guides.json     # NEW code-split bundle: builds, counter guidance, checkpoints
└── mh-world/<version>/gamedata-supplement.json  # NEW (D9): event/collab gear absent from MHWorldData
                                        #   (Buff Chest α+, Adept Stormslinger); merged onto gamedata
                                        #   for guides resolution; additive new ids only

scripts/import-data/           # EXTENDED: transform docs/curated-builds/*.md → guides.json,
                               #   resolving gear names→gamedata ids, normalizing deco/phial/head
                               #   shorthand, and emitting a gap report for unresolved refs

tests/
├── unit/                      # guides core (resolve/checkpoints/fidelity) + import transform (SC-002/005)
└── e2e/                       # Playwright + axe — US1–US6 guides journeys
```

**Structure Decision**: Extend the single full-stack Next.js project (same rationale as 002). The
guides' correctness lives in a **pure `lib/domain/guides`** module (no framework/DB), unit-tested
against known-correct fixtures. Guide content is a **separate per-title bundle** (`guides.json`)
loaded only on `/guides`, keeping the manager and planner independent and unweighted (FR-017, SC-006).
The `/guides` UI is read-only and reuses the existing builder-seed and goal-creation paths for its
two hand-offs, so **no new API endpoints or user-data tables** are introduced. Adding a title stays
data-only (Principle V, SC-007).

## Complexity Tracking

> No constitution violations. No entries required.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| — | — | — |

## Phase Outputs

- **Phase 0** → [research.md](./research.md) — the name→id resolution spike and the design decisions
  (bundle, fidelity, checkpoints, counter-guidance, hand-offs); no remaining NEEDS CLARIFICATION.
- **Phase 1** → [data-model.md](./data-model.md),
  [contracts/guides.data-contract.md](./contracts/guides.data-contract.md),
  [quickstart.md](./quickstart.md); agent context (`CLAUDE.md`) updated to reference this plan.

## Post-Design Constitution Re-Check

Re-evaluated after Phase 1: guides data stays read-only, versioned, provenance-stamped, referenced
by stable ids with unresolved refs surfaced (III, FR-015); no new PII or RLS — hand-offs reuse 002's
owner-scoped goal store and the builder draft (IV); hand-offs use the existing versioned `/api/v1/*`
contracts (Standards); the guides core is framework/DB-free and title-agnostic, and the bundle +
route are code-split so the manager/planner are unaffected (II, V, FR-017). **No new violations.**

## Next Step

Run `/speckit-tasks` to generate the ordered, test-first task breakdown from this plan and the
Phase 1 design artifacts.
