# Feature Specification: Monster Hunter Loadout Manager

**Feature Branch**: `001-loadout-manager`

**Created**: 2026-06-29

**Status**: Draft

**Input**: User description: "Monster Hunter Loadout Manager — a web app where players build, save, and share equipment loadouts (weapon, armor, decorations, charm) across multiple Monster Hunter titles, selecting from bundled per-game reference data, with user accounts and shareable builds."

## Clarifications

### Session 2026-07-02

- Q: Which Monster Hunter title(s) should v1 launch with (given the multi-game architecture)? → A: Launch with a single title — Monster Hunter World — on a multi-game-ready schema; add more titles later as data only.
- Q: How is the bundled reference data produced? → A: Import and transform an established open community dataset/API into our own versioned, provenance-stamped bundled asset (no runtime dependency on that source).
- Q: How is authentication implemented? → A: Use a managed auth provider supporting email/password and social sign-in (e.g., Google/Discord); credential security is delegated to the provider.
- Q: What is the target scale/audience? → A: Personal/private use — the owner and a small group of invited friends (order of tens of users); not a large public service.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Build and validate a loadout (Priority: P1)

A player selects a supported game title and assembles a loadout by choosing a
weapon, the five armor pieces, decorations for available slots, and a charm from
the bundled reference data. As they make choices, the app shows the resulting
active skills (with levels), set bonuses, and whether the build is valid (no
over-filled slots, decorations match slot sizes).

**Why this priority**: This is the core value of the product. Without accurate
build assembly and skill/set-bonus calculation, nothing else matters. It is a
complete, demonstrable MVP on its own — even before saving or accounts exist.

**Independent Test**: Load the app, pick a title, assemble a full loadout from
reference data, and confirm the displayed skill totals and set bonuses match the
known-correct values for that gear combination, including slot-fit validation.

**Acceptance Scenarios**:

1. **Given** a selected game title and empty loadout, **When** the player adds a
   weapon, armor pieces, decorations, and a charm, **Then** the app displays the
   aggregated skills with correct levels and any active set bonuses.
2. **Given** an armor piece with a level-2 decoration slot, **When** the player
   tries to place a level-3 decoration into it, **Then** the app rejects the
   placement and explains why.
3. **Given** a build whose skill points exceed a skill's maximum level, **When**
   skills are displayed, **Then** the skill is capped at its maximum and the
   surplus is indicated as wasted.
4. **Given** a partially built loadout, **When** the player removes a piece,
   **Then** all dependent skills and set bonuses recalculate immediately.

---

### User Story 2 - Save and manage personal loadouts (Priority: P2)

A registered, signed-in player saves a loadout to their private collection, gives
it a name and notes, and later returns to view, rename, duplicate, edit, or delete
it. Saved loadouts are private to that account by default.

**Why this priority**: Persistence turns a one-off calculator into a manager.
It depends on accounts (US4) but delivers the "manager" promise of the product.

**Independent Test**: Sign in, save a named loadout, sign out and back in, and
confirm the loadout reappears with all selections intact and is not visible to
other accounts.

**Acceptance Scenarios**:

1. **Given** a signed-in player with a completed build, **When** they save it with
   a name, **Then** it appears in their personal loadout list and persists across
   sessions.
2. **Given** a saved loadout, **When** the player edits and re-saves it, **Then**
   the changes persist and the original save timestamp/updated timestamp reflect
   the edit.
3. **Given** a saved loadout, **When** the player deletes it, **Then** it is
   removed from their collection and can no longer be opened.
4. **Given** two different accounts, **When** one saves a private loadout, **Then**
   the other account cannot see or open it.

---

### User Story 3 - Share a loadout (Priority: P2)

A player chooses to share a saved loadout. The app produces a shareable link that
lets anyone with the link view the build (read-only), including its gear, skills,
and set bonuses, without needing the owner's account. The owner can revoke sharing.

**Why this priority**: Sharing is a headline differentiator and a primary growth
mechanism, but it depends on builds existing and being saved first.

**Independent Test**: Share a saved loadout, open the link in a logged-out browser
session, and confirm the build renders read-only and correctly; then revoke and
confirm the link no longer resolves.

**Acceptance Scenarios**:

1. **Given** a saved loadout, **When** the owner enables sharing, **Then** the app
   returns a link that renders the build read-only to anyone who opens it.
2. **Given** a shared link, **When** a viewer without an account opens it, **Then**
   they see the full build and its computed skills/set bonuses but cannot edit it.
