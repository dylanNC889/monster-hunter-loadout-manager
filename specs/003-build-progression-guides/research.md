# Phase 0 Research: Build Progression Guides

All Technical-Context unknowns are resolved below. The one feasibility risk — whether the curated
build data (name-based transcriptions) can be resolved to the gamedata stable IDs the builder/planner
use — was de-risked with a resolution spike before planning.

## Spike: curated gear names → gamedata stable IDs

**Question**: the curated builds in `docs/curated-builds/` are name-based transcriptions (e.g.
"Kaiser Crown β+", "Expert Jewel+ 4"); the builder/planner reference gear by stable id from
`data/mh-world/<version>/gamedata.json`. Can an import transform resolve the names to ids well enough
that "open in builder" / "set as goal" work on real gear?

**Method**: built name sets from gamedata (`armor` 1595, `weapons` 3544, `charms` 317,
`decorations` 404) and matched the gear referenced across the **full-fidelity** curated files
(the 14 per-weapon endgame files + `base-game.md`, `safi-endgame.md`, `steam-launch-endgame.md`,
`progression.md`, `transitional.md`). Ran in two passes. (Spike scripts:
`scratchpad/mh_guides_spike.py`, `mh_guides_spike2.py`.)

**Pass 1 — exact string match (floor):**

| Gear type | Resolved |
|-----------|---------:|
| Decorations | 99.6% (4967/4986) |
| Charms | 92.4% (426/461) |
| Weapons | 90.7% (419/462) |
| Armor | 72.0% (1664/2310) |

**Pass 2 — full resolver** (collapse whitespace + apostrophes, `+`- and level-suffix insensitivity,
strip `[…]` annotations / trailing stat text, match armor on **display name OR `setName` + slot +
tier** with symmetric prefix matching, a set-name **alias table**, and a small **typo map**). Final
resolver: `scratchpad/mh_resolver.py`.

| Gear type | Resolved | Remaining |
|-----------|---------:|-----------|
| Decorations | **100%** (4986/4986) | — |
| Charms | **100%** (461/461) | — |
| Weapons | **100%** (462/462) | — (`Adept Stormslinger` via supplement, D9) |
| Armor | **100%** (2310/2310) | — (`Buff Chest α+` via supplement, D9) |

**Literal 100% of gear references resolve** (0 residuals) after building the event/collab supplement
(D9). Pre-supplement the resolver reached 99.95% (weapon 99.57% / armor 99.91%); the final two refs
were the only items below.

Overall ~**99.95%** of ~8,200 gear references resolve to real gamedata IDs. Every Pass-1 "gap" turned
out to be a naming/version issue, not missing data — all confirmed by re-reading the source cards:
- **`Razor Sharp Charm`** — single-level charm (no roman numeral); the ` I` suffix was the mismatch.
- **γ+ armor** (`Rimeguard Helm γ+`) — dropped-noun shorthand + a double-space in gamedata's name.
- **`Teostra β+`** — the `setName` of the `Kaiser …` pieces.
- **`Shining Wyvern Blade`** — this fire SnS was **renamed `Platinum Dawn` in patch v12.0**; the
  transcription used the pre-v12.0 name, so it resolves via a **version-rename alias** (confirmed:
  `Platinum Dawn` is in the bundle).

The final two refs were both the SAME root cause: real MHW:IB gear the **MHWorldData source does not
carry at any commit** (verified against both `be73622` and `master`: no `Buff` armor rows, no `Buff`
set, no `Stormslinger`/`Aloy` weapon — MHWorldData omits certain event/collab/bonus gear):
- **`Adept Stormslinger`** — real Horizon: Zero Dawn collab LBG (Fextralife/Game8 confirm).
- **`Buff Chest α+`** — real chest of the **Buff Body α+** event set (Fextralife confirms 4-piece
  Master-Rank set, chest = 154 def / three lvl-1 slots / Agitator 3 + Fortify 1).

A commit "refresh" does **not** fix this (`master` lacks them too), so both were added via an
**event/collab supplement** — see **D9**. Post-supplement the resolver reports **100.00% / 0
residuals** in every category, so no ref is surfaced-as-unresolved for MHW:IB; FR-015/FR-006 remain
the safety net for future titles/data.

**Decision — target 100% real-gear resolution, enforced by the import transform.** The transform:
1. Normalizes: collapse whitespace, treat `Jewel`/`Jewel+` and the size digit together (decorations
   → 100%), single-level charms without their level suffix (charms → 100%).
2. Strips annotations the transcriptions appended: `[…phial]`, bracketed `[skill …]` lists, and
   trailing stat text (`(Raw 390 …)`).
3. Resolves armor by **display name OR `setName` + slot + tier**, with a small **alias table** for
   abbreviations (`Raging Brachy`→Brachydios, `Acid Glav`→Acidic Glavenus, `Narga`→Nargacuga,
   `Yian Garuga`→Garuga, `Beo`→Beotodus, …) — this closes the armor gap to real gear.
