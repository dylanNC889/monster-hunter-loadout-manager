# Feature Specification: Build Progression Guides

**Feature Branch**: `003-build-progression-guides`

**Created**: 2026-07-30

**Status**: Draft

**Input**: User description: "A standalone, curated, weapon-based build-progression section (its own /guides area) that shows recommended builds at checkpoints along two axes: rank/star level (LR → HR → MR star tiers) AND story milestone (monster beaten). Builds feed the builder ('open in builder') and the planner ('set as goal'). Data is curated, per-title, versioned, read-only reference data. Builds come at two fidelity levels — full (gear + decorations + skills) and partial (armour set + skills, no per-slot decorations). Includes counter/hard-hunt builds for the toughest fights (Alatreon, Fatalis, Safi, Kulve, Arch-Tempered) as their own checkpoint category. Depends on Feature 001 and integrates with Feature 002. The guides area is optional and independent."

## Dependencies

- **Feature 001 (Loadout Manager)**: guide builds are expressed in terms of the same gear
  (weapon, armor, decorations, charm) and the same bundled per-title reference data. "Open in
  builder" hands a guide build to the loadout builder as a starting point.
- **Feature 002 (Build Planner)**: "set as goal" turns a guide build into a planner goal, reusing
  the goal/snapshot mechanic. The guides area is a distinct, optional part of the app — the loadout
  manager and planner are each fully usable without ever opening a guide.

## Clarifications

### Session 2026-07-30

- Q: How should monster counter guidance with no concrete gear (Kulve / Arch-Tempered templates) be
  modeled? → A: A separate **Counter Guidance** entity attached to the target monster, distinct from
  gear-bearing Guide Builds and shown alongside any concrete counter builds.
- Q: What checkpoints should the rank/star axis expose? → A: **Full curated granularity** — LR tiers
  → HR → Early/Mid-MR → MR★ 1–6★/MR50 → endgame tiers (Steam-launch → Safi'jiiva → Fatalis).
- Q: Which monsters form the counter/hard-hunt category in v1? → A: **All curated hard hunts** —
  Alatreon, Fatalis, Safi'jiiva, Kulve Taroth, all 8 Arch-Tempered elders (Velkhana, Namielle,
  Teostra, Kushala Daora, Nergigante, Vaal Hazak, Kirin, Lunastra), and the special hunts (Furious
  Rajang, Raging Brachydios, Frostfang Barioth, Ruiner Nergigante).
- Q: What is in scope for v1 beyond browse → view → open-in-builder → set-as-goal? → A: **Nothing
  extra (lean v1)** — no search/filter, user-submitted builds, or ratings/comments; those are
  explicitly deferred to a future iteration.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Browse recommended builds for a weapon along its progression (Priority: P1)

A player picks a weapon and a game title and browses the curated recommended builds laid out along
the game's progression, so they can see what to aim for at their current point in the game.

**Why this priority**: Browsing curated builds by weapon and checkpoint is the reason the guides
area exists; it is a viable product on its own even before any builder/planner hand-off.

**Independent Test**: Choose a weapon for a supported title, confirm the guides area lists the
curated builds for that weapon grouped by checkpoint, in a sensible progression order, with each
build showing the checkpoint it belongs to.

**Acceptance Scenarios**:

1. **Given** a supported title and a chosen weapon, **When** the player opens the guides area,
   **Then** they see the curated builds for that weapon organized by checkpoint.
2. **Given** a weapon with builds across multiple checkpoints, **When** the player views the list,
   **Then** builds are ordered along the progression (earlier checkpoints before later ones).
3. **Given** a checkpoint that has no curated build for the chosen weapon, **When** the player views
   that checkpoint, **Then** the gap is shown as "no curated build" rather than an empty or invented
   entry.

---

### User Story 2 - View a recommended build's full details (Priority: P1)

For any recommended build, the player sees its full contents — weapon, armor pieces, decorations,
charm, resulting skills, set bonuses — plus the checkpoint it targets, its data fidelity, and its
source attribution.

**Why this priority**: A build listing is only useful if the player can see what the build actually
is. Together with US1 this is the guides MVP.

**Independent Test**: Open a build sourced from a full (screenshot) transcription and confirm every
gear piece, decoration, skill and set bonus is shown; open a partial (text-sourced) build and
confirm it shows its armor set and skills and clearly indicates that per-slot decorations are not
part of the curated data.

**Acceptance Scenarios**:

