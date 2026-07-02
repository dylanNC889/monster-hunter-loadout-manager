# Feature Specification: Build Target Planner

**Feature Branch**: `002-build-planner`

**Created**: 2026-06-29

**Status**: Draft

**Input**: User description: "A separate part of the app from the loadout manager: a build target planner. A player designates a build as a goal, and the app shows the materials needed, where to get those materials, and what hunter rank / quest is required to unlock them. Some players already own their gear and only want the loadout manager, so the planner must be optional and independent."

## Dependencies

- **Feature 001 (Monster Hunter Loadout Manager)**: This feature reuses the
  loadout/gear concept and the bundled per-title reference data defined in 001. A
  "goal build" is expressed in terms of the same gear (weapon, armor, decorations,
  charm). The planner is a distinct, optional part of the app — the loadout manager
  is fully usable without ever creating a goal.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Set a build as a target goal (Priority: P1)

A player who does not yet own all the gear designates a build as a goal to work
toward. They create the goal from a saved loadout, from a shared build, or by
assembling a target directly in the planner, for a chosen game title.

**Why this priority**: Nothing else in the planner exists without a goal to plan
for. It is the entry point and a demoable slice on its own (define and store a
target build).

**Independent Test**: Create a goal from a saved loadout, reopen the planner later,
and confirm the goal persists with the exact target gear captured.

**Acceptance Scenarios**:

1. **Given** a saved loadout, **When** the player marks it as a goal, **Then** a
   goal is created capturing that build's gear for its title.
2. **Given** a shared build link, **When** the player turns it into a goal, **Then**
   the goal captures that build independently of the original owner.
3. **Given** an empty planner, **When** the player assembles a target build
   directly, **Then** they can save it as a goal without ever using the loadout
   manager's save flow.
4. **Given** an existing goal, **When** the source loadout is later edited, **Then**
   the goal does not change unless the player explicitly re-syncs it.

---

### User Story 2 - See the materials needed for a goal (Priority: P1)

For a chosen goal, the player sees, per craftable gear piece, the required
materials and quantities (plus forge/upgrade cost), and an aggregated, deduplicated
total of everything the whole build requires.

**Why this priority**: "What do I need to make this?" is the core question the
planner answers. Together with US1 it is the planner's MVP.

**Independent Test**: Open a goal whose pieces have known recipes and confirm the
per-piece materials and the aggregated grand-total list match the known-correct
values, including shared materials summed across pieces and upgrade steps.

**Acceptance Scenarios**:

1. **Given** a goal with craftable pieces, **When** the player views requirements,
   **Then** each piece lists its materials, quantities, and cost.
2. **Given** a goal whose pieces share a common material, **When** the aggregated
   list is shown, **Then** that material's quantity is summed across all pieces and
   upgrade steps, not duplicated.
3. **Given** a goal containing a non-craftable item (e.g., event/drop-only),
   **When** requirements are shown, **Then** that item shows its acquisition method
   instead of a crafting recipe.

---

### User Story 3 - See where to get each material (Priority: P2)

For each required material, the player sees its acquisition source(s): which
monster and method (carve, part break, capture, quest reward) and/or gathering
location, with relevant conditions.

**Why this priority**: Knowing *what* you need is only actionable once you know
*where* to get it. Depends on the materials list (US2).

**Independent Test**: For a goal with materials that have known sources, confirm
each material shows its correct monster/method or location, and that multi-source
materials list all options with the most accessible one indicated.

**Acceptance Scenarios**:

1. **Given** a required material from a monster, **When** the player views it,
   **Then** the source monster and acquisition method are shown.
2. **Given** a material with multiple sources, **When** the player views it,
   **Then** all sources are listed and the lowest-rank / most accessible one is
   indicated.
3. **Given** a material gathered from the environment, **When** the player views it,
   **Then** the gathering location/condition is shown.

---

### User Story 4 - See rank and quest unlock requirements (Priority: P2)

For each gear piece and each required source, the player sees the hunter rank
required (e.g., Low/High/Master rank) and the quest that must be completed to
unlock crafting the piece or to access the monster/material.

**Why this priority**: Progression gating tells the player whether a goal is
reachable now and what stands between them and it. Depends on materials and sources.

