# Research: Build Target Planner (Phase 0)

All decisions resolved — no remaining NEEDS CLARIFICATION. The data-join spike (below)
was run before planning to de-risk the feature's foundation.

## Data-join feasibility spike (MHWorldData @ `be7362213d7d1e30b794e3b58d3f87712035658d`)

The planner stands on recipe → material → source → quest joins holding together.
Traced against the pinned commit already used for gear data:

| Join | Result | Note |
|---|---|---|
| Armor piece → recipe (`armor_craft_ext`) | 1595 / 1595 (100%) | join by English name |
| Weapon → recipe (`weapon_craft`) | 2515 / 3544 (71%) | rest are non-craftable (Kjárr/Safi/event) → FR-006 |
| Charm → recipe (`charm_craft`) | 312 / 317 (98%) | |
| Recipe material → `item_base` | 907 / 907 (100%) | every material resolves |
| Material → a source (`monster_rewards` / `location_items` / `quest_rewards`) | 845 / 907 (93%) | the 62 without are event tickets/rewards → FR-006/FR-015 |
| Source monster → quest (`quest_monsters`) | 82 / 87 (94%) | material→monster→quest path works; quest ranks LR/HR/MR |

**End-to-end trace (Bazel Helm α)** resolved to materials + quantities + monster +
method (carve/capture/part-break) + rank + drop % + a rewarding quest — exactly what
US2–US4 require. **Weapon upgrade trees** aggregate correctly: Wyvern Blade "Holly"
walks six steps back via `previous_en`, summing `Create` + `Upgrade` materials.

**Verdict**: feasible. The gaps (non-craftable gear; missing forge-unlock mapping)
are the ones the spec already anticipates via FR-006 and FR-015.

## Decisions

### D1 — Planner reference data is a scoped, code-split, per-title bundle
- **Decision**: Emit a separate `data/<title>/<version>/planner.json` containing only
  the slice reachable from gear: recipes for craftable pieces, the materials those
  recipes reference (907 for MH World), those materials' sources, and the monsters/
  quests those sources reference. Load it **only on the `/plan` route** (dynamic import).
- **Rationale**: `item_base` (~900 items) + `monster_rewards` (~300 KB) + quest/location
  data would bloat every page if merged into `gamedata.json`. Scoping to gear-reachable
  data and code-splitting keeps the loadout manager's payload unchanged (FR-016, SC-007,
  Principle V).
- **Alternatives rejected**: (a) import the full item/monster/quest catalog — simpler
  transform, but ships data the planner never shows; (b) fold planner data into
  `gamedata.json` — penalizes the manager for a feature it may never use.

### D2 — Non-craftable gear is represented by acquisition method
- **Decision**: The import marks each gear piece `craftable: true|false`. Non-craftable
  pieces (no `*_craft` row — Kjárr → Kulve Taroth, Safi → Awakening, event gear) carry
  an `acquisition` string derived from category/notes; where MHWorldData has no
  acquisition detail, the piece surfaces the gap (FR-015) rather than an empty recipe.
- **Rationale**: 29% of weapons and event armor/charms have no recipe (spike). FR-006
  requires representing them by acquisition, not omitting them — you can still target a
  Safi weapon as a goal.