1. **Given** a full-fidelity build, **When** the player opens it, **Then** all gear pieces, per-slot
   decorations, charm, skills, and any set bonuses are displayed.
2. **Given** a partial-fidelity build, **When** the player opens it, **Then** its armor set and
   skills are displayed and the build is clearly labeled as not carrying per-slot decorations
   (rather than showing empty slots as if they were intentional).
3. **Given** any build, **When** the player views it, **Then** its checkpoint(s), the game title/
   version it applies to, and its source attribution are shown.
4. **Given** a build with an illegible or uncertain field in the source, **When** the player views
   it, **Then** that field is marked as uncertain rather than presented as confirmed.

---

### User Story 3 - Open a guide build in the builder (Priority: P2)

The player sends a recommended build into the loadout builder as a starting point, then tweaks it.

**Why this priority**: Turns a static recommendation into something the player can own and adapt;
depends on being able to view a build (US2) and on Feature 001.

**Independent Test**: From a full build, choose "open in builder" and confirm the builder opens
pre-populated with that build's gear; from a partial build, confirm the builder pre-populates the
known gear/skills and leaves the unknown decoration slots empty without fabricating them.

**Acceptance Scenarios**:

1. **Given** a full-fidelity build, **When** the player chooses "open in builder", **Then** the
   builder opens pre-populated with that exact build.
2. **Given** a partial-fidelity build, **When** the player opens it in the builder, **Then** the
   known gear and skills are pre-filled and the unspecified decoration slots are left empty (nothing
   is invented).
3. **Given** a build opened in the builder, **When** the player edits it, **Then** the curated guide
   build itself is unchanged (the builder works on a copy).

---

### User Story 4 - Set a guide build as a planner goal (Priority: P2)

The player turns a recommended build into a planner goal so the planner shows what it takes to reach
it (materials, sources, rank/quest gating).

**Why this priority**: Connects the guides to the acquisition-planning value of Feature 002; depends
on US2 and on Feature 002.

**Independent Test**: From a guide build, choose "set as goal", open the planner, and confirm a goal
exists capturing that build, independent of the guide.

**Acceptance Scenarios**:

1. **Given** a guide build and a signed-in player, **When** they choose "set as goal", **Then** a
   planner goal is created capturing that build.
2. **Given** a goal created from a guide, **When** the underlying curated data is later updated,
   **Then** the existing goal does not silently change (it is a snapshot, consistent with Feature 002).

---

### User Story 5 - Find counter builds for a tough hunt (Priority: P2)