**Independent Test**: For a goal with gated pieces, confirm each shows the correct
required rank and unlock quest, and that elements above the player's recorded rank
are flagged as locked.

**Acceptance Scenarios**:

1. **Given** a craftable piece, **When** the player views it, **Then** the required
   hunter rank and unlock quest for forging it are shown.
2. **Given** a material from a monster locked behind a quest/rank, **When** the
   player views it, **Then** the required quest and rank to access it are shown.
3. **Given** the player's recorded hunter rank, **When** the goal contains
   higher-rank elements, **Then** those elements are flagged as locked until the
   stated rank/quest is reached.

---

### User Story 5 - Track acquisition progress (Priority: P2)

A signed-in player marks materials as collected and pieces as crafted, and sees the
remaining requirements and overall completion for each goal.

**Why this priority**: Turns a static list into a working checklist players return
to over many hunts. Depends on the requirements being computed (US2).

**Independent Test**: Mark some materials collected, reopen later, and confirm the
state persisted and the remaining/total counts updated correctly.

**Acceptance Scenarios**:

1. **Given** a goal's material list, **When** the player marks a material collected,
   **Then** remaining requirements and overall completion update accordingly.
2. **Given** progress on a goal, **When** the player returns in a later session,
   **Then** the progress is preserved.
3. **Given** all materials for a piece are collected, **When** the player views the
   goal, **Then** that piece is shown as ready to craft.

---

### User Story 6 - Progression path and blockers (Priority: P3)

The player sees an ordered path of quests/ranks to reach the goal and a clear view
of current blockers (elements gated above their progress), so they know what to
hunt next.

**Why this priority**: A convenience layer that sequences the work; valuable but the
goal is already actionable with US2–US5.

**Independent Test**: For a goal with multiple gated elements, confirm the planner
surfaces an ordered set of unlock steps and highlights which are currently blocking.

**Acceptance Scenarios**:

1. **Given** a goal with several gated elements, **When** the player views the
   progression path, **Then** the required quests/ranks are presented in a sensible
   order toward the goal.
2. **Given** the player's recorded progress, **When** they view the path, **Then**
   the next actionable step (and current blockers) are highlighted.

---

### Edge Cases

- How is a goal item that cannot be crafted (event/layered/drop-only) represented —
  by its specific acquisition quest/event rather than a recipe?
- How does the planner handle a material available from several monsters at
  different ranks (show all, indicate the most accessible)?
- What happens when a goal references gear or materials gated above the player's
  recorded rank — is the goal still shown but flagged locked?
- What happens when the goal's gear is changed or removed by a newer bundled-data
  version for that title?
- How does the planner behave when recipe, source, or unlock data is incomplete for
  an item (must indicate the gap, not show empty/incorrect requirements)?
- What happens to a goal when the player edits the loadout it was created from
  (goal is a snapshot; no silent change)?
- How are materials summed across a weapon/armor upgrade tree (multiple craft steps
  toward the final piece)?
- How is self-reported hunter rank handled if the player sets it lower than gear
  they have already marked crafted?

## Requirements *(mandatory)*

### Functional Requirements

**Goal definition**

- **FR-001**: Users MUST be able to designate a build as a target goal for a single
  title, created from a saved loadout, from a shared build, or assembled directly in
  the planner.
- **FR-002**: A goal MUST capture its target gear (weapon, armor pieces,
  decorations, charm) as a snapshot that is independent of later edits to any source
  loadout, unless the user explicitly re-syncs it.
- **FR-003**: Users MUST be able to maintain multiple goals and to view, rename, and
  delete them; goals are private to the owning account.

**Crafting requirements**

- **FR-004**: For each craftable piece in a goal, system MUST display the required
  materials, quantities, and forge/upgrade cost from bundled per-title recipe data.
- **FR-005**: System MUST produce an aggregated, deduplicated total of all materials
  needed across the entire goal, summing shared materials and accounting for upgrade
  paths.
- **FR-006**: System MUST represent goal items that are not craftable by their
  acquisition method (e.g., a specific quest/event/drop) instead of a recipe.

**Material sourcing**

- **FR-007**: For each required material, system MUST show its acquisition
  source(s): the monster and method (carve, part break, capture, quest reward)
  and/or gathering location, with relevant conditions.
