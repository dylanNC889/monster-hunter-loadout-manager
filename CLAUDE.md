<!-- SPECKIT START -->
# Monster Hunter Loadout Manager — Agent Context

**Active plan**: [specs/001-loadout-manager/plan.md](specs/001-loadout-manager/plan.md)
(spec, research, data-model, contracts, and quickstart live alongside it in
`specs/001-loadout-manager/`). Feature 002 (build planner) is specified in
`specs/002-build-planner/` and not yet planned.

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
