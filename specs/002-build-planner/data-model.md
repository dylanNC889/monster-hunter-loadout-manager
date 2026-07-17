# Data Model: Build Target Planner (Phase 1)

Two data planes, mirroring Feature 001:

1. **Read-only bundled planner reference data** — `data/<title>/<version>/planner.json`,
   generated offline, schema-validated, provenance-stamped, referenced by stable ids.
2. **User-owned goal + progress data** — Supabase (RLS) in cloud mode, or browser
   `localStorage` in local mode.

Field types are the normalized shapes the domain consumes (not raw CSV columns).

---

## 1. Read-only planner reference data (`planner.json`, per title)

Stable ids reuse the gear ids from `gamedata.json` (e.g. `mhw-armor-522`); materials,
quests, and monsters get their own `mhw-item-*` / `mhw-quest-*` / `mhw-monster-*` ids.

### Item (material)
| Field | Type | Notes |
|---|---|---|
| `id` | string | e.g. `mhw-item-bazelgeuse-carapace` |
| `name` | string | |
| `rarity` | integer | presentation |

### Recipe (per gear piece)
Keyed by a gear id (`mhw-weapon-*`, `mhw-armor-*`, `mhw-charm-*`).
| Field | Type | Notes |
|---|---|---|
| `gearId` | string | FK → gear in `gamedata.json` |
| `craftable` | boolean | false → non-craftable (FR-006) |
| `acquisition` | string? | present when `craftable=false` (e.g. "Kulve Taroth"); or a gap note (FR-015) |
| `steps` | RecipeStep[] | one step for armor/charm; the ordered `previous_en` chain (Create + Upgrades) for weapons |

**RecipeStep**
| Field | Type | Notes |
|---|---|---|
| `label` | string? | e.g. the intermediate weapon name in an upgrade chain |
| `zenny` | integer? | forge/upgrade cost |
| `rank` | string? | LR/HR/MR when the step is gated |
| `materials` | `{ itemId, qty }[]` | required inputs |

*Validation*: every `materials[].itemId` MUST exist in `items`; a `craftable=false`
recipe MUST have either `acquisition` or an explicit gap marker (FR-015).

### ItemSource (per material)
Keyed by `itemId` → an ordered list (most accessible first, FR-008).
| Field | Type | Notes |
|---|---|---|
| `itemId` | string | FK → `items` |
| `via` | `'monster' \| 'gather' \| 'quest'` | acquisition kind |
| `ref` | string | monster id / location name / quest id |
| `refName` | string | display name |
| `method` | string? | carve / capture / part-break / reward condition (monsters) |
| `rank` | string | LR/HR/MR |
| `chance` | integer? | reward/gather percentage |

*Ordering (FR-008)*: sort by rank (LR<HR<MR), then `chance` desc; the first entry is
the recommended source. *Validation*: `via='monster'` → `ref` in `monsters`;
`via='quest'` → `ref` in `quests`.

### Quest
| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `name` | string | |
| `rank` | string | LR/HR/MR |
| `stars` | integer? | difficulty, for progression ordering (FR-011) |
| `type` | string? | assigned/optional/event |

### Monster
| Field | Type | Notes |
|---|---|---|
| `id`, `name` | string | referenced by ItemSource |

### Provenance (reused shape from 001)
`source`, `sourceVersion` (MHWorldData commit), `importedAt`, `license` — identical
discipline to `gamedata.json` (Principle III, FR-014).

---

## 2. User-owned data

### `goal` (Supabase table; local mode: one localStorage record per goal)
| Column | Type | Notes |
|---|---|---|
| `id` | uuid | PK |
| `owner_id` | uuid | FK → `auth.users`; **RLS scope** |
| `title_id` | text | one title per goal (Assumptions) |
| `data_version` | text | the bundle version the snapshot was captured against (stale handling, T056-style) |
| `name` | text | |
| `selection` | jsonb | **snapshot** of the target build — the same `Selection` shape as 001's loadouts (FR-002) |
| `collected` | jsonb | `{ itemId: qty }` collected so far (FR-012) |
| `crafted` | jsonb | list of crafted piece keys (FR-012) |
| `hunter_rank` | text | self-reported (Assumptions); gates locked flags (FR-010) |
| `created_at` / `updated_at` | timestamptz | `updated_at` bumped by trigger |

**RLS (Principle IV, FR-013)**: `owner_id = auth.uid()` for select/insert/update/delete
— identical policy shape to 001's `loadout`. Goals are private; there is no public/share
path for goals in v1.

**Snapshot semantics (FR-002)**: `selection` is copied at creation; editing a source
loadout does NOT change the goal. Re-sync (FR-002) is an explicit user action that
overwrites `selection` from a chosen loadout.

**Export/delete (FR-013, Principle IV)**: goals are included in 001's account export
and cascade on account delete (`on delete cascade` via `owner_id`).

### Derived / computed at runtime (never stored)
Materials, aggregated totals, sources, gating, and completion are **computed** from
`selection` + `collected` + `crafted` + `hunter_rank` against the read-only bundle by
`lib/domain/planner/*` — not persisted (avoids drift when the bundle updates).

---

## Domain relationships

```
Goal.selection ──references──▶ gear ids (gamedata.json)
gearId ──Recipe──▶ RecipeStep[].materials[].itemId ──▶ Item
Item ──ItemSource[]──▶ monster | location | quest   (rank, method, chance)
ItemSource(quest|monster) ──▶ Quest (rank, stars)   → gating + progression (FR-009/010/011)
Goal.collected / crafted / hunter_rank ──▶ progress + locked flags (FR-010/012)
```

## Requirement → model mapping

| FR | Where |
|---|---|
| FR-002 snapshot | `goal.selection` copied at create; explicit re-sync |
| FR-003 multiple/private goals | `goal` table + owner RLS |
| FR-004 per-piece materials + cost | `Recipe.steps[].materials` + `zenny` |
| FR-005 aggregated dedup total | computed in `requirements.ts` across steps/pieces |
| FR-006 non-craftable | `Recipe.craftable=false` + `acquisition` |
| FR-007/008 sources + accessibility | `ItemSource[]`, ordered |
| FR-009/010 rank/quest gating, locked | `rank` on step/source + `hunter_rank`; `gating.ts` |
| FR-011 progression path | quests ordered by rank/stars; `gating.ts` |
| FR-012 progress + completion | `goal.collected`/`crafted`; `progress.ts` |
| FR-013 private + persists | RLS + persisted store |
| FR-014 versioned per-title data | `planner.json` + schema + provenance |
| FR-015 surface gaps | `acquisition` gap markers; missing-source flags computed |
| FR-016/017 optional + convert | code-split bundle; goal↔loadout conversion in the API/UI |