- **FR-008**: When a material has multiple sources, system MUST list them and
  indicate the lowest-rank / most accessible option.

**Unlock gating & progression**

- **FR-009**: For each gear piece and each required source, system MUST show the
  hunter rank required and the quest needed to unlock crafting or to access the
  monster/material.
- **FR-010**: Given the user's recorded hunter rank/progress, system MUST flag goal
  elements that are gated above that progress as locked.
- **FR-011**: System SHOULD present an ordered progression path of quests/ranks
  toward the goal and highlight current blockers and the next actionable step.

**Progress tracking**

- **FR-012**: Signed-in users MUST be able to mark materials as collected and pieces
  as crafted, and see remaining requirements and overall completion per goal.
- **FR-013**: Goals and their progress MUST be private to the owning account by
  default and MUST persist across sessions.

**Data & integrity**

- **FR-014**: System MUST source crafting recipes, material sources, and quest/rank
  unlock information from bundled, read-only, per-title data sets that are versioned
  and isolated per title, consistent with the loadout manager's data.
- **FR-015**: When required recipe, source, or unlock data is missing for an item,
  system MUST clearly indicate the gap rather than silently showing empty or
  incorrect requirements.

**Separation from the loadout manager**

- **FR-016**: The build planner MUST be a distinct, optional part of the app; using
  the loadout manager MUST NOT require creating a goal or interacting with the
  planner.
- **FR-017**: Users MUST be able to convert a loadout into a goal, and to turn a
  completed goal into a saved/active loadout in the manager.

### Key Entities *(include if feature involves data)*

- **Build Target (Goal)**: A user-owned snapshot of a target build for one title,
  plus its progress state. Relates to the Loadout concept from feature 001.
- **Crafting Recipe**: Maps a gear piece (or upgrade step) to required materials,
  quantities, cost, and the rank/quest required to forge it.
- **Material / Item**: A craftable input, with rarity.
- **Material Source**: Where a material is obtained — a monster + method, a
  gathering location, or a shop/reward — with conditions and the rank it applies to.
- **Quest**: A hunt/task that unlocks gear or grants access to a monster/material;
  has a required rank; a node in the progression path.
- **Hunter Rank**: A progression tier (e.g., Low/High/Master or numeric) that gates
  access to gear, monsters, and quests.
- **Progress Record**: Per-goal, per-material and per-piece collected/crafted state
  for a user, plus the user's self-reported hunter rank.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For known goal builds, the per-piece materials, quantities, sources,
  and rank/quest unlock requirements match known-correct values 100% of the time.
- **SC-002**: A player can turn a chosen build into a complete acquisition plan
  (materials + sources + gating) in under 2 minutes.
- **SC-003**: The aggregated material list correctly sums and deduplicates across
  pieces and upgrade paths, matching known totals 100% of the time.
- **SC-004**: Progress marking persists across sessions with zero data loss across
  100 consecutive update/reopen cycles.
- **SC-005**: 90% of players can identify, from the plan, the next quest/rank they
  need to progress toward a goal on their first attempt.
- **SC-006**: Adding a new supported title requires supplying only that title's
  recipe, source, and quest data, with no changes to existing titles or to planner
  logic.
- **SC-007**: A player can complete the entire loadout-manager experience without
  ever creating a goal (the planner is verifiably optional).

## Assumptions

- This feature depends on feature 001 for the loadout/gear concept and the bundled
  per-title gear data; it does not redefine gear, skills, or set bonuses.
- Crafting recipes, material sources, and quest/rank unlock data are curated and
  bundled per title (no live data fetch), with the same accuracy caveats and
  provenance/versioning rules as feature 001.
- The player's hunter rank and quest-completion state are self-reported by the user
  for v1 (not imported from the game).
- A goal targets exactly one title; cross-title goals are out of scope.
- A goal is a snapshot of a target build; editing a source loadout does not
  auto-update an existing goal unless the user re-syncs.
- Decoration and charm acquisition (often quest-reward/RNG rather than crafted) is
  represented by its acquisition method where data exists; detailed drop-rate
  optimization and farming-route routing are out of scope for v1.
- Material/source/unlock data coverage varies by title; gaps are surfaced (FR-015)
  rather than blocking the feature.