3. **Given** a shared loadout, **When** the owner revokes sharing, **Then** the
   previously issued link no longer displays the build.
4. **Given** a viewer with their own account, **When** they open a shared build,
   **Then** they can copy it into their own private collection.

---

### User Story 4 - Account creation and authentication (Priority: P1)

A new visitor creates an account and signs in; a returning user signs in and out.
Account ownership is what gates saving, sharing, and private collections.

**Why this priority**: Saving and sharing are meaningless without identity. It is
P1 alongside building because it is a prerequisite for the "manager" half of the
product, though building (US1) can be demoed before accounts exist.

**Independent Test**: Register a new account, sign out, sign back in with the same
credentials, and confirm access to the private collection; confirm wrong
credentials are rejected.

**Acceptance Scenarios**:

1. **Given** a visitor, **When** they register with valid credentials, **Then** an
   account is created and they are signed in.
2. **Given** a registered user, **When** they sign in with correct credentials,
   **Then** they reach their private collection.
3. **Given** a registered user, **When** they sign in with incorrect credentials,
   **Then** access is denied with a clear, non-revealing error message.
4. **Given** a signed-in user, **When** they sign out, **Then** their session ends
   and private collections are no longer accessible without signing in again.

---

### User Story 5 - Browse and switch game titles (Priority: P3)

A player selects which supported Monster Hunter title they are building for, and
the available gear, decorations, skills, and set bonuses reflect only that title's
bundled data.

**Why this priority**: Multi-game support is a core scope decision, but a single
title is enough to deliver and demo the MVP; additional titles extend reach.

**Independent Test**: Switch the active title and confirm that the selectable gear
and skill lists change to match the chosen title and that builds cannot mix gear
across titles.

**Acceptance Scenarios**:

1. **Given** more than one supported title, **When** the player selects a title,
   **Then** only that title's gear, decorations, charms, and skills are selectable.
2. **Given** a loadout built for one title, **When** the player switches titles,
   **Then** the app does not allow mixing gear from different titles in one build.

---

### Edge Cases

- What happens when a player opens a saved loadout that references gear removed or
  changed by a newer bundled-data version for that title?
- How does the system handle a shared link to a loadout that has since been deleted
  or had sharing revoked?
- How does the build validator handle empty slots or a partially complete loadout
  (e.g., no charm, fewer than five armor pieces)?
- What happens when two browser tabs edit the same saved loadout and both save?
- How are decoration counts handled when a player owns/places fewer decorations
  than open slots?
- What happens at registration when an email/username is already taken?
- How does the system behave when a skill's points come from multiple sources and
  exceed the maximum level (wasted points)?

## Requirements *(mandatory)*

### Functional Requirements

**Loadout building & calculation**

- **FR-001**: System MUST let a user assemble a loadout consisting of one weapon,
  head/chest/arms/waist/legs armor pieces, decorations for the slots those pieces
  and the weapon provide, and one charm, all chosen from the active title's
  reference data.
- **FR-002**: System MUST compute and display the aggregated active skills and
  their levels from all equipped pieces, decorations, and charm.
- **FR-003**: System MUST cap each skill at its defined maximum level and indicate
  when points exceed that maximum (wasted points).
- **FR-004**: System MUST detect and display active set/group bonuses based on the
  count of qualifying equipped pieces.
- **FR-005**: System MUST validate decoration placement so a decoration only fits a
  slot of equal or greater size, and MUST prevent invalid or over-filled slots.
- **FR-006**: System MUST recalculate skills, set bonuses, and validity immediately
  whenever the loadout changes.

**Reference data (bundled, multi-game)**

- **FR-007**: System MUST provide bundled, read-only reference data for each
  supported title, covering weapons, armor, decorations, charms, skills, and set
  bonuses.
- **FR-008**: System MUST record, for each bundled data set, the game title, the
  game/data version it represents, and its source/provenance (the origin dataset it
  was imported/transformed from).
- **FR-009**: System MUST keep each title's data isolated so a build references gear
  from exactly one title and titles can be added without affecting others.
- **FR-010**: Users MUST be able to search and filter selectable gear within the
  active title (e.g., by name, skill, or slot).

**Accounts & authentication**

- **FR-011**: System MUST allow a visitor to create an account and MUST allow
  registered users to sign in and sign out, supporting both email/password and
  social sign-in (e.g., Google/Discord) via a managed auth provider.
- **FR-012**: System MUST delegate credential storage and verification to the
  managed auth provider (the system MUST NOT store raw passwords) and MUST reject
  invalid sign-in attempts with a non-revealing error.
