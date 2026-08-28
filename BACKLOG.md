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

### BUG: checking a material/piece doesn't mark it acquired — RIGHT-SIZED 2026-08-06
**Resolution (2026-08-06):** browser-local persistence works and is now locked by
regression e2e — materials, **partial** quantities, and the **piece-crafted** toggle all
persist across reload (`tests/e2e/plan-progress.spec.ts`). The misleading `/plan` copy that
promised account sync ("or your account when signed in") was corrected to browser-local
truth. The genuine remaining gap — goals/progress never reach a signed-in user's account —
is carved out as its own future feature (see **Cloud goal sync** below).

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

### ENHANCEMENT: partial-material slider ("3 of 5") — DONE 2026-08-06
Show/record having *some* of a material, not just all-or-nothing.
**Done (2026-08-06):** `setCollected` pure helper (unit-tested in
`tests/unit/planner-progress.test.ts`) + a 0..required range slider in
`components/planner/Checklist.tsx` bound to `collected[itemId]` showing `N/required`, wired
via an `onSetMaterialQty` handler in `app/plan/[goalId]/page.tsx`. The progress meter already
summed `min(qty, required)`, so it reflects partial counts for free. e2e covers set-partial +
persist-on-reload.
- **Good news:** the data model already supports it — `GoalProgress.collected` is
  `Record<itemId, number>` (a quantity), and `computeProgress` already derives
  `collected`/`remaining`/`percent` from it (`lib/domain/planner/progress.ts`). So
  this is **mostly a UI change**: replace the binary checkbox in
  `components/planner/Checklist.tsx` with a quantity control (slider/stepper, 0..required)
  bound to `collected[itemId]`, showing `N/required`. Swap `onToggleMaterial(itemId,
  done)` for `onSetMaterialQty(itemId, qty)` in `app/plan/[goalId]/page.tsx`. The
  progress meter already sums `min(qty, collected)`, so it updates for free. Do this
  together with the bug fix (both touch the same progress path).

### ENHANCEMENT: crafting a piece ticks off its materials — DONE 2026-08-06 (revised 2026-08-11)
Ticking a piece as crafted credits that piece's materials toward completion, since crafting
means you obtained (and used) them. **Revised (2026-08-11):** `computeProgress` combines
hand-gathering and crafted pieces per material as
`obtained = min(required, max(gathered, craftedContribution))`, where `craftedContribution`
sums only the materials the crafted pieces actually use, and the checklist slider now shows
`obtained` (not just the hand-gathered count). This gives the behaviour the user asked for:
crafting a piece whose materials you **already have** moves neither the slider nor the meter
(no double-count), crafting a piece you **haven't gathered** raises its material sliders to the
piece's requirement, and crafting only ever credits the materials that piece uses. The old
additive `applyCraftedMaterials` helper (which double-counted and clobbered manual values on
un-craft) was removed. The materials table was retitled **"Materials still needed"**, shows
**remaining** (required − obtained) quantities that dynamically shrink as pieces are
ticked/materials gathered, and **sorts fully-gathered materials to the bottom**; finished
materials are struck through, crafted pieces struck in the by-piece list, and the list
collapses to a "ready to craft" badge once nothing is outstanding.

## Cloud goal sync (future feature) — carved out 2026-08-06