- **Alternatives rejected**: excluding non-craftable gear from goals (breaks US1's "any
  build" premise); inventing recipes (violates Game-Data Integrity).

### D3 — Rank/quest gating from gear rank + material-source quests (forge-unlock gap)
- **Decision**: The authoritative "can I make this yet" signal is the piece's **rank**
  (LR/HR/MR — already imported on gear). For "what unlocks it," the planner surfaces the
  **lowest-rank quest that rewards each required material** and the lowest-rank quest
  featuring each source monster (`quest_monsters` + `quest_base.rank`). The specific
  *forge-unlock quest* is **explicitly marked as a known data gap** (FR-015), not faked.
- **Rationale**: The spike confirmed MHWorldData has no forge-unlock-quest table. Rank +
  material-source quests give an accurate, data-backed approximation of "what stands
  between you and this," which is what US4/US6 need.
- **Alternatives rejected**: a hand-curated forge-unlock map (unmaintainable, out of
  scope, drifts from the pinned data version).

### D4 — Goals + progress mirror 001's dual (local / cloud) persistence
- **Decision**: Goals can be created and used in **local mode** (browser `localStorage`,
  like saved loadouts) and in **cloud mode** (Supabase, owner-scoped RLS). Progress
  (collected materials, crafted pieces, self-reported hunter rank) is stored **alongside
  the goal** in whichever store. The spec's US5/FR-012 "signed-in" persistence guarantee
  maps to cloud; local mode offers best-effort browser-local progress.
- **Rationale**: 001 already works fully offline; the planner must not regress that
  (FR-016). Reusing the dual model keeps the code and mental model consistent.
- **Alternatives rejected**: cloud-only goals (breaks offline/local use of the app).

### D5 — Progress stored as JSON on the goal row, not per-material rows
- **Decision**: A goal row carries `selection` (the target build snapshot), plus
  `collected` (jsonb: `{itemId: qty}`), `crafted` (jsonb: list of piece keys), and
  `hunter_rank` (text). No separate progress tables.
- **Rationale**: Personal scale; the whole goal is read/written together. JSON columns
  are the simplest design that satisfies FR-012/FR-013 (Principle V, YAGNI).
- **Alternatives rejected**: normalized `goal_material_progress` rows — more tables and
  joins for no query the planner actually needs at this scale.

### D6 — Multi-source ordering: lowest rank, then highest drop chance
- **Decision**: When a material has several sources (FR-008), sort **most accessible
  first** = lowest rank (LR < HR < MR), then highest reward percentage, then gathering
  before hunting where equal. The top entry is flagged as the recommended source.
- **Rationale**: "Most accessible" for a progression tool means reachable earliest and
  most reliably; rank then chance captures that from the available fields.

### D7 — Requirements aggregation is a pure, test-first domain function
- **Decision**: `lib/domain/planner/requirements.ts` computes, for a goal's selection:
  per-piece materials (walking the craft chain — armor/charm: one step; weapon: the
  `previous_en` chain of Create+Upgrade rows) and a **deduplicated grand total** summed
  across all pieces and steps (FR-004, FR-005). Pure input→output, unit-tested against
  hand-verified fixtures (SC-001, SC-003), like 001's skill aggregation.
- **Rationale**: This is the planner's correctness core; Principle II makes it test-first.

### D8 — Same import pipeline, schema, and provenance discipline as 001
- **Decision**: Extend `scripts/import-data/` to emit `planner.json` from the recipe/
  item/reward/quest/location CSVs, validated against `data/schema/planner.schema.json`
  **and** a referential-integrity pass (every recipe material exists; every source item
  exists; every quest/monster ref resolves), stamped with the same commit/provenance.
  Version-keyed on the same MHWorldData commit as `gamedata.json`.
- **Rationale**: Game-Data Integrity (III) applies identically; reusing the proven
  pipeline (Ajv + integrity checks + a committed-bundle guard test) keeps quality high.

## Data sources (MHWorldData files, per title)

| Concern | Files |
|---|---|
| Recipes | `armors/armor_craft_ext.csv`, `weapons/weapon_craft.csv` (Create/Upgrade), `charms/charm_craft.csv` |
| Upgrade chains | `weapons/weapon_base.csv` (`previous_en`) |
| Materials | `items/item_base.csv` |
| Monster sources | `monsters/monster_rewards.csv` (rank, condition, %), `monsters/monster_base.csv`, `reward_conditions_base.csv` |
| Gathering sources | `locations/location_items.csv` |
| Quests | `quests/quest_base.csv` (rank/stars), `quest_rewards.csv`, `quest_monsters.csv` |
