# Quickstart & Validation: Build Progression Guides

How to build the guides bundle and validate the feature end-to-end. Assumes the 001/002 dev
environment is already set up (Node 20+, deps installed, `.env` configured for cloud-or-local mode).

## Prerequisites

- Existing gamedata bundle present: `data/mh-world/mhwd-be73622/gamedata.json` (guide gear ids
  resolve against it).
- Curated source content: `docs/curated-builds/*.md`.

## Build the guides bundle

```bash
# Transform curated markdown → guides.json (resolve gear names→ids, emit gap report)
npm run import:guides            # scripts/import-data — new script
# Validate the bundle against the schema + referential integrity
npm run validate:guides          # Ajv (guides.schema.json) + refId integrity pass
```

Expected: `data/mh-world/mhwd-be73622/guides.json` written; a **gap report** printed listing every
unresolved gear ref and every `full → partial` downgrade. Validation exits non-zero on a schema or
integrity failure (a `refId` that neither resolves nor is flagged `unresolved`).

## Run the app

```bash
npm run dev        # http://localhost:3000  → open /guides
```

## Validation scenarios (map to user stories)

Run these as Playwright + axe e2e specs and/or manually.

1. **US1 — Browse by weapon/checkpoint**: open `/guides`, pick a weapon, confirm its builds are
   grouped by checkpoint and ordered earliest→endgame on the rank axis; a checkpoint with no build
   shows a "no curated build" gap (FR-004). *Pass = ordered list + visible gap.*
2. **US2 — Build detail + fidelity + attribution**: open a `full` build → all gear, per-slot
   decorations, charm, skills, set bonuses shown; open a `partial` build → armor set + skills shown
   with a clear "no per-slot decorations" fidelity badge (FR-006); both show checkpoint(s),
   title/version, and source attribution; an uncertain field is marked (FR-007).
3. **US3 — Open in builder**: from a `full` build, "open in builder" pre-populates the exact build;
   from a `partial` build, known gear/skills pre-fill and deco slots are **empty** (nothing invented,
   FR-012); edit in the builder and confirm the guide build is unchanged (FR-011).
4. **US4 — Set as goal**: signed in, "set as goal" creates a planner goal capturing the build; it
   appears under `/plan`; a later guides-bundle change does not alter the existing goal (FR-013).
   Signed out, browsing still works but "set as goal" prompts sign-in (FR-017).
5. **US5 — Counter by monster**: open `/guides/counter/alatreon` → concrete anti-Alatreon builds
   listed; open a monster whose curated data is guidance-only (e.g. `kulve-taroth`) → Counter
   Guidance panel (element/resist/mantle/skills/mechanic) shown, clearly distinct from a build
   (FR-008/009); an element-swap build shows the swap option (FR-010). Confirm the full roster
   (Alatreon, Fatalis, Safi, Kulve, 8 AT elders, 4 specials) is reachable (SC-003).
6. **US6 — Progression path**: for a weapon, switch axis rank↔story; confirm checkpoints reorder and
   present an unbroken LR→MR-endgame path (rank) / story order (story) with a clear "next" (SC-005).

## Optionality / integrity checks (non-UI)

- **Code-split (FR-017/SC-006)**: load a manager or planner page and confirm `guides.json` is **not**
  fetched (network panel / bundle analysis); the guides bundle loads only under `/guides`.
- **Multi-title (SC-007)**: adding a second title = supply its `guides.json` only; no change to the
  schema or `lib/domain/guides`.
- **Integrity (FR-014/015)**: `npm run validate:guides` passes; the gap report is reviewed and every
  unresolved ref is either fixed in the transform or intentionally surfaced in the UI.

## Unit-test focus (test-first — `lib/domain/guides`)

- `resolve.ts`: name→id resolution + normalizations (deco `+`/size, `[phial]` strip, head-piece
  shorthand); unresolved refs flagged, not dropped.
- `checkpoints.ts`: correct ordering per axis; multi-axis build reachable from each axis once.
- `fidelity.ts`: full vs partial builder-seed shaping (empty deco slots for partial).
- import transform: `full → partial` downgrade when a required piece can't resolve; skill-parity
  assertion for `full` builds against the existing `lib/domain` engine.
