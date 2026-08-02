# Contract: Guides data bundle + reused endpoints

Feature 003 is **read-only** and adds **no new REST endpoints**. Its primary contract is the
**guides.json data bundle** (validated by a JSON Schema); the two hand-offs reuse existing
versioned `/api/v1/*` contracts. This document is the authoritative shape both the import transform
(producer) and the `/guides` UI + `lib/domain/guides` (consumers) agree on.

## 1. Data contract — `data/mh-world/<version>/guides.json`

Validated at build/release time against `data/schema/guides.schema.json` (Ajv) plus a
referential-integrity pass (every `refId` resolves in `gamedata.json` **∪ `gamedata-supplement.json`**
(D9), or the ref is explicitly `unresolved`). Shape (see [data-model.md](../data-model.md) for field
semantics):

```jsonc
{
  "title": { "id": "mh-world", "name": "Monster Hunter: World", "dataVersion": "…" },
  "provenance": {
    "gamedataVersion": "be73622",
    "sources": [ { "name": "…", "url": "…" } ],
    "generatedAt": "…",
    "license": "Game data © Capcom; see NOTICE"
  },
  "weapons": [ { "id": "charge-blade", "name": "Charge Blade" } ],
  "checkpoints": [
    { "id": "rank-mr-6star", "axis": "rank", "order": 90, "label": "MR★ 6",
      "rankTier": "MR", "starLevel": 6 },
    { "id": "rank-endgame-fatalis", "axis": "rank", "order": 130, "label": "Fatalis endgame",
      "rankTier": "MR", "endgameTier": "fatalis" },
    { "id": "story-post-alatreon", "axis": "story", "order": 80, "label": "Post-Alatreon",
      "milestone": "alatreon" },
    { "id": "counter-alatreon", "axis": "counter", "label": "Alatreon",
      "targetMonster": "alatreon" }
  ],
  "builds": [
    {
      "id": "cb-fatalis-impact-01",
      "weaponId": "charge-blade",
      "checkpointIds": ["rank-endgame-fatalis", "counter-fatalis"],
      "fidelity": "full",
      "weapon": { "refId": "w_1234", "label": "True Fatalis Charger" },
      "armor": [
        { "slot": "head", "refId": "a_1", "label": "Fatalis Helm β+",
          "decorations": [ { "refId": "d_1", "name": "Expert Jewel+ 4", "size": 4 } ] }
      ],
      "charm": { "refId": "c_1", "label": "Challenger Charm V" },
      "skills": [ { "name": "Weakness Exploit", "level": 3 } ],
      "setBonuses": [ { "name": "Fatalis Legend", "active": true } ],
      "attribution": { "source": "mhchargeblade.net", "url": "…", "uncertainFields": [] },
      "provenanceTier": "fatalis"
    },
    {
      "id": "alatreon-melee-ol-reliable",
      "weaponId": "…", "checkpointIds": ["counter-alatreon"],
      "fidelity": "partial",
      "weapon": { "label": "any melee", "swappableElement": "ice|fire" },
      "armor": [ { "slot": "head", "refId": "a_9", "label": "Velkhana Helm β+" } ],
      "charm": { "refId": "c_2", "label": "Challenger Charm V" },
      "skills": [ { "name": "Critical Element", "level": 1 } ],
      "attribution": { "source": "u/Boodendorf", "url": "…" }
    }
  ],
  "counterGuidance": [
    {
      "id": "cg-kulve", "targetMonster": "kulve-taroth",
      "bringElement": [ { "element": "thunder", "swappable": true } ],
      "resist": { "elements": ["fire"], "notes": "Fire Res ~20+" },
      "mantles": ["Temporal", "Rocksteady"],
      "keySkills": [ { "name": "Partbreaker" }, { "name": "Health Boost", "level": 3 } ],
      "mechanic": "Break 15+ parts before enrage; soften the red-hot chest; dodge the ceiling collapse.",
      "attribution": { "source": "Game8 / GameWith", "url": "…" }
    }
  ]
}
```

**Producer** (`scripts/import-data/`): emits this from `docs/curated-builds/*.md` + a gap report.
**Consumers**: `lib/data/guides.ts` (loader), `lib/domain/guides/*` (resolve/order/fidelity), the
`/guides` pages. Schema changes for unrelated titles are forbidden (SC-007) — the schema is generic.

### Invariants (enforced by schema + integrity pass)
- `checkpoints[].axis ∈ {rank, story, counter}`; `(axis, order)` unique for rank/story.
- Every `builds[].checkpointIds[]` and `weaponId` resolve within the bundle.
- Every `refId` resolves in the sibling gamedata bundle **∪ `gamedata-supplement.json`** (D9), or the
  ref has `unresolved: true` + `label`.
- `fidelity = full` ⇒ armor slots carry `decorations`; all core refs resolved (else downgraded to
  `partial` by the transform, logged in the gap report).
- `fidelity = partial` ⇒ no `decorations`; `skills[]` still present.
- Each build and each counterGuidance carries `attribution`.

## 2. Reused endpoints (hand-offs — no new contracts)

- **Open in builder** (US3 / FR-011/012): client seeds the builder from a GuideBuild using the same
  draft-seed path the app already uses for share-decode / `GET /api/v1/loadouts/from-goal/{id}`
  (loadout draft shape). No guide-specific endpoint; editing operates on the copy.
- **Set as goal** (US4 / FR-013): `POST /api/v1/goals` with a goal built from the GuideBuild snapshot
  (via `lib/server/goal-input.ts`), identical to creating a goal from a loadout/share. Auth-gated as
  today; browsing guides needs no auth (FR-017).

No changes to the `/api/v1` OpenAPI surface are required for v1.
