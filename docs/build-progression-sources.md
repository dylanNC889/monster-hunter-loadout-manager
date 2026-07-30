# Build Progression Guide — Source Material

Reference sources for the **Build Progression Guides** feature (Feature 003, now shipped —
see [../specs/003-build-progression-guides/](../specs/003-build-progression-guides/)): a
standalone, curated, per-weapon build-progression section that feeds the builder and the
planner. The curated transcriptions (in [curated-builds/](curated-builds/), attribution
preserved) are transformed by `scripts/import-data/guides.ts` into the shipped read-only bundle
`data/mh-world/mhwd-be73622/guides.json`, with event/collab gaps covered additively by the D9
supplement `data/mh-world/mhwd-be73622/gamedata-supplement.json`.

> **Extraction status (complete):** every source below has been transcribed into
> [curated-builds/](curated-builds/) (~250+ builds, all 14 weapons + base game +
> the MR-progression backbone). See [curated-builds/README.md](curated-builds/README.md)
> for the index and per-file coverage. How the "unreadable" sources were unlocked:
> imgur albums via the imgur album API (album pages only exposed a meme cover);
> Charge Blade via its Angular app's static template fragment `/templates/ib-builds.html`;
> Dual Blades via the Google Doc's `export?format=zip`; Bow + MR-progression from their
> WordPress pages. All build data was image-based (set-builder screenshots) and read
> with image analysis.

> **Reddit** (both `www` and `old` hosts) can't be fetched by `curl`/`WebFetch` —
> since May 2026 Reddit hard-blocks unauthenticated `.json` (403) and issues no new
> free API keys; curl/WebFetch/Wayback/redlib mirrors are all walled off. **Now
> unblocked** via the browser path: the `chrome-devtools` MCP + a DuckDuckGo-redirect
> cookie hop (see the `reddit-fetch` skill). Pulled 2026-07-23 — see "Reddit
> compilations (imported)" below.

## Pasted by user

<!-- new links get appended below, most recent last -->