4. Carries an explicit **map/typo table** (including the `Shining Wyvern Blade`→`Platinum Dawn`
   v12.0 rename) — see the full tables in the Appendix.
5. After all of the above, **only 2 refs do not resolve** (`Adept Stormslinger`, `Buff Chest`; see
   the Pass-2 findings above) — a documented data-source coverage gap and a builder placeholder,
   both **surfaced** (FR-015) / marked **partial** (FR-006), never faked. Non-gear placeholder labels
   on counter/partial entries (`any melee`, element-swap markers) are likewise partial-by-design
   (FR-006/010). So full-fidelity builds resolve to **100% of real, in-export gear**.

**Rationale**: mirrors the Feature 002 join-spike approach, but the outcome is stronger — because the
transcriptions used the same Honey-Hunter/builder naming as gamedata, the residual after
normalization + `setName` matching is naming/typo cleanup, not missing data. 100% is a reachable,
enforced target rather than an aspiration.

**Alternatives considered**: (a) store guide gear as free-text only (no ids) — rejected: breaks
"open in builder"/"set as goal" and Game-Data Integrity (Principle III / FR-014); (b) hand-author a
clean dataset ignoring the transcriptions — rejected: discards the ~460 curated builds and their
provenance. The transform-with-gap-reporting path keeps the data and the integrity discipline.

## Design decisions

### D1 — Guides ship as a code-split, per-title `guides.json` bundle
Mirror the planner bundle exactly: `data/mh-world/<version>/guides.json`, selector
`data/mh-world/guides-current.ts`, loader `lib/data/guides.ts`, schema
`data/schema/guides.schema.json`, provenance-stamped with the MHWorldData commit + curated-source
attributions. Loaded only on `/guides` so the manager/planner are unweighted (FR-017, SC-006).
**Alternative rejected**: folding guides into `gamedata.json` — would load guide content on every
manager page, violating optionality.

### D2 — Two fidelity levels, with skills stored explicitly
`GuideBuild.fidelity ∈ {full, partial}`; per-slot decorations are present only for `full`.
**Skills are stored explicitly on every guide build** (denormalized), because partial/text-sourced
builds cannot be recomputed from gear+decos. For `full` builds the import transform additionally
**re-derives skills via the existing `lib/domain` engine and asserts they match** the transcribed
skills (a correctness check; mismatches flagged). **Alternative rejected**: always recompute skills
from gear — impossible for partial builds and for unresolved gear.

