<!-- SPECKIT START -->
# Monster Hunter Loadout Manager — Agent Context

**Active plan**: [specs/005-github-pages/plan.md](specs/005-github-pages/plan.md) (Feature 005,
see below). Earlier: [specs/004-guess-the-monster/plan.md](specs/004-guess-the-monster/plan.md),
[specs/003-build-progression-guides/plan.md](specs/003-build-progression-guides/plan.md)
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

**Feature 004 (Guess the Monster)** — `specs/004-guess-the-monster/` (spec, plan, tasks): an
optional, code-split `/guess` page. A secret large monster; yes/no questions found by typing
(combobox over a fixed catalogue); guess by name or give up. Answers are pure functions in
`lib/domain/guess/` over a read-only `monsters.json` bundle (`npm run import:monsters`, schema
`data/schema/monsters.schema.json`). Browser-local game state only (`mhlm.guess.v1`); no new tables.

Feature 004 is built (every task in its `tasks.md` is ticked).

**Feature 005 (GitHub Pages)** — `specs/005-github-pages/`: the live site is a static export on
GitHub Pages (https://dylannc889.github.io/Monster-Hunter-Loadout-Manager/), deployed by
`.github/workflows/pages.yml` on every push to `main`. Built; every task ticked. No spec-kit step
pending.
<!-- SPECKIT END -->

---

# Feature 005 — GitHub Pages (added 2026-12-18)

- **Two builds.** `npm run build` is the full server app (API routes, Supabase auth, middleware),
  unchanged. `npm run build:pages` (`scripts/build-pages.mjs`) copies the repo to a temp folder,
  deletes the server-only paths listed in its `SERVER_ONLY` (`app/api`, `app/auth/callback`,
  `app/auth/sign-out`, `app/share`, `middleware.ts`) and builds with `PAGES_BUILD=1`
  (`next.config.mjs`: `output: 'export'`, `basePath: '/Monster-Hunter-Loadout-Manager'`,
  `trailingSlash: true`) into `out/`. The working copy is never modified. Adding a new server-only
  route? Add it to `SERVER_ONLY`, or the Pages build fails.
- **Static-site rules** for any new page or link:
  - a dynamic route needs `generateStaticParams` listing every value a link can produce (see
    `lib/data/static-params.ts` and its test); user-created ids go in the query string instead
    (planner goals are `/plan/goal/?id=…`);
  - guide build addresses use `guideBuildSlug()` (385 ids contain a `.` from source image names;
    a trailing `.png` would make Pages treat the page as a file); `BuildDetail` accepts slug or id;
  - links built from `window.location` must use `appUrl()` (`lib/site/url.ts`) so they keep the
    base path; Next's `<Link>`/router add it themselves.
- **Tests**: `tests/unit/site/*.test.ts`; `npm run test:pages` (`playwright.pages.config.ts`,
  `tests/pages/smoke.spec.ts`) serves `out/` under the base path with `scripts/serve-pages.mjs` and
  fails on any 4xx/5xx request or console error.
- **Verify**: `npx tsc --noEmit` → `npm run test:unit` → `npm run lint` → `npx playwright test` →
  `npm run build` → `npm run build:pages` → `npm run test:pages`.

---

# Feature 004 — Guess the Monster (added 2026-12-17)

- **Data**: `scripts/import-data/monsters.ts` → `data/mh-world/mhwd-be73622/monsters.json` +
  `data/mh-world/monsters-current.ts` (GENERATED; rerun `npm run import:monsters`). Roster = 68 of
  the 71 large monsters in MHWorldData `monster_base.csv`: Furious Rajang, Raging Brachydios and
  Safi'jiiva have no ailment row upstream and no permitted source had it, so
  `monsters-supplement.json` lists them under `excluded` (with the sources checked). To add one
  back, add a cited entry under `monsters` and remove it from `excluded`. Weaknesses use the
  `normal` form row; `variantOf` is derived (another roster name ends this one on a word boundary).
  The full upstream CSVs are committed as a test fixture (sha256-checked).
- **Sizes** (`sizeCm`, added 2026-12-18): the game's base size from the SmartHunter overlay,
  `dragonyue0417/SmartHunter@e8f5003` `MonsterDataConfig.cs` (MIT; the only fork with Alatreon,
  Frostfang Barioth and Fatalis). Fixture + licence in `tests/fixtures/mh-world/monsters/smarthunter/`.
  Ancient Leshen is 633.81 there (549.70 in the original repo, a copy of Leshen's); no size cut-off
  falls between 5.4 and 6.5 m, so either value answers the same. The nine size questions ("wacky"
  comparisons: cars end to end, Sue the T. rex, cricket pitch, NBA court, Boeing 737-800, Olympic
  pool) are in plan.md with their sources; a test keeps every cut-off ≥ 0.2 m from every monster's
  size, so re-check any new comparison against that.
- **Never guess data**: no habitat questions (Iceborne habitats are missing upstream) and no
  tail/wing/horn questions (`monster_breaks.csv` has no rows for 35 of 71 monsters), and no
  wind/tremor questions (empty for 26-27 of 32 Iceborne monsters upstream, though kept in the
  data). Add such questions only with a complete, cited supplement.
- **Logic**: `lib/domain/guess/` — `questions.ts` (catalogue; ids are stable because saved games
  store them), `search.ts` (every query token must prefix-match; exact matches rank first),
  `game.ts` (new/ask/guess/give up/remaining/restore). The catalogue table in
  `specs/004-guess-the-monster/plan.md` is the source of truth for ids and texts.
- **UI**: `app/guess/page.tsx`, `components/guess/` (`Combobox` is a generic WAI-ARIA combobox used
  for both questions and guesses). `lib/data/monsters.ts` must only be imported from `/guess`.
- **Tests**: `tests/unit/guess/*.test.ts`, `tests/e2e/guess.spec.ts` (seeds a saved game with a
  known secret). `tests/unit/guess/bundle.test.ts` also checks every monster has a unique set of
  answers, so a data or catalogue change can't make two monsters indistinguishable.
- **Verify**: `npm run import:monsters` → `npx tsc --noEmit` → `npm run test:unit` → `npm run lint`
  → `npx playwright test tests/e2e/guess.spec.ts`.

---

# Session handoff — guides coverage: Dual Blades + Alatreon (updated 2026-08-28)

## Where we are
Three streams. Streams 1 and 2 are **merged to `main`**; stream 3 is on `feat/guides-alatreon`,
rebased onto the merged main.

1. **Planner acquisition fixes + guides follow-ups** — merged to `main` via **PR #5**
   (`feat/planner-and-guides-followups`). Covered the partial-material slider, crafting-credits-
   materials (combined `obtained = min(required, max(gathered, craftedContribution))` so ticking a
   piece never double-counts and only moves sliders when you didn't already have the mats),
   ready-to-craft recompute against what's left after crafted pieces, and guides fixes (combo-deco
   parsing, whole-word weapon relabeling, Charge Blade parse).

2. **Dual Blades guides coverage** — **merged** to `main` via **PR #6**
   (`feat/guides-dual-blades`, merge commit `319a03e`, 2026-08-28): `dual-blades.md` parsed
   (MR-star + story coverage; Act IV variant split 4.4.1→mr-4 / 4.4.2→mr-5), the §6 endgame
   archetype × element matrix (24 partial builds), and the §5 postgame weapons from a full
   source-doc re-crawl (7 partial builds).

3. **Alatreon + Fatalis counter coverage** — branch **`feat/guides-alatreon`**, rebased onto the
   merged `main`, 4 commits:
   - CB anti-monster section — 15 **full**-fidelity builds (4 anti-Alatreon, 6 anti-Fatalis, +
     Rajang/Safi/Kulve/Raging Brachy/Namielle).
   - `anti-alatreon-builds.md` — 7 weapon-agnostic sets × 11 melee weapons = 77 partial builds.
   - **Progression-derived counter shortlists** (block 6) — the anti-X build for a gear-gated
     monster is the best curated build using NONE of its gear, so this SELECTS existing builds
     and tags them; it adds no builds. Fatalis went from CB-only to **13 weapon types**.
   Bundle 502 → **594** builds; Alatreon's counter axis 1 → **~100**.
   See BACKLOG.md for the full rationale.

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

## Key files (stream 3 — Alatreon)
- `scripts/import-data/guides.ts`:
  - **`cbCheckpoints()`** gained an `/anti-monster/i` branch — that alone un-drops CB's 15
    anti-monster cards. Only the RANK rung is decided there; the target monster comes from the
    existing "Anti-\<Monster\>" name back-tagging in block 5.
  - **4f** parses `docs/curated-builds/anti-alatreon-builds.md`. Handles the `A / B / C / D / E`
    slot shorthand incl. the `X ×N` repeat form, strips `("Goldthian")`/`(Escadora)`
    parentheticals, reads `— **NN% affinity**`, and fans each set across the 11 melee weapons.
  - **6** derives the per-weapon anti-Alatreon / anti-Fatalis shortlists. Key invariants if you
    touch it: it must only ADD `counter-*` checkpoints to existing full-fidelity builds (never
    create/alter one); gear ownership is attributed by gamedata **`setName`** (Alatreon armour is
    the `Alatreon α+/β+` set = Escadora pieces; Fatalis is `Dragon α+/β+`), never by guessing at
    piece names; ranking comes from the monster's own `CounterGuidance.keySkills` + `resist`, with
    rank tier only breaking ties. Element is read from a DESIGNATOR position only — a bare
    `\bfire\b` matches "Normal-2 rapid fire" and `\bthunder\b` matches the raw weapon "Loyal
    Thunder". Shortlists cap at 3/weapon and the cut is logged (never silently truncated).
- `components/guides/BuildDetail.tsx` — an element-swap weapon no longer shows the "not in data"
  warning badge; it's deliberately unspecified, not missing.
- Useful trick: to check how a gear label resolves, build the resolver from
  `lib/domain/guides/resolve.ts` over `gamedata.json ∪ gamedata-supplement.json` and call
  `r.armor(name, slot)` directly — that's how the α+ vs β+ question was settled empirically.

## Conventions / decisions (don't relitigate)
- **Image-only gear → `fidelity: 'partial'`**, `armor: []`, never fabricate per-piece armour; put
  the set name in `setBonuses` and context/deco-list/damage in `notes`. §5 and §6 sets are all
  image-only in the source doc.
- **Hard invariant:** the import test asserts every weapon/armor/charm ref resolves
  (`unresolved === 0`). Decos aren't counted there. Any new weapon MUST resolve against
  gamedata ∪ supplement — check with the resolver (it strips apostrophes/quotes).
  **One narrow exemption (2026-08-20):** a build that is *structurally* weapon-agnostic — its
  weapon has `swappableElement` set and no `refId` — is excluded from the weapon side of that
  count. Its armour/charm are still held to 100%. A companion test pins the exemption shut so a
  parse miss can't hide behind it. Do NOT widen this to "partial builds" generally.
- **Weapon-agnostic builds need no model change.** `GearRef.swappableElement` already exists for
  matchup builds (FR-010) and `BuildDetail` renders it; every consumer already guards `refId`
  (`to-loadout.ts`, `fidelity.ts`, `BuildDetail.tsx`). Earlier backlog notes claiming `weapon`
  must be made optional in the type + Ajv schema were wrong — that work is unnecessary.
- **Set-named armour with no α/β/γ tier → resolve at β+**, and say so in `notes`. The resolver
  defaults to α+, which is usually the wrong variant for a meta set (fewer deco slots than the
  guide's own skill lists require). Never leave the inference unstated.
- Source doc (Pilgrim2092 DB guide), text export used for the crawl:
  `https://docs.google.com/document/d/1QTFX600LTo9Cipaz_473O2yl4EvAhyW1kfwX5uGDohk`
  (export as `.../export?format=txt`). The scratchpad copy is temporary — re-export if needed.

## Verify (run in FOREGROUND per user pref)
`npm run import:guides` → `npx tsc --noEmit` → `npm run test:unit` → `npm run lint` →
`npx playwright test tests/e2e/guides-*.spec.ts`.

## Suggested next steps
- Remaining guides backlog (see BACKLOG.md for detail):
  - **Hammer and Gunlance have no anti-Alatreon entry** — their curated sets are all raw/blast, so
    nothing passes the mandatory elemental check. A genuine source gap; fill it by curating an
    elemental Hammer/GL set, not by relaxing the filter.
  - Safi'jiiva and Kulve Taroth counter axes are still thin (the progression rule only runs for
    the two gear-gated fights, Alatreon and Fatalis).
  - The 12 *parsed* counter templates silently drop `**Mantle**` and `**Skills**` —
    `parseCounterGuidance()` uses `[^·\n]+`, which stops at the `·` separator. Cheap, real fix
    affecting 8 AT elders + 4 specials.
  - Kulve Taroth's marquee block is nearly parseable (needs the `**Key:**`→`**Key**:`
    normalisation plus allowing `##` blocks). Safi'jiiva and Kulve still have 1 build each.
  - `hard-hunt-builds.md:32-33` has an Alatreon "Example armour core" of 5 real β+ pieces —
    one more partial build.
  - Do NOT "parse the marquee CounterGuidance prose": `MARQUEE_COUNTERS` already encodes all four
    at *higher* fidelity than parsing would yield.