- [MHW base-game meta sets (post-IB) — imgur album](https://imgur.com/a/mhw-base-game-meta-sets-post-ib-N3zfBew)
  — base-game (LR/HR) meta armor sets as of post-Iceborne. Image album (visual, not
  transcribable text — will need manual reading when curating base-game builds).
- [MHW:IB MR Progression Guides — mhwibuilds.wordpress.com](https://mhwibuilds.wordpress.com/mr-progression-guides/)
  — (user-endorsed; also in "found" list) the primary per-weapon MR progression backbone.
- [MHW:IB Greatsword sets, post-"death of Master's Touch" patch — imgur album](https://imgur.com/a/mhwib-greatsword-sets-death-of-mt-patch-frMTiqW)
  — Iceborne Greatsword endgame sets after the Master's Touch nerf. Image album (visual).
- [MHW:IB Longsword meta sets, post-"death of Master's Touch" patch — imgur album](https://imgur.com/a/mhwib-longsword-meta-sets-death-of-mt-patch-h8gC4IN)
  — Iceborne Longsword endgame sets, post-MT nerf. Image album (visual).
- [MHW:IB Sword & Shield Fatalis builds — imgur album](https://imgur.com/a/mhw-iceborne-sns-fatalis-builds-OiS8iP2)
  — Iceborne SnS Fatalis-tier builds. Image album (visual).
- [Dual Blades builds — Google Doc](https://docs.google.com/document/d/1QTFX600LTo9Cipaz_473O2yl4EvAhyW1kfwX5uGDohk/edit?tab=t.0)
  — Dual Blades progression/meta (the DB source; text — transcribable if publicly shared).
- [Charge Blade Iceborne builds — mhchargeblade.net](https://mhchargeblade.net/mhw/iceborne-builds/#!)
  — dedicated Charge Blade specialist site (the CB progression mhwibuilds defers to).
- [MHW:IB Switch Axe set compilation (Fatalis update) — imgur album](https://imgur.com/a/fatalis-update-switch-axe-set-compiiation-4amwT9f)
  — Iceborne Switch Axe endgame sets, Fatalis update. Image album (visual).
- [MHW:IB Hammer endgame meta sets (Fatalis patch) — imgur album](https://imgur.com/a/mhwi-hammer-endgame-meta-sets-fatalis-patch-isPQLuu)
  — Iceborne Hammer endgame sets, Fatalis patch. Image album (visual).
- [MHW:IB Hunting Horn endgame meta sets (Fatalis patch) — imgur album](https://imgur.com/a/mhwi-hunting-horn-endgame-meta-sets-fatalis-patch-mhQcfZM)
  — Iceborne Hunting Horn endgame sets, Fatalis patch. Image album (visual).
- [MHW:IB Lance set compilation (Fatalis update) — imgur album](https://imgur.com/a/fatalis-update-lance-set-compilation-WQN2hMX)
  — Iceborne Lance endgame sets, Fatalis update. Image album (visual).
- [MHW:IB Gunlance meta compilation — imgur album](https://imgur.com/a/mhwib-gunlance-meta-compilation-007kkv3)
  — Iceborne Gunlance endgame sets. Image album (visual).
- [MHW:IB Insect Glaive endgame meta sets (Fatalis patch) — imgur album](https://imgur.com/a/mhwi-insect-glaive-endgame-meta-sets-fatalis-patch-FZwC71d)
  — Iceborne Insect Glaive endgame sets, Fatalis patch. Image album (visual).
- [Bow builds — mhwbowbuilds.wordpress.com](https://mhwbowbuilds.wordpress.com/15-02/)
  — dedicated Bow specialist site (the Bow progression mhwibuilds defers to).
- [MHW:IB Light Bowgun meta sets (Fatalis edition) — imgur album](https://imgur.com/a/light-bowgun-meta-sets-fatalis-edition-Li0SM67)
  — Iceborne LBG endgame sets, Fatalis edition. Image album (visual).
- [MHW:IB Heavy Bowgun meta sets (Fatalis edition) — imgur album](https://imgur.com/a/heavy-bowgun-meta-sets-fatalis-edition-05MG7fC)
  — Iceborne HBG endgame sets, Fatalis edition. Image album (visual).

## Found while researching (validated this session)

- [MHW:IB MR Progression Guides — mhwibuilds.wordpress.com](https://mhwibuilds.wordpress.com/mr-progression-guides/)
  — the structural backbone: all 14 weapons, Master Rank progression by star level
  (1★–6★) with early-Guiding-Lands vs MR50+ variants, ~5–6 builds per weapon.
- [Iceborne meta builds compilation (Fatalis) — r/MonsterHunterWorld](https://www.reddit.com/r/MonsterHunterWorld/comments/j4wwwl/iceborne_meta_builds_compilation_the_fatalis/)
  — endgame meta compilation (fetch-blocked; user cited it).
- [Meta Great Sword Build Guide (Pre-Fatalis) — ethugamer.com](https://ethugamer.com/games/meta-great-sword-build-guide-mhw-iceborne-pre-fatalis/)
  — per-weapon endgame detail (Safi/Frostcraft/Master's Touch, Lightbreak + Teostra/Raging Brachy).
- [Iceborne Bow progression gear guide (Main Story) — gamestegy.com](https://gamestegy.com/post/monster-hunter-world-iceborne/405/iceborne-bow-progression-gear-guide-for-main-story)
  — per-weapon, story-milestone-anchored progression.
- [Iceborne Story Progression Builds — Steam Community guide](https://steamcommunity.com/sharedfiles/filedetails/?id=2131777366)
  — milestone-anchored ("until Tigrex", "beat Velkhana → Critical Element").
- [MHW Gear Progression Guide (LR/HR/Endgame) — Team BRG](https://teambrg.com/monster-hunter-world/mhw-gear-progression-guide-low-rank-high-rank-endgame/)
  — base-game (Low/High Rank) progression structure. **✅ extracted** → `curated-builds/base-game-progression.md`.

## Base-game (Low → High Rank) progression (extracted 2026-07-23)

Fills the LR→HR journey before Master Rank, so the rank axis is now unbroken start-of-LR →
end-of-MR. Extracted into [curated-builds/base-game-progression.md](curated-builds/base-game-progression.md),
cross-referencing three text guides (armour + skills, not screenshots):
- **[Team BRG gear progression](https://teambrg.com/monster-hunter-world/mhw-gear-progression-guide-low-rank-high-rank-endgame/)**
  — the general (weapon-agnostic) rank-by-rank armour path: LR shared set → early-HR shared set
  → three mid-HR templates (Handicraft-5 / Maximum-Might-3 / raw-DPS).
- **[gamestegy base-game Bow progression](https://gamestegy.com/post/monster-hunter-world-iceborne/404/base-game-bow-gear-progression-for-low-and-high-rank)**
  — a fully worked per-weapon, per-rarity example (Bow R1→R8). gamestegy's other MHW base-game
  weapon pages don't exist (their per-weapon series is MH Rise); Bow is the only one.
- **[Game8 "Best Builds (Base Game)" — all 14 weapons](https://game8.co/games/Monster-Hunter-World/archives/313887)**
  (hub → per-weapon pages, archives 314993–315275). Each per-weapon page is **HR-endgame only**
  (no Low Rank): used for the weapon-specific skills + armour divergence. Key finding — all 14
  lead with Health Boost + Weakness Exploit; the 9 melee weapons share the **Drachen α** core and
  the 3 gunners share the **Xeno'jiiva γ** core, diverging mainly in head + third skill + weapon.
- Bow-specific extras noted but not separately extracted: the situational base-game Bow imgur
  album `imgur.com/a/XCJleqI` ("PC Bow Sets", 9 images).

## Reddit compilations (imported 2026-07-23)

The r/MonsterHunterWorld "Meta Builds Compilation" chain by u/EchoesPartOne (Mathalos
Nest crunching team). All three were fetch-blocked before; pulled via the browser path.
Each is a **patch-era meta tier** — a distinct endgame checkpoint — with its own set of
per-weapon albums. They form a natural checkpoint ladder for Feature 003:
**MR story → Steam-launch endgame → Safi'jiiva endgame → Fatalis endgame.**

- **[Fatalis Empire](https://www.reddit.com/r/MonsterHunterWorld/comments/j4wwwl/iceborne_meta_builds_compilation_the_fatalis/)**
  (Oct 2020, current endgame) — ✅ **fully extracted.** Confirmed: every per-weapon
  album it links (base-game `N3zfBew`, GS `frMTiqW`, LS `h8gC4IN`, SnS `OiS8iP2`, DB
  Google Doc, CB mhchargeblade, SA `4amwT9f`, Hammer `isPQLuu`, HH `mhQcfZM`, Lance
  `WQN2hMX`, GL `007kkv3`, IG `FZwC71d`, Bow mhwbowbuilds, LBG `Li0SM67`, HBG `05MG7fC`)
  is already in `curated-builds/`. Comments add minor user variants: `imgur.com/a/0C03maR`
  + `imgur.com/a/yD2btE2` (T01110100), a single SnS Max-Might card `i.imgur.com/cIgITV9.png`
  (Fharlion), and an r/MonsterHunterMeta album index.
- **[Steam Launch / pre-Safi](https://www.reddit.com/r/MonsterHunterWorld/comments/em0sil/pc_iceborne_meta_builds_compilation_steam_launch/)**
  (Jan 2020, launch patch) — ✅ **extracted.** "Master Rank Transitional Sets" →
  [curated-builds/transitional.md](curated-builds/transitional.md) (progression chart +
  7 early/mid-MR meta sets). Launch-patch **endgame albums (92 builds)** →
  [curated-builds/steam-launch-endgame.md](curated-builds/steam-launch-endgame.md): SnS
  `IIfX1AS`, SA `Zy7q5tM`, Hammer `XoUPgdH`, HH `kuHlxv0`, Lance `w98ePwT`, IG `2aR50Gz`,
  Bow `Ld9NH7D`, LBG raw `zgScQI0` / elem `NeJLhV8`, HBG `4g7KjBC`. **Deleted from imgur
  (unrecoverable):** GS `9xJGepf`, LS `qb4mhRO`, DB `lyT0qHp`, GL `0nx7eyd`. CB was the
  external mhwbuilds.net site.
- **[Safi'jiiva Edition / pre-Fatalis](https://www.reddit.com/r/MonsterHunterWorld/comments/fhf5bk/iceborne_meta_builds_compilation_safijiiva_edition/)**
  (Mar 2020, patch 12–15) — ✅ **extracted (119 builds)** →
  [curated-builds/safi-endgame.md](curated-builds/safi-endgame.md): GS `CpjA4wZ`, LS
  `oS5hQDB`, SnS `YMlXvFD`, DB `rVFAvnt`, SA `higkyc2`, Hammer `vIl6kx9`, HH `aM0yrAv`,
  Lance `TrvUiBK`, IG `dC2z3sZ`, LBG `wBZCXrj`, HBG `zGK6eBc`, plus Safi farming `zMH5yKy`
  (anti-Safi) + `PSWBdSm` (P1/R15). **Skipped:** GL `007kkv3` (byte-identical to the Fatalis
  album); CB was the external mhchargeblade site; Bow was the mhwbowbuilds `/14-00/` page.
- **Cross-check:** the three endgame tiers are reconciled in
  [curated-builds/endgame-tiers-crosscheck.md](curated-builds/endgame-tiers-crosscheck.md) —
  newest tier authoritative, older kept for checkpoints + elemental/crafted coverage.

Shared reference resources these threads cite (data-pipeline aids, not builds): Mathalos
Nest Discord, Weapon Attack Tables + General Data Sheet (Google Sheets), Kiranico, PoEDB,
robomeche MHW-Database, wiki-db armor set search, mhwleaderboards.

## Hard-hunt / counter builds (extracted 2026-07-30)

For the toughest hunts. Index + guidance in [curated-builds/hard-hunt-builds.md](curated-builds/hard-hunt-builds.md);
dedicated anti-Alatreon build sets in [curated-builds/anti-alatreon-builds.md](curated-builds/anti-alatreon-builds.md).
- **Alatreon** (the one true elemental counter-check): [Various melee builds vs Alatreon — u/Boodendorf, r/MonsterHunterMeta](https://www.reddit.com/r/MonsterHunterMeta/comments/htz3ks/various_melee_builds_you_can_use_against_alatreon/)
  → [Google Doc](https://docs.google.com/document/d/1Oi5kqf0TU9trhGVgUwkmNPtHlZY_r-D1wuOJOSPHw2o/edit)
  (7 melee armour sets, craftable/Safi/Kjárr tiers, element-swappable). Mechanic reference:
  Game8 [Alatreon Counterbuilds & Counter Skills](https://game8.co/games/Monster-Hunter-World/archives/314349).
  Ranged anti-Alatreon = the per-weapon element sets already curated (LBG "Alatreon Dominator",
  Bow "Alatreon Commandment", etc.).
- **Fatalis** (DPS + survival check, not an elemental check): the per-weapon Fatalis-tier meta
  files *are* the builds; add the survival template (Game8 [Fatalis Counterbuilds & Counter Skills](https://game8.co/games/Monster-Hunter-World/archives/314321):
  Fire Res ≥20 / Blight Res, Health Boost, Divine Blessing, Partbreaker, Heavy Artillery, Tool
  Specialist) + soloing strategy ([Ol' Reliable, u/Hattemis](https://www.reddit.com/r/MonsterHunterMeta/comments/j3xrz9/a_small_guide_to_soloing_fatalis_using_ol_reliable/)).
  Charge Blade has explicit Anti-Fatalis builds in `charge-blade.md`.
- Reddit browser path still works (chrome-devtools + DDG cookie hop); Google Doc pulled via
  `export?format=txt`.
