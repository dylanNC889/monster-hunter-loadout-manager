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
