# Phase 1 Data Model: Build Progression Guides

Read-only, versioned, per-title reference data — the `guides.json` bundle. No new user-owned tables:
"set as goal" writes through the Feature 002 goal store; "open in builder" produces a transient
builder draft. All gear is referenced by **stable gamedata id** (Principle III / FR-014); unresolved
refs are surfaced, never faked (FR-015).

Gear ids resolve against `gamedata.json` **∪ `gamedata-supplement.json`** (D9) — the latter carries
event/collab gear MHWorldData omits (e.g. `Buff Chest α+`, `Adept Stormslinger`), as additive new ids
with their own provenance. With it, every curated guide-build gear reference resolves (100%).

## Entity overview

```
GuidesBundle (per title/version)
├── provenance            : Provenance
├── weapons[]             : GuideWeapon        (grouping = the 14 weapon types)
├── checkpoints[]         : Checkpoint         (shared across builds; 3 axes)
├── builds[]              : GuideBuild         (references weapon + checkpoints + gear ids)
└── counterGuidance[]     : CounterGuidance    (per target monster; gearless)
```

## Entities

### GuidesBundle
The whole per-title dataset (one file, `data/mh-world/<version>/guides.json`).
- `title` — `{ id, name, dataVersion }` (matches gamedata title).
- `provenance` — see below.
- `weapons`, `checkpoints`, `builds`, `counterGuidance` — the collections above.

### Provenance
- `sources[]` — the curated source(s) a build/section came from (guide/author names + URLs), carried
  per build (see `GuideBuild.attribution`) and summarized at bundle level. *(Array form is canonical
  across data-model, contract, and `guides.schema.json`.)*
- `gamedataVersion` — the MHWorldData commit the gear ids resolve against (e.g. `be73622`).
- `generatedAt`, `license` — same discipline/NOTICE as gamedata/planner bundles (FR-016).

### GuideWeapon
Grouping node for the primary organizing dimension (FR-001).
- `id` — weapon-type id (e.g. `charge-blade`), aligns with gamedata weapon `type`.
- `name` — display name.
- Relationships: a `GuideBuild.weaponId` points here.

### Checkpoint  *(FR-002/003; D3)*
A point in progression a build is anchored to.
- `id` — stable checkpoint id.
- `axis` — `"rank" | "story" | "counter"`.
- `order` — integer ordinal **within its axis** (ascending = earlier → endgame). Not used for
  `counter` (unordered), where builds are keyed by target monster.
- `label` — display label (e.g. "MR★ 6", "Post-Alatreon", "Alatreon").
- Axis-specific:
  - rank: `rankTier` (`LR | HR | MR`) + `starLevel?` (1–6, or `MR50`) + `endgameTier?`
    (`steam | safi | fatalis`) — full granularity, no collapsing (spec clarification / FR-003).
  - story: `milestone` (monster/quest key).
  - counter: `targetMonster` (see roster in FR-008) + `archTempered?: boolean`.
- Validation: `(axis, order)` unique per axis; every `GuideBuild.checkpointIds[]` resolves.

### GuideBuild  *(FR-005/006/007/010/014)*
A curated recommended build for one weapon in one title. **Read-only.**
- `id` — stable build id.
- `weaponId` — → GuideWeapon.
- `checkpointIds[]` — one or more Checkpoints (may span axes; stored once — D3).
- `fidelity` — `"full" | "partial"` (FR-006).
- `weapon` — `{ refId?, label, unresolved?: true, swappableElement?: Element }`
  - `refId` — gamedata weapon id when resolved; absent + `unresolved:true` + kept `label` when not
    (FR-015). `swappableElement` for element-swap builds (FR-010, D5).
- `armor[]` — 5 slots `{ slot: head|chest|arms|waist|legs, refId?, label, unresolved?,
  decorations?: DecoRef[] }`. `decorations` present only when `fidelity = full`.
- `charm` — `{ refId?, label, unresolved? }`.
- `skills[]` — `{ id?, name, level }` **stored explicitly** (D2); for `full` builds the transform
  asserts these equal the engine-derived skills (mismatch → flagged).
- `setBonuses[]?` — `{ id?, name, active: boolean }`.
- `notes?` — freeform notes carried from the source (target monster, caveats).
- `attribution` — `{ source, url?, uncertainFields?: string[] }` (FR-007; uncertainty markers).
- `provenanceTier?` — which curated tier it came from (progression / base-game / steam / safi /
  fatalis / transitional / counter) for display + dedup traceability.

`DecoRef` = `{ refId?, name, size, unresolved? }`.

Validation rules:
- Every `refId` resolves in the active gamedata version, OR the ref carries `unresolved: true` with
  a retained `label` (FR-015).
- `fidelity = full` ⇒ every armor slot has a `decorations` array (possibly empty by design) and the
  weapon/armor/charm refs are resolved; if a required piece can't resolve, the transform **downgrades
  the build to `partial`** and records it in the gap report (D2/D7).
- `fidelity = partial` ⇒ no per-slot `decorations`; `skills[]` still required.

### CounterGuidance  *(FR-008/009; D4 — from clarification)*
Gearless counter template for a hard monster — **distinct from GuideBuild**.
- `id`, `targetMonster`, `archTempered?: boolean`.
- `bringElement[]` — recommended weapon element(s), with `swappable?` note.
- `resist` — `{ elements[]?, blights[]?, notes? }`.
- `mantles[]` — recommended mantles.
- `keySkills[]` — `{ name, level? }` survival/counter skills.
- `mechanic` — the fight's must-do (freeform, from the curated template).
- `attribution` — `{ source, url? }`.
- Relationships: shares `targetMonster` with any `counter`-axis Checkpoints so a monster page
  renders concrete counter builds **and** the guidance together.

## Derived / transient (not stored in the bundle)

- **Builder draft** (open-in-builder, FR-011/012) — a transient loadout draft seeded from a
  GuideBuild via the existing builder-seed path; full → all gear+decos, partial → known gear/skills
  with empty deco slots. Never persisted from the guides side; editing works on the copy.
- **Planner goal** (set-as-goal, FR-013) — a Feature 002 goal created from a GuideBuild snapshot via
  `lib/server/goal-input.ts`; owned by the user, unaffected by later guides-data updates.

## Relationship summary

- `GuideWeapon 1—* GuideBuild` (by `weaponId`).
- `GuideBuild *—* Checkpoint` (by `checkpointIds[]`).
- `CounterGuidance *—1 targetMonster` ↔ `Checkpoint(axis=counter).targetMonster` (soft join for the
  monster page).
- `GuideBuild.*.refId → gamedata {weapons|armor|charms|decorations}.id` (resolved or flagged).
- No FK to any user table; hand-offs create independent builder drafts / 002 goals.