Goals + acquisition progress are currently **browser-local only**. The server side already
exists — `app/api/v1/goals/**` (create/list/get/update/**progress**) and the RLS-scoped
`goal` table (`supabase/migrations/0004_goals.sql`) — but **no client code calls it**; every
creation path uses `createGoal(window.localStorage, …)` and the detail page reads localStorage.

To ship account-backed goals (cross-device, survives cleared storage), promote to a
`specs/NNN-*` feature: make goal create/list/load/progress auth-aware (cloud when signed in,
localStorage when signed out), mirroring how loadouts already do dual local/cloud persistence,
plus a one-time local→cloud migration on sign-in. Start with a failing test per Principle II.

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
- **Missing decorations on some builds (reported 2026-08-06) — DONE 2026-08-06:** the deco
  parser required a trailing size digit, so size-less combo decos ("Critical/Protection Jewel",
  always 4-slot) were silently dropped. Fixed `parseDecos` to accept them (default size 4,
  canonicalise to "<name> 4") while still skipping "No Jewel" empties. Under-filled slots
  202→85 (the rest are genuine empty slots); 0 unresolved decos. Regression test in
  `tests/unit/guides/import.test.ts`.

### Coverage gaps in build data (reported 2026-08-06)
- **Light Bowgun / Heavy Bowgun / Gunlance — DONE 2026-08-06:** root cause was `weaponIdFromText`
  doing a first-match substring scan — "Gunlance" contains "Lance", "Bowgun" contains "Bow" — so
  those weapons' progression/Safi/Steam builds were mislabelled (Gunlance→Lance, Bowguns→Bow),
  leaving each with only its (hardcoded-key) Fatalis builds. Switched to whole-word matching:
  Gunlance 8→14, LBG 12→47, HBG 11→47 (now across Steam/Safi/MR★), and Bow 118→47 / Lance 35→29
  corrected. Regression test locks it.
- **Charge Blade — DONE 2026-08-06:** parsed `charge-blade.md` (same card format) into the
  transform — Progression → MR★ rank checkpoints, Impact/Elemental/Focusless → endgame tiers,
  "(Alatreon)" element sets also tag the Alatreon counter. CB **6→63** builds spanning
  MR★1/3/5/6 + Fatalis + Safi; 0 unresolved. Regression test added.
- **Dual Blades — DONE 2026-08-11:** parsed `dual-blades.md` into the transform. Two format
  quirks handled: fields are `**Key:**` (colon inside the bold — normalised before parsing) and
  decorations are a single flat list, not slotted per piece — so these 28 cards are **partial**
  fidelity with the deco list + damage readout preserved in `notes` (never fabricated per-slot).
  A `dbCheckpoints` mapper reads the guide's story ACTS: base-game/HR endgame → HR-clear +
  `rank-hr-endgame`; Iceborne Act I → `story-mr-early` + `rank-mr-1`; Acts II–III → `story-mr-story`
  + `rank-mr-2/3`; Act IV splits its two variants — 4.4.1 Rathalos Mastery (accessible decos) →
  `rank-mr-4`, 4.4.2 Velkhana Divinity (all-HR decos, Velkhana-gated) → `rank-mr-5` — so its 11
  cards spread across two rungs. Postgame prose + Frostcraft damage-graph sections have no cards
  and are skipped. DB now spans **hr-endgame → mr-1 → mr-2 → mr-3 → mr-4 → mr-5 → Safi** on the
  rank axis (45 DB builds total: 3 base-game + 28 guide + 14 Safi) and the mid-MR story stages it
  previously lacked (was base-game HR + Safi only). Total builds 443→471; 0 unresolved.
  Regression test in `tests/unit/guides/import.test.ts`.
  - **§6 endgame matrix (added 2026-08-11):** §6 ("archetype × element tiers") is the full endgame
    section — 4 playstyle archetypes (Standard, Frostcraft, Dragonvein Awakening, Transcendence) ×
    6 elements = **24 sets** (many Kjárr, Taroth, Safi's Hellclaws, Alatreon Madness, and Fatalis
    Dual Skies picks, on Velkhana/Fatalis/Safi armour). The per-piece gear cards are image-only in
    the source doc (not transcribed), so each is a **partial** build: weapon resolved, armour kept
    as the named set (→ set bonuses), archetype skills + per-element pick in notes; armour is never
    fabricated. All 24 sit at `rank-endgame-fatalis` + `story-post-fatalis`. DB total 45→69 builds.
  - **§5 postgame weapons (added 2026-08-11):** a full re-crawl of the source doc found 7 weapons
    the curated markdown had skipped (§5 "no build card images"): the Guiding-Lands weapons
    **Bergel Vetra**, **Demonlord Hellfists**, **Lightbreak Twins** (which fill the `rank-mr-6` rung),
    the elemental Safi claws **Safi's Aquaclaws / Boltclaws / Frostclaws**, and the Act II
    **Asefar al-Nasr II**. Gear cards are image-only, so these are partial builds (weapon resolved,
    guide-wide baseline skills, armour unspecified). DB now spans an unbroken rank ladder
    hr-endgame → mr-1…mr-6 → Safi → Fatalis. DB total 69→76.
  - **Genuinely absent (source-limited, not parsing gaps):** DB still has no `rank-mr-transitional`
    (transitional.md lists DB as a table row, not a gear card), no `rank-mr-50` (no card at that
    exact rung), and no `rank-endgame-steam` (the DB imgur album was deleted, per
    steam-launch-endgame.md). These render as honest "no curated build" gaps; gear is never invented.
- **Alatreon — partially addressed; deeper parse blocked on a model decision.** CB now
  contributes 1 explicit anti-Alatreon set. The bulk lives in `anti-alatreon-builds.md` (7 melee
  sets), but those are text-sourced, weapon-AGNOSTIC armour sets (partial fidelity, no weapon).
  The bundle currently requires every build to resolve a weapon (import test asserts 0 unresolved
  refs including the weapon), so ingesting weapon-less partial builds needs a small model change
  first: make `weapon` optional for partial builds and adjust the resolve-rate invariant to
  exclude it. Then parse `anti-alatreon-builds.md` + the Alatreon prose in `hard-hunt-builds.md`.

## Improve builds (future)

Idea captured 2026-07-30: "improve builds". To expand on later.
