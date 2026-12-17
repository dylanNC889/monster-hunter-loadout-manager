# Monster Hunter Loadout Manager

**Live:** https://dylannc889.github.io/Monster-Hunter-Loadout-Manager/

Build, validate, save, and share Monster Hunter loadouts. Pick a weapon, armor,
decorations, and a charm; the app aggregates skills, activates set bonuses, and
flags invalid builds instantly. Works fully offline in the browser; add a Supabase
backend to get accounts, cloud-saved loadouts, and shareable links.

An optional **Build Planner** (`/plan`) turns any build into a goal and shows what it
takes to make it — the materials (summed across weapon upgrade trees), where each
comes from, the rank/quest gating, and an acquisition checklist. It's independent:
the loadout manager never loads the planner's data unless you open a goal.

**Guess the Monster** (`/guess`) is a small game: a large monster is picked in secret
and you ask yes/no questions to work out which one it is. Type a word ("fire", "elder",
"trap") to find questions — about its type, weaknesses, the ailments it inflicts, roars and
traps, variants and its name — then guess by name or give up. For something sillier, type
"car" or "wacky": "Is it longer than 4 Tesla Model 3s end to end?", "…than Sue the T. rex?",
"…than an Olympic swimming pool?" (only Zorah Magdaros is). It covers 68 large monsters from
World and Iceborne. Every answer is computed from
the bundled data, so it's always right and works offline; the game in progress is saved in
the browser.

Monster Hunter: World data (including Iceborne) is imported from the open
[MHWorldData](https://github.com/gatheringhallstudios/MHWorldData) dataset. The
game data is Capcom's — see [`NOTICE`](./NOTICE).

## Stack

- **App** — Next.js (App Router, React + TypeScript), versioned REST API under `/api/v1`.
- **Backend (optional)** — Supabase: managed Postgres + Auth + row-level security.
- **Correctness core** — `lib/domain/`: pure, framework-free TypeScript (skill
  aggregation, set/group bonuses, slot-fit, validation). No framework or DB imports.
- **Game data** — read-only, versioned static JSON under `data/<title>/<version>/`,
  produced offline by `scripts/import-data/` and validated against `data/schema/`.
- **Testing** — Vitest (unit + integration) and Playwright + axe-core (e2e + a11y).

## Live site (GitHub Pages)

Every push to `main` runs `.github/workflows/pages.yml`: type-check, unit tests and lint, then
`npm run build:pages` builds a static copy of the app and deploys it to GitHub Pages. A failing
check stops the deploy.

Pages serves files only, so the static build leaves out the server parts (`app/api`, the auth
callback/sign-out routes, `/share/<token>` and `middleware.ts`). Everything else works there and
saves in the browser: the builder, My Loadouts, build links (`/build/?b=…`), the planner, guides and
Guess the Monster. Accounts, cloud saves and server share links need the full app on a server host
with Supabase (below).

```bash
npm run build:pages    # static site in out/ (base path /Monster-Hunter-Loadout-Manager)
npm run test:pages     # Playwright smoke test of out/, served the way Pages serves it
```

## Quick start

```bash
npm install
npm run dev            # http://localhost:3000
```

No configuration is needed to try it: the builder, gear search/filter, browser-saved
loadouts, and URL share links all work in **local mode** without a backend.

The Supabase-backed routes (`/api/v1/loadouts`, `/api/v1/account`, `/api/v1/shares/*`)
return `503` until Supabase is configured, and `/api/v1/health` reports
`supabaseConfigured: false`.

### Enabling the backend (accounts, cloud saves, shares)

1. Create a Supabase project (or run the Supabase CLI locally).
2. Copy `.env.example` to `.env.local` and fill in the keys:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...        # server-only; enables account deletion
   ```
   `.env.local` is git-ignored — never commit real keys.
3. Apply the migrations in `supabase/migrations/` (via the Supabase CLI or SQL editor),
   in filename order. They create the tables, the owner-scoped RLS policies, the
   `get_shared_loadout(token)` resolver, and the profile auto-insert trigger.

## Game data

The app ships a generated bundle under `data/mh-world/<version>/`. To regenerate it:

```bash
npm run import:mh-world
```

This fetches [MHWorldData](https://github.com/gatheringhallstudios/MHWorldData)
(pinned to a commit), transforms it into the normalized `GameData` shape, validates
the result against `data/schema/gamedata.schema.json` **and** a referential-integrity
pass (no dangling skill/bonus references, no duplicate ids), and writes:

- `data/mh-world/<version>/gamedata.json` — the bundle the app serves.
- `data/mh-world/<version>/planner.json` — the build-planner bundle (recipes, items,
  material sources, quests), loaded only under `/plan` (code-split).
- `data/mh-world/<version>/provenance.json` — source, commit, license note.
- `data/mh-world/current.ts` / `planner-current.ts` — generated pointers keeping the
  import paths stable while the data stays versioned on disk.

The Guess the Monster bundle comes from the same pinned commit, in a separate step:

```bash
npm run import:monsters
```

It writes `data/mh-world/<version>/monsters.json` (one entry per large monster: type,
expansion, element and status weakness stars, ailments it inflicts, roar/wind/tremor, traps,
and which monster it's a variant of) plus `data/mh-world/monsters-current.ts`, validated
against `data/schema/monsters.schema.json`. The game only asks about what the source covers for
every monster: there are no questions on habitats, breakable parts, wind pressure or tremors.
Furious Rajang, Raging Brachydios and Safi'jiiva are left out (68 of 71 large monsters) because
the source has no ailment data for them; see `monsters-supplement.json`. Sizes (the game's base
size, which crowns are measured from) come from the MIT-licensed SmartHunter overlay's game data at
a pinned commit, also fetched by `import:monsters`; a copy is kept under
`tests/fixtures/mh-world/monsters/smarthunter/` for the tests.

The data version is derived from the upstream commit, so re-importing is reproducible.
`lib/data/registry.ts` serves the bundle; MH Rise is a small hand-authored sample used
to exercise multi-title support.

> **Licensing:** MHWorldData's build code is MIT, but that covers their code, not the
> game data, which is © Capcom and bundled here only for a non-commercial personal
> tool. See [`NOTICE`](./NOTICE).

## Testing

```bash
npm test               # all Vitest (unit + integration)
npm run test:unit      # domain logic, data helpers, import transform, perf
npm run test:integration   # RLS / auth / shares against a real Postgres (PGlite)
npm run test:e2e       # Playwright + axe (needs the dev server; it starts one)
npm run test:pages     # smoke test of the static Pages build (run npm run build:pages first)
```

The integration tests run the **real** `supabase/migrations/` against
[PGlite](https://github.com/electric-sql/pglite) — Postgres compiled to WASM,
in-process — so row-level security is exercised as written, with **no Docker or
Supabase CLI required**. See `tests/integration/helpers/db.ts`.

## Project structure

```
app/               Next.js routes: pages + /api/v1 handlers
components/build/   Gear pickers, decoration slots, results panel
lib/domain/         Pure correctness core (skills, bonuses, validation)
lib/data/           Game-data registry, filtering, stale-gear handling
lib/db/ lib/auth/   Supabase clients + session guards
data/               Game-data JSON schema + generated bundles
scripts/import-data/  Offline import pipeline (CSV → validated bundle)
supabase/migrations/  Schema + RLS policies
specs/              Spec Kit: specifications, plans, tasks
tests/              unit / integration / e2e
```

This repo was built with [Spec Kit](https://github.com/github/spec-kit); the driving
specification lives in `specs/001-loadout-manager/`.
