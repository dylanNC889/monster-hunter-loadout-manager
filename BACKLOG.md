# Backlog

Rough ideas captured for later — not yet specified. Promote to a `specs/NNN-*`
feature (via `/speckit-specify`) when ready to build.

## Suggested builds for story progression points

Have the **builder** (and, indirectly, the **planner**) suggest a recommended
loadout for certain points in the game's progression — e.g. "a solid build for
early High Rank," or a good set to aim for after a given key quest / hunter rank.

Sketch / open questions to flesh out:
- **Anchor points**: what defines a "point in the story"? Hunter rank tier
  (LR/HR/MR), a specific unlock quest, or curated milestones?
- **Where the suggestions come from**: hand-curated per title, or derived from the
  data (e.g. best available gear at a rank by defense/skills)? Curated is simpler
  and more trustworthy for v1.
- **Builder integration**: a "Suggested builds" entry that loads a suggestion into
  the builder as a starting point (then the user tweaks it).
- **Planner integration**: a suggested build is naturally a goal — "set this
  suggestion as a goal" ties straight into Feature 002, so the planner shows what
  it takes to reach it. This is the "indirect" link the idea refers to.
- **Data**: suggestions are per-title, versioned, read-only reference data — same
  Game-Data Integrity discipline as gear/planner bundles (Principle III).
- Depends on Feature 002 (goals) for the "set as goal" hand-off; do this after 002
  is complete.
- **Direction (discussed):** a standalone, curated, **weapon-based** progression
  section (its own `/guides` area) that feeds the builder ("open in builder") and
  planner ("set as goal"). Checkpoints on two axes: rank/star level and story
  milestone (monster beaten). Source guides collected in
  [docs/build-progression-sources.md](docs/build-progression-sources.md).
  *(Now specified/planned as Feature 003 — see `specs/003-build-progression-guides/`.)*

## Planner (Feature 002) — fix + enhancement (reported 2026-07-30)

### BUG: checking a material/piece doesn't mark it acquired
Reported: ticking the checklist doesn't actually record acquisition.
Triage (2026-07-30): the domain + local-mode handler read as correct —
`app/plan/[goalId]/page.tsx` `toggleMaterial` sets `collected[itemId] = required`
and `updateGoal(localStorage, …)` persists `progress` faithfully. **The concrete
gap: the entire `/plan` UI is localStorage-only and NEVER calls the cloud progress
endpoint `PATCH /api/v1/goals/[id]/progress`** (grep: no UI fetch to it). So for a
**signed-in / cloud goal**, progress marking isn't wired at all (and the local-only
detail page likely can't load a cloud goal). Most consistent with the report if the
user is signed in.
- **Fix (later):** start with a **regression test** (constitution II: bug fix →
  failing test first). Reproduce in the actual mode used (local vs cloud). Wire the
  cloud path: `persistProgress` should `PATCH /api/v1/goals/[id]/progress` when the
  goal is cloud-owned (and the detail page should load cloud goals), mirroring how
  loadouts handle dual local/cloud persistence. If it also fails in local mode,
  debug the `setGoal`→`computeProgress` re-render there.

### ENHANCEMENT: partial-material slider ("3 of 5")
Show/record having *some* of a material, not just all-or-nothing.
- **Good news:** the data model already supports it — `GoalProgress.collected` is
  `Record<itemId, number>` (a quantity), and `computeProgress` already derives
  `collected`/`remaining`/`percent` from it (`lib/domain/planner/progress.ts`). So
  this is **mostly a UI change**: replace the binary checkbox in
  `components/planner/Checklist.tsx` with a quantity control (slider/stepper, 0..required)
  bound to `collected[itemId]`, showing `N/required`. Swap `onToggleMaterial(itemId,
  done)` for `onSetMaterialQty(itemId, qty)` in `app/plan/[goalId]/page.tsx`. The
  progress meter already sums `min(qty, collected)`, so it updates for free. Do this
  together with the bug fix (both touch the same progress path).

## Guide section (future)

Idea captured 2026-07-30: add a "guide section". To expand on later.

## Feature 003 guides — follow-ups (2026-07-30)

- **Parse the marquee counters** (Alatreon, Fatalis, Safi'jiiva, Kulve Taroth): the
  target-monster axis currently covers only the 12 compact AT/special templates in
  `hard-hunt-builds.md`. Alatreon/Fatalis/Safi/Kulve use longer prose sections there (and
  Alatreon has dedicated melee sets in `anti-alatreon-builds.md`) — parse them into
  CounterGuidance + concrete anti-builds. Alatreon is the #1 counter fight, so highest value.
- **Story-axis + CB anti-monster in the import transform:** parse `dual-blades.md` (true
  story-stage data) and the Charge-Blade anti-monster matrix in `charge-blade.md`; currently
  the story axis is derived coarsely from rank tier and CB isn't parsed.
- **Missing decorations on some builds (reported 2026-08-06):** some build progression
  builds are missing bits — certain decorations aren't being shown in the guide build detail.
  Not yet triaged; investigate where decos drop out (parse in `scripts/import-data/guides.ts`
  vs. render in `components/guides/BuildDetail.tsx`).

### Coverage gaps in build data (reported 2026-08-06)
Not yet triaged.
- **Charge Blade / Dual Blades:** no builds (besides Safi'jiiva) show up on the rank/star filter.
- **Light Bowgun / Heavy Bowgun / Gunlance:** no builds besides Fatalis.
- **Alatreon:** a lot of Alatreon builds missing — big breakpoint fight, so high value.

## Improve builds (future)

Idea captured 2026-07-30: "improve builds". To expand on later.
