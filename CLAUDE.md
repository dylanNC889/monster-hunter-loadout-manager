<!-- SPECKIT START -->
# Monster Hunter Loadout Manager — Agent Context

**Active plan**: [specs/002-build-planner/plan.md](specs/002-build-planner/plan.md)
(spec, research, data-model, contracts, and quickstart live alongside it in
`specs/002-build-planner/`). Feature 001 (loadout manager) is built; its plan is at
`specs/001-loadout-manager/plan.md`. Feature 002 (build planner) is an optional,
code-split companion that reuses the 001 stack — planner reference data (recipes,
items, sources, quests) is a separate per-title bundle; goals + progress are private
(RLS / browser-local); the planner's correctness core lives in `lib/domain/planner/`.

## Stack (see plan.md / research.md for rationale)
- **App**: single full-stack Next.js (App Router, React + TypeScript); versioned REST API under `/api/v1`.
- **Backend**: Supabase — managed Postgres + Auth (email/password + social) + row-level security.
- **Correctness core**: `lib/domain/` — pure, framework-agnostic TypeScript (skills, set/group bonuses, slot-fit, validation). No framework or DB imports. Built test-first.
- **Game data**: read-only, versioned static JSON under `data/<title>/<version>/`, produced offline by `scripts/import-data/`, validated against `data/schema/` (Ajv), stamped with provenance. MH World at launch; multi-game-ready.
- **Testing**: Vitest (unit/integration) + Playwright + axe-core (e2e/accessibility).

## Non-negotiables (from the constitution)
- Test-first for domain logic; every FR has a test.
- Game data read-only, versioned, provenance-stamped; loadouts reference entities by stable IDs.
- Privacy by default: RLS scoped to `auth.uid()`; no raw passwords; export/delete supported.
- Keep it simple (personal/friends scale); isolate game-title variance behind data + a loader.
- WCAG 2.1 AA on primary flows; secrets stay in git-ignored `.env*`.

Next spec-kit step: `/speckit-tasks`.
<!-- SPECKIT END -->
