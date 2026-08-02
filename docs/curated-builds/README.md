# Curated builds — extracted source data

Raw build data transcribed from the guides in
[../build-progression-sources.md](../build-progression-sources.md), the **source** for the
**Build Progression Guides** feature (Feature 003, now shipped — see
[../../specs/003-build-progression-guides/](../../specs/003-build-progression-guides/)). These
are the working transcriptions with attribution; `scripts/import-data/guides.ts` transforms them
into the versioned, per-title reference bundle shipped at
`data/mh-world/mhwd-be73622/guides.json` (386 builds + 16 counter-guidance + 34 checkpoints,
Ajv-validated against `data/schema/guides.schema.json`, **0 unresolved gear**). Event/collab gear
MHWorldData omits (Buff Chest α+, Adept Stormslinger) is supplied additively by the D9 supplement
`data/mh-world/mhwd-be73622/gamedata-supplement.json`. Everything here is Monster Hunter: World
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
| `base-game-progression.md` | all (shared) + per-weapon | **Low Rank → High Rank** journey (rank axis) — shared armour early, weapon-specific HR endgame | path + 14-weapon table |
| `progression.md` | 11 weapons | **MR star tier** (1★→6★, MR50) — the rank axis (craftable "poverty") | ~51 |
| `transitional.md` | all (chart) + 6 sets | **Early/Mid MR** meta transitional (rank axis) — the meta counterpart to `progression.md` | 7 |
| `dual-blades.md` | Dual Blades | **Story stages** (World → IB Acts I–IV → endgame) — milestone axis | ~28 |
| `charge-blade.md` | Charge Blade | Progression + endgame + **anti-monster** (milestone) | 73 |
| `base-game.md` | all (HR) | Base-game High Rank endgame (post-IB meta) | 26 |
| `bow.md` | Bow | Endgame, by element | 23 |
| `hammer.md`, `greatsword.md`, `longsword.md`, `sword-and-shield.md`, `switch-axe.md`, `hunting-horn.md`, `lance.md`, `gunlance.md`, `insect-glaive.md`, `light-bowgun.md`, `heavy-bowgun.md` | one each | **Iceborne endgame** (Fatalis-patch meta) — the current/authoritative tier | ~100 total |
| `safi-endgame.md` | 11 weapons + farming | **Safi'jiiva endgame** (pre-Fatalis, Alatreon-patch meta) — a distinct endgame checkpoint | 119 |
| `steam-launch-endgame.md` | 10 weapons | **Steam-launch endgame** (earliest Iceborne PC meta) — the oldest endgame checkpoint | 92 |

Roughly **460+ transcribed builds** across all 14 weapons plus base game. The three endgame
tiers (Steam-launch → Safi'jiiva → Fatalis) are reconciled in
[endgame-tiers-crosscheck.md](endgame-tiers-crosscheck.md): the newest tier a weapon appears
in is authoritative, older tiers are kept as checkpoints and for elemental/crafted coverage
the newer albums omit.

**Unbroken rank-axis coverage (start of Low Rank → end of Master Rank):**
`base-game-progression.md` (LR → HR journey, shared armour → weapon-specific) → `base-game.md`
(HR-endgame meta destination) → `transitional.md` + `progression.md` (Early-MR → MR 6★/MR50) →
the endgame tiers (Steam-launch → Safi'jiiva → Fatalis). `base-game-progression.md` is
text-sourced (Team BRG / gamestegy / Game8), so it lists armour sets + skills + the recommended
weapon, but not per-slot decorations or damage read-outs like the screenshot-sourced files.

## Notes on the two progression-relevant files

- **`progression.md`** is the backbone for the *rank* axis: craftable "poverty" builds
  gated by MR star level, 11 weapons (Bow/Charge Blade/Dual Blades were text-only on
  that source and are covered by their own files). Each build carries its star gate.
- **`hard-hunt-builds.md`** is the master counter-build reference for every hard hunt — Alatreon,
  Fatalis, Safi, Kulve Taroth, all 8 Arch-Tempered elders (Velkhana/Namielle/Teostra/Kushala/
  Nergigante/Vaal Hazak/Kirin/Lunastra), and the special MR hunts (Furious Rajang, Raging Brachy,
  Frostfang Barioth, Ruiner Nergigante). Each hunt gives a per-monster counter template (bring
  element / resist blight / mantle / survival skills / mechanic) that applies to **all weapons** on
  top of the weapon's meta set, plus pointers to dedicated builds where they exist. Alatreon/Fatalis
  are real build-data checks; Kulve/AT/specials are template-on-meta-set (no per-weapon albums exist
  to transcribe). Charge Blade is the only weapon with explicit screenshot anti-builds for several.
- **`anti-alatreon-builds.md`** — 7 dedicated melee anti-Alatreon armour sets (Boodendorf/
  r/MonsterHunterMeta), across craftable / Safi / Kjárr gear tiers, element-swappable, with the
  skill-priority for clearing the elemental DPS check. Text-sourced (armour + skills + affinity,
  no per-slot decos). Ranged anti-Alatreon uses the per-weapon element sets already curated.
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
  `reddit-fetch` skill). All three EchoesPartOne compilation tiers are imported: the Fatalis
  albums were confirmed already extracted (per-weapon files), the **MR Transitional Sets** →
  `transitional.md`, and the two older endgame tiers → `safi-endgame.md` +
  `steam-launch-endgame.md`, reconciled in `endgame-tiers-crosscheck.md`.
- **Four Steam-launch albums (Greatsword, Longsword, Dual Blades, Gunlance) had been deleted
  from imgur** and were unrecoverable; those weapons rely on the Safi'jiiva/Fatalis tiers.
  The Safi'jiiva Gunlance album was byte-identical to the Fatalis one and was not duplicated.
