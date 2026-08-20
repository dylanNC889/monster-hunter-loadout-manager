<!-- SPECKIT START -->
# Monster Hunter Loadout Manager — Agent Context

**Active plan**: [specs/003-build-progression-guides/plan.md](specs/003-build-progression-guides/plan.md)
(spec, research, data-model, contracts, and quickstart live alongside it in
`specs/003-build-progression-guides/`). Features 001 (loadout manager) and 002 (build planner) are
built; their plans are at `specs/001-loadout-manager/plan.md` and `specs/002-build-planner/plan.md`.
Feature 003 (build progression guides) is an optional, code-split `/guides` section that reuses the
001/002 stack — guide content is a separate read-only per-title `guides.json` bundle (builds +
counter guidance + checkpoints), its correctness core lives in `lib/domain/guides/`, and its two
hand-offs reuse existing paths ("open in builder" = builder draft seed; "set as goal" = a Feature
002 goal). No new user-data tables. Curated source material is in `docs/curated-builds/`.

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

---

# Session handoff — Dual Blades guides coverage (updated 2026-08-20)

## Where we are
Two streams of work. Stream 1 is **merged**; stream 2 is on an **unpushed branch**.

1. **Planner acquisition fixes + guides follow-ups** — merged to `main` via **PR #5**
   (`feat/planner-and-guides-followups`). Covered the partial-material slider, crafting-credits-
   materials (combined `obtained = min(required, max(gathered, craftedContribution))` so ticking a
   piece never double-counts and only moves sliders when you didn't already have the mats),
   ready-to-craft recompute against what's left after crafted pieces, and guides fixes (combo-deco
   parsing, whole-word weapon relabeling, Charge Blade parse).

2. **Dual Blades guides coverage** — branch **`feat/guides-dual-blades`**, 3 commits, **NOT pushed,
   no PR yet**:
   - `f666550` parse `dual-blades.md` into the transform (MR-star + story coverage; Act IV variant
     split 4.4.1→mr-4 / 4.4.2→mr-5).
   - `749963d` §6 endgame **archetype × element matrix** — 24 partial builds.
   - `b7f3f08` §5 postgame weapons from a full source-doc re-crawl — 7 partial builds.

## DB coverage state (after stream 2)
- **76 DB builds** (of **502** total in the bundle); **0 unresolved** gear refs.
- Rank ladder is unbroken: `hr-endgame → mr-1 … mr-6 → Safi → Fatalis`.
- Story axis: `hr-clear → mr-early → mr-story → post-alatreon → post-fatalis`.
- **Genuinely-absent gaps (source-limited, do NOT try to fill):** `rank-mr-transitional`
  (DB is a table row in `transitional.md`, no card), `rank-mr-50` (no card), `rank-endgame-steam`
  (the DB imgur album was deleted — stated in `steam-launch-endgame.md`).

## Key files (stream 2)
- `scripts/import-data/guides.ts` — the transform. DB-specific blocks:
  - **4c** parses `docs/curated-builds/dual-blades.md` (normalises `**Key:**`→`**Key**:`; the
    `dbCheckpoints(section, heading)` helper maps story ACTS → checkpoints; Act IV variant split).
  - **4d** the §6 endgame matrix — hand-encoded `ARCHETYPES` table (Standard / Frostcraft /
    Dragonvein Awakening / Transcendence) × 6 elements → 24 partial builds at
    `rank-endgame-fatalis` + `story-post-fatalis`.
  - **4e** §5 postgame `POSTGAME` list (Bergel Vetra, Demonlord Hellfists, Lightbreak Twins →
    `rank-mr-6`; Safi's Aquaclaws/Boltclaws/Frostclaws → `rank-endgame-safi`; Asefar al-Nasr II →
    `rank-mr-2`).
- `data/mh-world/mhwd-be73622/guides.json` — GENERATED output (committed). Regenerate with
  `npm run import:guides`; also rewrites `data/mh-world/guides-current.ts`.
- `tests/unit/guides/import.test.ts` — the DB regression test locks the coverage.
- `BACKLOG.md` — the DB item is marked DONE with the full covered/absent breakdown.

## Conventions / decisions (don't relitigate)
- **Image-only gear → `fidelity: 'partial'`**, `armor: []`, never fabricate per-piece armour; put
  the set name in `setBonuses` and context/deco-list/damage in `notes`. §5 and §6 sets are all
  image-only in the source doc.
- **Hard invariant:** the import test asserts every weapon/armor/charm ref resolves
  (`unresolved === 0`). Decos aren't counted there. Any new weapon MUST resolve against
  gamedata ∪ supplement — check with the resolver (it strips apostrophes/quotes).
- Source doc (Pilgrim2092 DB guide), text export used for the crawl:
  `https://docs.google.com/document/d/1QTFX600LTo9Cipaz_473O2yl4EvAhyW1kfwX5uGDohk`
  (export as `.../export?format=txt`). The scratchpad copy is temporary — re-export if needed.

## Verify (run in FOREGROUND per user pref)
`npm run import:guides` → `npx tsc --noEmit` → `npm run test:unit` → `npm run lint` →
`npx playwright test tests/e2e/guides-*.spec.ts`.

## Suggested next steps
- Open a PR for `feat/guides-dual-blades` (not yet pushed).
- Remaining guides backlog: marquee-counter prose parse; Charge-Blade anti-monster matrix;
  bulk anti-Alatreon sets (blocked on making `weapon` optional for weapon-agnostic partial builds
  — note §5/§6 here set the precedent for weapon-known/armour-empty partials).
