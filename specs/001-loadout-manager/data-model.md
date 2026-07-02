# Phase 1 Data Model: Monster Hunter Loadout Manager

**Date**: 2026-07-02 | **Feature**: 001-loadout-manager

Two data domains:
1. **Read-only game reference data** — bundled versioned JSON (not in the database).
2. **User data** — PostgreSQL (Supabase) with row-level security.

---

## 1. Game reference data (read-only, versioned JSON)

Bundled under `data/mh-world/<data-version>/`, validated against
`data/schema/*.schema.json` by the import pipeline. Loaded read-only via `lib/data`.
Entities reference each other by **stable string IDs** (loadouts store these IDs, so
they survive re-imports — FR-009).

### GameTitle (registry entry + `provenance.json`)
| Field | Type | Notes |
|-------|------|-------|
| id | string | e.g., `mh-world` |
| name | string | "Monster Hunter World" |
| dataVersion | string | version of this bundled data set (FR-008) |
| source | string | origin dataset/API (FR-008 provenance) |
| sourceVersion | string | upstream version imported |
| importedAt | ISO date | when imported |
| license | string | upstream license |

### Skill
| Field | Type | Notes |
|-------|------|-------|
| id | string | stable ID |
| name | string | e.g., "Attack Boost" |
| maxLevel | int | cap used to flag wasted points (FR-003) |
| ranks | SkillRank[] | per-level effect description |

**SkillRank**: `{ level: int, description: string }`.

### Decoration
| Field | Type | Notes |
|-------|------|-------|
| id | string | stable ID |
| name | string | |
| size | int (1–4) | slot size it occupies (FR-005) |
| skills | SkillGrant[] | usually one |

**SkillGrant**: `{ skillId: string, level: int }` (shared by decorations, armor,
charms, weapons).

### Weapon
| Field | Type | Notes |
|-------|------|-------|
| id | string | stable ID |
| name | string | |
| type | enum | e.g., great-sword, bow, … (14 MHW types) |
| slots | int[] | decoration slot sizes provided (FR-001) |
| skills | SkillGrant[] | innate skills (if any) |

### ArmorPiece
| Field | Type | Notes |
|-------|------|-------|
| id | string | stable ID |
| name | string | |
| slotType | enum | head \| chest \| arms \| waist \| legs (FR-001) |
| decorationSlots | int[] | slot sizes provided |
| skills | SkillGrant[] | skills granted |
| setId | string? | armor set membership (for set bonuses) |
| groupId | string? | group membership (for group bonuses) |

### Charm
| Field | Type | Notes |
|-------|------|-------|
| id | string | stable ID |
| name | string | |
| skills | SkillGrant[] | |

### SetBonus / GroupBonus
| Field | Type | Notes |
|-------|------|-------|
| id | string | stable ID |
| name | string | |
| type | enum | set \| group |
| thresholds | Threshold[] | activation by equipped-piece count (FR-004) |

**Threshold**: `{ piecesRequired: int, skillId: string, level: int }`.

### Validation rules (enforced by JSON Schema in the import pipeline)
- Every `SkillGrant.skillId` / `Threshold.skillId` resolves to a Skill.
- `Decoration.size` and slot sizes ∈ [1..4].
- IDs unique within a title; referential integrity within the title (FR-009).

---

## 2. User data (PostgreSQL, Supabase, RLS)

Auth identities live in Supabase `auth.users` (managed; no raw passwords — FR-012).
Application tables below live in `public` with RLS enabled.

### profile
One row per user (minimal PII — Principle IV).
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK, = `auth.users.id` (FK, on delete cascade) |
| display_name | text | nullable |
| created_at | timestamptz | default now() |

### loadout
A saved build (FR-015–017).
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK, default gen_random_uuid() |
| owner_id | uuid | FK → auth.users.id, on delete cascade, **not null** |
| title_id | text | game title id, e.g. `mh-world` (FR-009) |
| data_version | text | data version the build was created against |
| name | text | not null |
| notes | text | nullable |
| selection | jsonb | the build (see Selection shape) — validated by domain on write |
| created_at | timestamptz | default now() |
| updated_at | timestamptz | default now(), touched on edit (US2 scenario 2) |

**Selection (jsonb) shape** — stores stable game-data IDs only:
```json
{
  "weapon": { "id": "wpn_123", "decorations": ["dec_1", null, "dec_2"] },
  "armor": {
    "head":  { "id": "arm_h", "decorations": ["dec_3"] },
    "chest": { "id": "arm_c", "decorations": [] },
    "arms":  { "id": "arm_a", "decorations": [null] },
    "waist": { "id": "arm_w", "decorations": ["dec_4"] },
    "legs":  { "id": "arm_l", "decorations": [] }
  },
  "charm": { "id": "chm_5" }
}
```
Any slot/piece may be null → partial builds are valid (edge case). `decorations`
array length ≤ number of slots the piece provides; each entry is a decoration id or
null (empty slot). Server re-runs `lib/domain` validation before persisting.

### share_link
Read-only public exposure of one loadout (FR-018–020).
| Column | Type | Constraints |
|--------|------|-------------|
| id | uuid | PK, default gen_random_uuid() |
| loadout_id | uuid | FK → loadout.id, on delete cascade, **not null** |
| owner_id | uuid | FK → auth.users.id (denormalized for RLS), not null |
| token | text | unique, unguessable (e.g., 22-char base62) — the link key |
| is_active | boolean | default true; revoke sets false (FR-020) |
| created_at | timestamptz | default now() |

### State transitions
- **loadout**: created → edited (updated_at bumps) → deleted (hard delete, cascade).
- **share_link**: created (is_active=true) → revoked (is_active=false → token no
  longer resolves). Re-sharing issues a new token.

---

## Row-Level Security (Principle IV — private by default)

RLS enabled on all `public` tables. Policies (conceptual):

- **profile**: user may select/update/delete only where `id = auth.uid()`.
- **loadout**: owner-only for select/insert/update/delete — `owner_id = auth.uid()`.
  (No public read policy — private by default, FR-017.)
- **share_link**: owner-only for insert/update(revoke)/delete/select where
  `owner_id = auth.uid()`.
- **Public shared read (FR-019)**: viewers are unauthenticated, so RLS cannot key on
  `auth.uid()`. Resolve shares through a **`SECURITY DEFINER` function**
  `get_shared_loadout(token text)` that returns the loadout **only if** a matching
  `share_link` exists with `is_active = true`. This exposes exactly the shared build
  (read-only, no account — FR-019) without opening a blanket public read policy on
  `loadout`. Revoking (is_active=false) makes the function return nothing (FR-020).
- **Copy shared to own (FR-021)**: a signed-in viewer calls the same resolver, then
  inserts a new `loadout` with `owner_id = auth.uid()`.

## Account export & delete (FR-014)
- **Export**: `GET /api/v1/account/export` returns the user's profile + all loadouts +
  share links as JSON.
- **Delete**: `DELETE /api/v1/account` deletes the `auth.users` row; `on delete
  cascade` removes profile, loadouts, and share links.

## Requirement traceability
| Requirement | Where satisfied |
|-------------|-----------------|
| FR-001, FR-005 | Selection jsonb shape + domain slot-fit validation |
| FR-002–004, FR-006 | `lib/domain` over the loaded game model (not DB) |
| FR-007–009 | Game reference data (§1) + title_id/data_version on loadout |
| FR-011–013 | Supabase auth + profile + RLS owner-scoping |
| FR-014 | account export/delete + cascade |
| FR-015–017 | loadout table (private by default via RLS) |
| FR-018–021 | share_link + `get_shared_loadout` resolver |