### D3 — Checkpoints are structured, orderable, multi-axis
A `Checkpoint` has `axis ∈ {rank, story, counter}` and an integer `order` within its axis:
- **rank** — full granularity ordinal over LR tiers → HR → Early/Mid-MR → MR★ 1–6★ (+MR50) →
  endgame tiers (Steam-launch → Safi'jiiva → Fatalis).
- **story** — ordered monster/quest milestones (e.g. "post-Nergigante", "post-Alatreon").
- **counter** — a target monster (Alatreon, Fatalis, …); unordered set, keyed by monster.
A `GuideBuild` links to **one or more** checkpoints and is stored once (FR-002; spec edge case
"belongs to more than one axis"). **Alternative rejected**: separate copies per axis — duplicates
data and risks drift.

### D4 — Counter Guidance is its own entity (from clarification)
`CounterGuidance` (target monster, bring-element(s), resist/blight, mantles, key skills, mechanic,
source) is distinct from `GuideBuild` and rendered alongside concrete counter builds on a monster
page (FR-008/009). This keeps the `GuideBuild`/builder path free of gearless pseudo-builds. Roster =
all curated hard hunts (clarification): Alatreon, Fatalis, Safi, Kulve, 8 Arch-Tempered, 4 specials.

### D5 — Element-swap builds are one record with a swappable element
Anti-Alatreon (and similar) builds carry a `swappableElement` marker rather than duplicated per-
element copies (FR-010); the UI offers the swap and the builder seed applies the chosen element.

### D6 — Hand-offs reuse existing paths (no new endpoints/tables)
- **Open in builder** → produce a builder draft seeded from the guide build, reusing the existing
  seed mechanism (the same shape used by share-decode and `loadouts/from-goal`). Full → all
  gear+decos; partial → known gear/skills with **empty** deco slots (FR-012, nothing invented);
  editing never mutates the curated build (FR-011, works on a copy).
- **Set as goal** → create a Feature 002 goal via `lib/server/goal-input.ts` + `/api/v1/goals`, as a
  snapshot that doesn't change if guides data updates (FR-013). Requires sign-in like the planner;
  browsing does not (FR-017).
**Alternative rejected**: new `/api/v1/guides*` endpoints and a guide-usage table — unnecessary for
read-only bundled data and adds RLS/PII surface for no benefit.

### D7 — Import transform + gap report is the data pipeline
Extend `scripts/import-data/` to parse `docs/curated-builds/*.md` → `guides.json`: resolve gear
names→ids using the Spike Pass-2 resolver (whitespace/`+`/level normalization; strip `[…phial]`,
bracketed skill lists, and trailing stat text; **match armor by display name OR `setName` + slot +
tier**; a **set-name alias table** for abbreviations; and an explicit **map/typo table** for the
short enumerable remainder). Attach checkpoints (parsed from the file's structure/headings), carry
per-build source attribution + uncertainty markers, and emit a **gap report** listing any ref that
still fails to resolve and every `full`→`partial` downgrade for review. **Target: 100% real-gear
resolution** for full-fidelity builds; the only non-resolving refs are non-gear placeholder labels
(partial/counter by design). Validated against `guides.schema.json` (Ajv) + a referential-integrity
pass before release (FR-014); any genuine leftover is surfaced (FR-015), never faked.

### D8 — Accessibility & attribution
Guides flows meet WCAG 2.1 AA (keyboard nav, labels, contrast) like 001/002. Each build shows its
source attribution + title/data version; the © Capcom NOTICE applies to guide content (FR-007/016).

### D9 — Event/collab gear supplement (`gamedata-supplement.json`)
Gear referenced by curated builds but **absent from MHWorldData at every commit** (event/collab/bonus
items) is carried in a separate, per-title **`data/mh-world/<version>/gamedata-supplement.json`** —
same schema as `gamedata.json`, its own provenance, `supplement: true` on each entry, **new stable
ids only** (no existing id changes, so 001/002 are unaffected). The guides gear resolver/loader reads
`gamedata ∪ supplement`. This keeps the MHWorldData import (`gamedata.json`) reproducible while making
the hand-sourced additions explicit and attributable (Principle III). Initial contents: `Buff Chest
α+` (Buff Body α+ event set) and `Adept Stormslinger` (Horizon collab LBG) — the two refs that were
otherwise unresolvable; adding them takes gear resolution to a literal **100%**. **Alternative
rejected**: hand-editing entries into `gamedata.json` — would break its "reproducible from import"
property and muddy provenance. Note: the supplement is merged into the shared game-data registry, so
its (real) gear becomes visible app-wide (builder/planner), not only under `/guides` — this is
intended and safe (additive real gear, new ids only; "code-split" applies to the *guides content*
bundle `guides.json`, not to these gear entities).

## No remaining NEEDS CLARIFICATION
The four spec-level ambiguities were resolved in `/speckit-clarify` (see spec Clarifications). The
resolution-feasibility risk is resolved by the spike above. Ready for Phase 1 design.

## Appendix — resolution tables (for the import transform, D7)

The resolver that achieved the numbers above (spike `scratchpad/mh_resolver.py`). Implement these in
`scripts/import-data/` and keep them versioned with the guides bundle.

**Normalization (both gamedata names and source refs):** lowercase; strip quotes/apostrophes
(`" “ ” ' ’ ‘ ` ʼ ʻ`); collapse whitespace; `"β +" → "β+"`. Decorations: also `+`/size-insensitive
(so `Expert Jewel 4` ≡ `Expert Jewel+ 4`). Charms: on miss, retry without a trailing roman numeral
(single-level charms) or with ` V`. Strip trailing `[…]` annotations and `( … )` stat text from
names before lookup.

**Armor match:** by display name OR **`setName` + slot + tier**, with symmetric prefix matching
(handles dropped piece-nouns like `Rajang Helm`→`Golden Headdress`/set `Rajang`, and truncated
setNames like `Ruiner Nergigante`→`Ruiner Nergi`).

**Set-name alias table** (abbreviation → gamedata set/display root):
`raging brachy→brachydios · brachy→brachydios · acid glav→acidic glavenus · glav→glavenus ·
narga→nargacuga · yian garuga→garuga · beo→beotodus · goldthian/golden rathian→golden lune ·
silverlos/silver rathalos→silver sol · rima→rimeguard · velk→velkhana · teo→teostra · nerg→nergigante ·
kush→kushala · vaal→vaal hazak · zorah→zorah magdaros · horneteur→hornetaur (typo)`.

**Explicit maps** (last-mile, incl. a version rename):
`weapon: "defender heavy bowgun"→"defender heavy bowgun v" · "demonlord beastmaster"→"demonlord
beastbuster" (typo) · "shining wyvern blade"→"platinum dawn" (v12.0 rename)`;
`deco: "hard dragon res jewel 3"→"hard dragon res jewel 4" (size typo)`.

**Supplemented (D9) — real gear absent from MHWorldData at every commit (`be73622` and `master`
checked; a commit refresh does not add them), now carried in `gamedata-supplement.json` so they
resolve (→ literal 100%):**
- `Adept Stormslinger` — Horizon: Zero Dawn collab LBG (LBG, R12, 416 raw, 0% aff, one lvl-4 slot).
- `Buff Chest α+` — Buff Body α+ event-set chest (chest, R11, 154 def, slots [1,1,1], Agitator 3 +
  Fortify 1).
