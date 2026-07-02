<!--
Sync Impact Report
- Version change: (template) → 1.0.0
- Bump rationale: Initial ratification of the project constitution (MAJOR baseline).
- Modified principles: N/A (initial adoption)
- Added principles:
  - I. Spec-Driven Development
  - II. Test-First Quality (NON-NEGOTIABLE)
  - III. Game-Data Integrity
  - IV. User Data Ownership & Privacy
  - V. Simplicity & Multi-Game Extensibility
- Added sections: Technology & Data Standards; Development Workflow & Quality Gates; Governance
- Removed sections: None
- Templates requiring updates:
  - ✅ .specify/templates/plan-template.md — generic "Constitution Check" gate; no edits needed
  - ✅ .specify/templates/spec-template.md — aligned; no mandatory sections added/removed
  - ✅ .specify/templates/tasks-template.md — aligned; principle-driven task types already representable
- Follow-up TODOs: None
-->

# Monster Hunter Loadout Manager Constitution

## Core Principles

### I. Spec-Driven Development

Every feature begins as a written specification and an approved plan before any
implementation. Specs describe WHAT and WHY (user value, requirements, success
criteria); plans and tasks describe HOW. Code that has no traceable path back to a
spec requirement MUST NOT be merged. Scope changes are made by amending the spec,
not by editing code first.

Rationale: The project is built with Spec Kit; keeping intent in versioned specs
makes the system reviewable, testable, and safe to evolve across multiple game
titles and contributors.

### II. Test-First Quality (NON-NEGOTIABLE)

Core domain logic — skill aggregation, set-bonus thresholds, decoration/slot
fitting, and build validation — MUST be developed test-first: write a failing
test, confirm it fails, then implement until green. Every functional requirement
MUST have at least one automated test asserting it. Bug fixes MUST start with a
regression test that reproduces the bug.

Rationale: A loadout manager is only useful if its calculations are correct; a
wrong set-bonus or skill total silently misleads players. Tests are the contract
that protects correctness as data and features grow.

### III. Game-Data Integrity

Bundled reference data (weapons, armor, decorations, charms, skills, set bonuses)
is READ-ONLY at runtime and treated as a separate, versioned asset per game title.
Data MUST validate against a published schema before release, MUST record its
source/provenance and the game version it represents, and MUST never be silently
mutated by user actions. User loadouts reference game-data entities by stable
identifiers, not by copying mutable data.

Rationale: Correct, attributable, version-pinned data is the foundation of every
calculation and the main thing that differs between supported titles.

### IV. User Data Ownership & Privacy

User accounts and saved loadouts are PRIVATE by default. Sharing is explicit and
opt-in (e.g., a user-generated share link or published build); nothing a user
creates becomes public without an affirmative action. Authentication MUST follow
current best practices (hashed credentials, secure session/token handling), and
the system MUST collect the minimum personal data needed to operate. Users MUST be
able to export and delete their own data.

Rationale: Accounts and sharing introduce real responsibility for people's data;
privacy-by-default and data portability are non-negotiable trust requirements.

### V. Simplicity & Multi-Game Extensibility

Prefer the simplest design that satisfies the current spec (YAGNI). Game-specific
differences MUST sit behind a common loadout/data abstraction so a new title can
be added by supplying data and adapters, not by rewriting core logic. Avoid
speculative features, premature optimization, and abstractions not demanded by an
active requirement.

Rationale: Supporting multiple titles is the headline capability; it stays
sustainable only if the core stays small and game variance is isolated at the
edges.

## Technology & Data Standards

- The product is a web application accessible from modern evergreen browsers and
  usable on common desktop and mobile screen sizes (responsive layout).
- The interface MUST meet WCAG 2.1 AA for color contrast, keyboard navigation, and
  screen-reader labeling on primary flows (browse gear, build a loadout, save,
  share).
- Client and server communicate over a documented, versioned API contract; breaking
  contract changes follow the versioning policy in Governance.
- Each supported game title is an isolated data set with its own version stamp;
  adding or updating a title MUST NOT require schema changes for unrelated titles.
- Secrets and credentials are never committed to the repository; local-only and
  credential files stay git-ignored.

## Development Workflow & Quality Gates

- Work flows through Spec Kit: `/speckit-specify` → `/speckit-plan` →
  `/speckit-tasks` → `/speckit-implement`, with optional `clarify`, `analyze`, and
  `checklist` steps as needed.
- Every change is reviewed before merge; the reviewer verifies the change traces to
  a spec requirement and complies with this constitution.
- Merge gates (all MUST pass): automated tests green, linter/formatter clean, and
  the plan's Constitution Check section completed with any complexity justified.
- Game-data updates additionally require schema validation to pass and a recorded
  source and game-version stamp.

## Governance

This constitution supersedes other process conventions in the project. Amendments
are made by editing this file in a reviewed change that states the rationale and
the version bump.

Versioning policy (semantic):
- MAJOR: backward-incompatible removal or redefinition of a principle or governance
  rule.
- MINOR: a new principle or section, or materially expanded guidance.
- PATCH: clarifications and wording fixes that do not change meaning.

Compliance: pull requests and reviews MUST verify adherence to these principles.
Complexity that appears to violate Principle V MUST be justified in the plan's
Complexity Tracking section or be removed. Runtime, structure, and command guidance
for agents lives in `CLAUDE.md` and the active plan.

**Version**: 1.0.0 | **Ratified**: 2026-06-29 | **Last Amended**: 2026-06-29
