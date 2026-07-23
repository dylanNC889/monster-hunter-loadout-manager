# Curated builds — extracted source data

Raw build data transcribed from the guides in
[../build-progression-sources.md](../build-progression-sources.md), for the future
**Build Progression Guides** feature (see [../../BACKLOG.md](../../BACKLOG.md)). These
are working transcriptions with attribution, **not** the final shipped dataset — Feature
003's spec/data-model will restructure them into versioned, per-title reference JSON
(same discipline as the gear/planner bundles). Everything here is Monster Hunter: World
(Iceborne); the game data is © Capcom (see [../../NOTICE](../../NOTICE)).

Transcribed via image analysis of set-builder screenshots (imgur albums enumerated
through the imgur API; the Charge Blade site's Angular template fragment; the Dual
Blades Google Doc's zip export; the Bow and MR-progression WordPress pages). Meme/cover
images, spreadsheets, and section dividers are separated into a `Non-build images`
section within each file.

## Coverage by checkpoint axis

Feature 003 anchors builds on two axes — **rank/star** and **story milestone**. The
sources map onto them as follows:

| File | Weapon(s) | Tier / checkpoint axis | Builds |
|------|-----------|------------------------|-------:|
| `progression.md` | 11 weapons | **MR star tier** (1★→6★, MR50) — the rank axis (craftable "poverty") | ~51 |
| `transitional.md` | all (chart) + 6 sets | **Early/Mid MR** meta transitional (rank axis) — the meta counterpart to `progression.md` | 7 |
| `dual-blades.md` | Dual Blades | **Story stages** (World → IB Acts I–IV → endgame) — milestone axis | ~28 |
| `charge-blade.md` | Charge Blade | Progression + endgame + **anti-monster** (milestone) | 73 |
| `base-game.md` | all (HR) | Base-game High Rank endgame (post-IB meta) | 26 |
| `bow.md` | Bow | Endgame, by element | 23 |
| `hammer.md`, `greatsword.md`, `longsword.md`, `sword-and-shield.md`, `switch-axe.md`, `hunting-horn.md`, `lance.md`, `gunlance.md`, `insect-glaive.md`, `light-bowgun.md`, `heavy-bowgun.md` | one each | **Iceborne endgame** (Fatalis-patch meta) | ~100 total |

Roughly **250+ transcribed builds** across all 14 weapons plus base game.

## Notes on the two progression-relevant files

- **`progression.md`** is the backbone for the *rank* axis: craftable "poverty" builds
  gated by MR star level, 11 weapons (Bow/Charge Blade/Dual Blades were text-only on
  that source and are covered by their own files). Each build carries its star gate.
- **`dual-blades.md`** and the **anti-monster** section of `charge-blade.md` are the
  richest *story-milestone* data (builds anchored to "post-Alatreon", "Anti-Fatalis
  post-clear", etc.).

## Known gaps / caveats

- Endgame (Fatalis-tier) imgur albums are a single checkpoint; the progression *between*
  checkpoints comes from `progression.md`, `dual-blades.md`, and the CB progression rows.
- A handful of combo-decoration slot-size digits were clipped at the panel edge in the
  source screenshots; transcribers recorded the canonical level-4 size (combo decos are
  always 4-slot) rather than guessing. Genuinely unreadable fields are marked `(illegible)`.
- `dual-blades.md` keeps the full stage skeleton; stages whose gear was image-less on the
  source are marked `(no build card image)` rather than fabricated.
- Reddit sources are now reachable via the browser path (`chrome-devtools` MCP +
  `reddit-fetch` skill). The Fatalis compilation's per-weapon albums were confirmed
  already extracted here; its predecessor threads' **Master Rank Transitional Sets** were
  imported into `transitional.md`. Two older endgame meta tiers (Safi'jiiva, Steam-launch)
  remain un-extracted by choice — see the "Reddit compilations" section of
  [../build-progression-sources.md](../build-progression-sources.md).