The player looks up recommended builds and counter guidance for a specific hard monster (e.g.
Alatreon, Fatalis, Safi'jiiva, Kulve Taroth, an Arch-Tempered elder) so they know what to bring.

**Why this priority**: The hardest hunts are exactly when players seek build advice; this is the
"target monster" checkpoint category and a distinct, high-value entry into the guides.

**Independent Test**: Select a tough monster and confirm the guides show the counter builds and/or
counter guidance for it (recommended element, resistances, key skills), and that where a concrete
per-weapon counter build exists it is shown as a build.

**Acceptance Scenarios**:

1. **Given** a monster that has curated counter builds, **When** the player selects it, **Then**
   those builds are listed under that monster.
2. **Given** a monster whose curated data is counter *guidance* (recommended element, resistances,
   mantle, key skills) rather than a full gear set, **When** the player selects it, **Then** that
   guidance is shown, clearly distinguished from a concrete build.
3. **Given** a counter build with an element that can be swapped for the matchup (e.g. ice vs. fire),
   **When** the player views it, **Then** the swappable element is indicated.

---

### User Story 6 - Follow a weapon's progression path (Priority: P3)

The player follows an ordered path for a weapon along a chosen axis (rank/star or story milestone),
seeing the current checkpoint and what comes next.

**Why this priority**: A convenience/navigation layer over US1; valuable but the builds are already
usable without it.

**Independent Test**: For a weapon, choose the rank/star axis and confirm the checkpoints are
presented as an ordered path from the earliest to the endgame, with a clear notion of "next".

**Acceptance Scenarios**:

1. **Given** a weapon and the rank/star axis, **When** the player views the path, **Then** the
   checkpoints are ordered from Low Rank through the Master Rank endgame.
2. **Given** a weapon and the story-milestone axis, **When** the player views the path, **Then** the
   checkpoints are ordered by story progression (monster/quest milestones).

---

### Edge Cases

- A guide build references a gear entity that is missing or renamed in the current title's bundled
  data version — the build must flag the gap, not crash or show a blank.
- The same checkpoint has multiple recommended builds for a weapon (variants) — all are shown.
- A build belongs to more than one axis at once (e.g. an MR-star build that is also a story
  milestone) — it is reachable from both without being duplicated as separate data.
- Partial (text-sourced) builds and monster counter *templates* have no per-slot decorations (and
  templates may have no concrete gear at all) — the UI must represent these honestly rather than as
  incomplete full builds.
- A counter build's element is matchup-dependent (swap ice/fire) — represented as a single build
  with a swappable element rather than fabricated per-element copies.
- Attribution and © Capcom notice must be shown; source-guide credit travels with each build.
- A weapon or checkpoint has no curated data at all — shown as a gap.
- Guides are browsable without an account; "set as goal" (US4) requires sign-in like the planner.

## Requirements *(mandatory)*

### Functional Requirements

**Guides browsing & structure**

- **FR-001**: The system MUST provide a distinct guides area, organized primarily by weapon, that
  lists curated recommended builds for a chosen game title.
- **FR-002**: The system MUST group and order a weapon's builds by checkpoint along a progression,
  supporting at least three checkpoint dimensions: **rank/star level**, **story milestone**, and
  **target monster (counter)**.
- **FR-003**: The system MUST present each weapon's checkpoints in a sensible progression order
  within a chosen axis (earliest to endgame for rank/star; story order for milestones). The
  **rank/star axis MUST expose the full curated granularity**: Low Rank tiers → High Rank →
  Early/Mid Master Rank → MR★ 1–6★ (plus MR50 variants) → endgame tiers (Steam-launch → Safi'jiiva
  → Fatalis). Coarser tiers MUST NOT collapse away the MR★ or endgame-tier distinctions.
- **FR-004**: When a weapon or checkpoint has no curated build, the system MUST show it as a gap and
  MUST NOT fabricate or infer a build.

**Build detail & fidelity**

- **FR-005**: For each build, the system MUST display its gear (weapon, armor pieces, charm), its
  decorations where present, its resulting skills, and any set bonuses.
- **FR-006**: The system MUST support two build fidelity levels — **full** (gear + per-slot
  decorations + skills) and **partial** (armor set + skills, no per-slot decorations) — and MUST
  clearly indicate a build's fidelity so partial builds are not shown as incomplete full builds.
- **FR-007**: For each build, the system MUST display the game title and data version it applies to
  and its source attribution, and MUST mark any field the source recorded as uncertain/illegible.

**Counter / hard-hunt builds**

- **FR-008**: The system MUST let players find recommended builds and/or counter guidance by target
  monster for the hardest hunts, as a distinct checkpoint category. The v1 counter roster MUST cover
  **all curated hard hunts**: Alatreon, Fatalis, Safi'jiiva, Kulve Taroth, the 8 Arch-Tempered elders
  (Velkhana, Namielle, Teostra, Kushala Daora, Nergigante, Vaal Hazak, Kirin, Lunastra), and the
  special hunts (Furious Rajang, Raging Brachydios, Frostfang Barioth, Ruiner Nergigante).
- **FR-009**: The system MUST represent counter entries that are guidance-only (recommended element,
  resistances, mantle, key skills, with no concrete gear set) as a distinct **Counter Guidance**
  entity attached to the target monster — separate from gear-bearing Guide Builds — and show it
  alongside any concrete counter builds for that monster.
- **FR-010**: Where a build's element is matchup-dependent, the system MUST indicate the swappable
  element rather than storing duplicate per-element builds.

**Integration with builder and planner**

- **FR-011**: Users MUST be able to open a guide build in the loadout builder as a pre-populated
  starting point; editing in the builder MUST NOT modify the curated guide build.
- **FR-012**: When a partial build is opened in the builder, the system MUST pre-fill the known gear
  and skills and leave unspecified decoration slots empty (never inventing decorations).
- **FR-013**: Signed-in users MUST be able to set a guide build as a planner goal; that goal MUST be
  a snapshot that does not silently change if the curated data is later updated (consistent with
  Feature 002).

**Data & integrity**

- **FR-014**: Guide builds MUST come from bundled, read-only, per-title reference data that is
  versioned and isolated per title, consistent with the loadout/planner data (Principle III), and
  MUST reference gear entities by stable identifiers rather than copying mutable gear data.
- **FR-015**: When a build references gear missing from the active title's data version, the system
  MUST surface the gap clearly rather than showing empty or incorrect gear.
- **FR-016**: The system MUST display the required game-data attribution/copyright notice for
  curated build content.

**Separation & optionality**

- **FR-017**: The guides area MUST be optional and independent — using the loadout manager or the
  planner MUST NOT require opening a guide, and the guides area MUST be browsable without an account
  (only "set as goal" requires sign-in).

### Key Entities *(include if feature involves data)*

- **Guide Build**: A curated recommended build for a weapon in one title — its gear (by stable IDs),
  decorations (if full fidelity), skills, set bonuses, fidelity level, source attribution, and the
  checkpoint(s) it belongs to. Read-only reference data.
- **Checkpoint**: A point in progression a build is anchored to, on one of three axes — rank/star
  level, story milestone (monster/quest), or target monster (counter). Ordered within its axis.
- **Counter Guidance**: A guidance-only counter entry for a hard monster (recommended element,
  resistances, mantle, key skills) with no concrete gear set — distinct from a Guide Build.
- **Weapon**: The primary organizing dimension of the guides (the game's weapon types).
- **Progression Path**: The ordered sequence of checkpoints for a weapon along a chosen axis.
- **Fidelity Level**: Whether a build carries full per-slot detail or partial (set + skills only).
- **Source / Provenance**: The origin of a build (guide/author) and the title/data version it
  represents, plus per-field uncertainty markers.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a supported title, a player can find a recommended build for their weapon at their
  current progression point in under 1 minute.
- **SC-002**: 100% of curated builds display gear, skills, checkpoint, title/version, fidelity, and
  attribution consistent with the curated source (no fabricated gear or decorations).
- **SC-003**: Every hard hunt in the curated counter roster — Alatreon, Fatalis, Safi'jiiva, Kulve
  Taroth, the 8 Arch-Tempered elders, and the 4 special hunts (Furious Rajang, Raging Brachydios,
  Frostfang Barioth, Ruiner Nergigante) — is reachable by target monster and shows either concrete
  counter builds or clearly-labeled Counter Guidance.
- **SC-004**: A player can turn a recommended build into a builder starting point or a planner goal
  in a single action, and 100% of the time the curated guide build is left unchanged afterward.
- **SC-005**: For any weapon and axis, the presented checkpoints form an unbroken, correctly ordered
  progression (Low Rank → Master Rank endgame for rank/star), with gaps shown as gaps.
- **SC-006**: A player can complete the entire loadout-manager and planner experience without ever
  opening the guides area (the guides are verifiably optional).
- **SC-007**: Adding a new supported title requires supplying only that title's curated build data,
  with no change to existing titles or to the guides logic.

## Assumptions

- **Title scope**: Monster Hunter: World (Iceborne) is the only supported title at launch (all
  current curated data is MHW:IB); the design stays multi-title-ready per the constitution.
- **Data source**: the shipped guides dataset is a cleaned, versioned, per-title reference bundle
  derived from the working transcriptions in `docs/curated-builds/` (restructuring those
  transcriptions into the reference bundle is part of this feature's data-model work, not a
  separate feature). The transcriptions' two fidelity levels and their attribution/uncertainty
  markers carry through.
- **Counter templates** *(confirmed in clarification)*: monster-level counter *guidance*
  (element/resistance/mantle/skills with no gear — e.g. the Kulve and Arch-Tempered templates) is a
  distinct **Counter Guidance** entity attached to its target monster and shown alongside any
  concrete counter builds; it is not modeled as a gearless "build".
- **Out of scope for v1** *(confirmed in clarification)*: search/filter across builds,
  user-submitted/community builds, and ratings/comments are deferred to a future iteration. v1 is
  browse → view → open-in-builder → set-as-goal over curated, read-only data only.
- **Checkpoint membership**: a build may belong to more than one axis (e.g. an MR-star build that is
  also a story milestone); it is stored once and reachable from each relevant axis.
- **Read-only**: guide builds are never edited by users; "open in builder" and "set as goal" always
  operate on copies/snapshots, so curated data and any derived loadout/goal are independent.
- **Accuracy caveat**: curated builds carry the same accuracy/provenance caveats as the gear/planner
  bundles; gaps and uncertain fields are surfaced (FR-004, FR-007, FR-015) rather than hidden.
- **Element-swap builds** (e.g. anti-Alatreon ice/fire) are one build with a swappable element, not
  duplicated per element.