- **FR-013**: System MUST scope private collections to the owning account so users
  cannot access another user's private loadouts.
- **FR-014**: Users MUST be able to export and delete their own account data.

**Saving & managing loadouts**

- **FR-015**: Signed-in users MUST be able to save a loadout with a name and
  optional notes to their private collection.
- **FR-016**: Users MUST be able to list, open, edit, rename, duplicate, and delete
  their saved loadouts, with changes persisting across sessions.
- **FR-017**: Saved loadouts MUST be private by default.

**Sharing**

- **FR-018**: Users MUST be able to enable sharing on a saved loadout and obtain a
  shareable link.
- **FR-019**: System MUST render a shared loadout read-only to anyone with the link,
  including computed skills and set bonuses, without requiring an account.
- **FR-020**: Owners MUST be able to revoke sharing, after which the link no longer
  displays the loadout.
- **FR-021**: A signed-in viewer MUST be able to copy a shared loadout into their
  own private collection.

### Key Entities *(include if feature involves data)*

- **Game Title**: A supported Monster Hunter game; owns an isolated, versioned set
  of reference data. Attributes: name, data/version stamp, source/provenance.
- **Weapon / Armor Piece**: A piece of equipment within a title; provides skills,
  decoration slots (with sizes), and (for armor) set/group membership.
- **Decoration**: A socketable item of a given size that grants skill points; fits
  slots of equal or larger size.
- **Charm**: An equippable item granting skill points.
- **Skill**: A named effect with defined level thresholds and a maximum level;
  contributed by gear, decorations, and charms.
- **Set / Group Bonus**: An effect activated when enough qualifying pieces are
  equipped; defined by piece-count thresholds.
- **Loadout**: A user-owned selection of weapon, armor, decorations, and charm for
  a single title, plus name, notes, timestamps, and sharing state.
- **User Account**: An authenticated identity that owns private loadouts and
  controls sharing.
- **Share Link**: A revocable, read-only reference that exposes one loadout to
  viewers without an account.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: For a representative set of known gear combinations, the displayed
  skills, skill levels, and set bonuses match the known-correct values 100% of the
  time.
- **SC-002**: A new visitor can go from landing to a complete, valid loadout in
  under 5 minutes without external help.
- **SC-003**: A signed-in user can save a loadout and retrieve it in a later
  session with all selections intact, with zero data loss across 100 consecutive
  save/reopen cycles.
- **SC-004**: Opening a shared link displays the correct build to a logged-out
  viewer at least 99% of the time the link is valid.
- **SC-005**: Editing a loadout updates the displayed skills and set bonuses within
  a time that feels instant to users — target under 100 ms perceived for a typical
  single change (no perceptible delay).
- **SC-006**: Primary flows (build, save, share) are operable by keyboard and meet
  the project's stated accessibility contrast and labeling standards.
- **SC-007**: Adding a new supported title requires supplying its data set only,
  with no changes to existing titles' data or to core build logic.
- **SC-008**: The system serves its intended audience — the owner plus invited
  friends, on the order of tens of users and low-tens of concurrent sessions —
  with no perceptible degradation and without requiring horizontal scaling.

## Assumptions

- The latest game data is sourced and bundled by the project; the app does not
  fetch live data from the games or third-party services at runtime.
- The bundled data set is produced by importing and transforming an established
  open community dataset/API into the project's own versioned schema, with
  source/provenance recorded; the app has no runtime dependency on that source, and
  the project remains responsible for validating accuracy.
- "Multi-game" means a defined, finite list of supported titles; v1 launches with a
  single title — Monster Hunter World — on a multi-game-ready schema, with
  additional titles added later as data only (no core rework).
- Authentication uses a managed auth provider supporting email/password and social
  sign-in (e.g., Google/Discord); credential security is delegated to the provider.
  No enterprise SSO is required for v1.
- A loadout targets exactly one game title; cross-title builds are out of scope.
- Inventory tracking of how many of each decoration a player actually owns is out
  of scope for v1 (builds assume decorations are available unless planning decides
  otherwise).
- Real-time collaborative editing of a single loadout is out of scope; sharing is
  read-only with an optional copy-to-own-collection action.
- Target audience is personal/private — the owner and a small group of invited
  friends (order of tens of users). The app is not designed as a large public
  service; high-availability and large-scale/horizontally-scaled infrastructure are
  out of scope for v1. Sharing remains link-based among friends (no public build
  discovery/gallery).
