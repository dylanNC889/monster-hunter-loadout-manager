# Implementation Plan: Guess the Monster

**Branch**: `004-guess-the-monster` | **Date**: 2026-12-17 | **Spec**: [spec.md](./spec.md)

## Summary

An optional, code-split `/guess` page: the game secretly picks one of the active title's large
monsters; the player finds yes/no questions by typing (combobox search over a fixed question
catalogue), guesses by name, or gives up. Answers are pure functions of a new read-only
**`monsters.json`** bundle imported from the same pinned MHWorldData commit as the other bundles.
No new user-data tables: the game in progress is saved in `localStorage` only.

## Technical Context

- **Language/Version**: TypeScript 5.x, Node.js 20+ (same toolchain as 001–003).
- **Primary Dependencies**: Next.js App Router + React for the page; Ajv + tsx in the import.
  **No new dependencies.**
- **Storage**: read-only `data/mh-world/<version>/monsters.json` (code-split to `/guess`); the game
  state in `localStorage` key `mhlm.guess.v1`.
- **Testing**: Vitest (domain core test-first; import transform against CSV fixtures and the real
  bundle), Playwright + axe-core for the page.
- **Scale**: 68 monsters, ~85 questions — everything is computed client-side, instantly.

## Constitution Check

| Principle | How this feature complies |
|---|---|
| I. Spec-driven | This spec/plan/tasks; owner confirmed the design choices 2026-12-17. |
| II. Test-first | `lib/domain/guess` (questions, search, game) written test-first; every FR has a test (tasks.md maps them). |
| III. Game-data integrity | `monsters.json` from the pinned commit, Ajv-validated against `data/schema/monsters.schema.json`, provenance-stamped; the 3 hand-filled monsters live in a cited `monsters-supplement.json` (same pattern as `gamedata-supplement.json`, D9 of feature 003). Attributes the source covers only partly are not modelled. |
| IV. Privacy | No accounts or server state; browser-local game only. |
| V. Simplicity / multi-game | Per-title loader `lib/data/monsters.ts` (mirrors `lib/data/planner.ts`); a title without monster data shows "unavailable" (FR-013). |

## Project Structure

```
data/schema/monsters.schema.json              Ajv schema for MonstersBundle
data/mh-world/mhwd-be73622/monsters.json      GENERATED (npm run import:monsters)
data/mh-world/mhwd-be73622/monsters-supplement.json   hand-filled, cited fields (if a permitted source exists)
data/mh-world/monsters-current.ts             GENERATED pointer
scripts/import-data/monsters.ts               fetch + pure buildMonstersBundle + validate + write
lib/domain/guess/types.ts                     MonsterFacts, MonstersBundle, Question, GameState
lib/domain/guess/questions.ts                 buildQuestions(monsters) → Question[]
lib/domain/guess/search.ts                    searchQuestions(questions, query) + STARTER_IDS
lib/domain/guess/game.ts                      newGame / ask / guess / giveUp / remaining / restore
lib/data/monsters.ts                          per-title loader (imported ONLY from /guess)
app/guess/page.tsx                            route
components/guess/*                            GuessGame, QuestionSearch (combobox), GuessPicker
tests/fixtures/mh-world/monsters/*.csv        small CSV fixture for the import test
tests/unit/guess/*.test.ts                    import, questions, search, game, bundle
tests/e2e/guess.spec.ts                       page flows + axe
```

## Data contract: `monsters.json`

Derived from MHWorldData `source_data/monsters/` at commit `be7362213d7d1e30b794e3b58d3f87712035658d`:

| Field | Rule |
|---|---|
| roster | `monster_base.csv` rows with `size == large` (71), minus the 3 excluded below = **68**. |
| `id` | `mhw-monster-<id>` (same scheme as `planner.json`). |
| `name` | `name_en`. |
| `type` | `ecology_en` slugged (`Flying Wyvern` → `flying-wyvern`). |
| `expansion` | `iceborne` when the numeric id ≥ 100, else `base` (Behemoth/Leshen 50–52 are base-game updates). |
| `weakness`, `statusWeakness` | the `monster_weaknesses.csv` row for the name with `form == normal`; integer stars. |
| `inflicts` | `monster_ailments.csv` columns that are `TRUE`, mapped to `Ailment` (`defense_down` → `defense-down`); the `regional` column is ignored (meaning undocumented). |
| `roar` / `wind` / `tremor` | same row; empty → `none`, otherwise the cell (`small`, `large`, `extreme`). |
| `traps` | `pitfall_trap` / `shock_trap` == `TRUE`. |
| `variantOf` | the id of the longest OTHER roster name `N` such that `name` ends with `" " + N` (21 variants in the 68, e.g. Pink Rathian → Rathian, Ancient Leshen → Leshen); else `null`. |
| `sizeCm` | base size from SmartHunter (see below), matched by name. |

Furious Rajang, Raging Brachydios and Safi'jiiva have no `monster_ailments.csv` row. Their
`inflicts`/`roar`/`wind`/`tremor` would come from `monsters-supplement.json` (each entry with
source URLs). **Outcome (2026-12-17):** no source that permits automated access had that data
(Fextralife, Fandom, game8 and monsterhunterwiki.org disallow it; Kiranico and mhw-db.com lack the
fields), so all three are excluded; `monsters-supplement.json` lists them under `excluded` with the
sources checked, and `provenance.notes` says so. To add one back: a cited entry under `monsters`,
removed from `excluded`. Integrity check: unique ids, every `variantOf` resolves, every roster
monster has a weakness row and ailment data (source or supplement).

### Sizes (added 2026-12-18)

MHWorldData has no measurements. `sizeCm` is each monster's **base size** (the game's size for an
average one, scale 1.0, which crowns are measured from) from the SmartHunter overlay, MIT-licensed:
`dragonyue0417/SmartHunter` at commit `e8f5003cb9a310b2dec3bc90f1b9073be50fa223`, file
`SmartHunter/Game/Config/MonsterDataConfig.cs` (each entry: game id `emNNN_NN`, `LOC_MONSTER_<NAME>`,
then a `<float>f` base size; the overlay computes size = base × the live scale). That fork is the
only one with Alatreon, Frostfang Barioth and Fatalis (added with their 2020 patches). Copied as a
fixture to `tests/fixtures/mh-world/monsters/smarthunter/` (with its `LICENSE.txt`, "Copyright (c)
2020 r00telement"). Name matching: strip `LOC_MONSTER_`, compare letters only, case-insensitive,
plus three explicit aliases: `ANJANATH_FULGUR` → Fulgur Anjanath, `PUKEI_PUKEI_CORAL` → Coral
Pukei-Pukei, `PAOLUMU_NIGHTSHADE` → Nightshade Paolumu. Every roster monster must get exactly one
size. Checked against two other copies: `gabrielefilipp/SmartHunter` (65 of the 68, identical)
and the original `r00telement/SmartHunter` (36 base-game monsters, identical except Ancient Leshen,
549.70 there, a copy of Leshen's; 633.81 in both later copies, used here). No size question's
cut-off falls between 5.4 and 6.5 m, so Ancient Leshen answers the same either way.

## Question catalogue (`buildQuestions`)

Wind pressure and tremors are in the data but have **no questions**: the source leaves them empty for
26 and 27 of the 32 Iceborne monsters (vs about half of the base game), so a "No" could be wrong.

Order below is the category order used for ranking. Ids are stable (used in saved games).

| Category | Id | Text | Answer |
|---|---|---|---|
| type | `type:<slug>` | "Is it a Flying Wyvern?" / "Is it an Elder Dragon?" … (8) | `type == slug` |
| expansion | `expansion:iceborne` | "Is it from Iceborne?" | `expansion == 'iceborne'` |
| weakness | `weak:<el>` | "Is it weak to fire? (2★ or more)" | stars ≥ 2 |
| weakness | `best:<el>` | "Is fire its biggest elemental weakness?" | stars == max over elements and > 0 (ties: yes for each) |
| weakness | `resist:<el>` | "Does fire barely hurt it? (0★)" | stars == 0 |
| status | `status:<st>` | "Is it weak to poison? (2★ or more)" … stun: "Is it easy to stun (KO)? (2★ or more)" | stars ≥ 2 |
| inflicts | `inflicts:<ailment>` | "Can it inflict fireblight?", "Can it poison you?", "Can it put you to sleep?", "Can it paralyze you?", "Can it make you bleed?", "Can it stun you?", "Can it cover you in mud?", "Can it inflict effluvial buildup?", "Can it lower your defense (defense down)?" | `inflicts` includes it |
| roar | `roar:any` / `roar:large` | "Can it roar?" / "Does it have a big roar? (large)" | roar ≠ none / roar is large or extreme |
| traps | `trap:pitfall` / `trap:shock` | "Can it be caught in a pitfall trap?" / "Does a shock trap work on it?" | flag |
| variant | `variant:is` / `variant:has` | "Is it a variant or subspecies of another monster?" / "Does it have a variant or subspecies?" | `variantOf != null` / some monster's `variantOf == id` |
| name | `name:words` / `letter:<a-z>` | "Is its name more than one word?" / "Does its name start with R?" (only letters some roster name starts with) | name contains a space / first letter |
| name | `name:punctuation` | "Does its name have a hyphen or an apostrophe?" | name contains `-` or `'` (also `’`) |
| name | `name:double-letter` | "Does its name have a double letter, like the rr in Barroth?" | the same letter twice in a row, case-insensitive (spaces break a pair) |
| size | `size:<ref>` (9, below) | "Is it longer than 2 Toyota Corollas end to end? (9.3 m)" … | `sizeCm / 100 > metres` |

Size is the **last** category: "Sue the T. rex" contains the word "t", so with size ranked before
name, typing "t" would ask about the T. rex instead of "Does its name start with T?".

**Size questions** ("wacky" comparisons, in this order). Text ends with the cut-off to one decimal;
the answer uses the exact metres. Every cut-off is at least 0.2 m from every monster's size (tested),
so rounding in the data can't flip an answer. Yes-counts are out of the 68.

| Id | Text | Metres | Reference | Yes |
|---|---|---|---|---|
| `size:smart-cars` | "Is it longer than 3 smart cars end to end? (8.1 m)" | 8.085 | smart fortwo (2014 on) 2.695 m | 65 |
| `size:corollas` | "Is it longer than 2 Toyota Corollas end to end? (9.3 m)" | 9.26 | Corolla sedan 4.63 m | 62 |
| `size:t-rex` | "Is it longer than Sue the T. rex? (12.3 m)" | 12.3 | Field Museum: 40.5 ft | 55 |
| `size:minis` | "Is it longer than 4 MINI Coopers end to end? (15.5 m)" | 15.504 | MINI Cooper 3-door 3.876 m | 47 |
| `size:teslas` | "Is it longer than 4 Tesla Model 3s end to end? (18.9 m)" | 18.88 | Model 3 4.72 m (Tesla) | 27 |
| `size:cricket-pitch` | "Is it longer than a cricket pitch? (20.1 m)" | 20.12 | 22 yards | 21 |
| `size:nba-court` | "Is it longer than an NBA basketball court? (28.7 m)" | 28.65 | 94 ft | 6 |
| `size:boeing-737` | "Is it longer than a Boeing 737-800 jet? (39.5 m)" | 39.5 | Boeing: 39.5 m | 4 |
| `size:olympic-pool` | "Is it longer than an Olympic swimming pool? (50 m)" | 50 | 50 m | 1 |

Keywords widen the search, e.g. weakness: `element, elemental, weakness, weak, stars` plus
synonyms (fire: flame, burn; water: aqua; thunder: lightning, electric; ice: cold, frost); inflicts:
`ailment, blight, status, inflict, cause`; roar: `earplugs, scream`; traps: `trap, capture, pitfall, shock`; type: `type, class, species,
ecology`; expansion: `expansion, dlc, base, master rank, mr`; variant: `subspecies, variant,
deviant, species`; name: `name, letter, starts, begins` (not `first`: "fir" must find only fire
questions). Size (all nine): `size, big, bigger, long, longer, length, compare, metres, meters, fun,
wacky`, plus: smart cars `car, cars, smart, fortwo`; Corollas `car, cars, toyota, corolla`; T. rex
`dinosaur, dino, trex, rex, tyrannosaurus, sue`; MINIs `car, cars, mini, cooper`; Teslas `car,
cars, tesla, model`; cricket `cricket, pitch, sport`; NBA `basketball, court, nba, sport`; Boeing
`plane, jet, aeroplane, airplane, aircraft, boeing, 737`; pool `swimming, pool, olympic`.
`name:punctuation`: `hyphen, dash, apostrophe, punctuation, fun, wacky`; `name:double-letter`:
`double, letters, spelling, fun, wacky`.

## Search (`searchQuestions`)

Lower-case and split query and question text + keywords on anything that isn't a letter or digit.
A question matches when **every** query token is a prefix of some question token. Rank: more query
tokens matching a token **exactly** first, then category order, then catalogue order. Empty query →
`STARTER_IDS`: `type:elder-dragon`, `type:flying-wyvern`, `type:brute-wyvern`, `expansion:iceborne`,
`weak:fire`, `weak:water`, `weak:thunder`, `weak:ice`, `weak:dragon`, `roar:any`, `variant:is`,
`size:t-rex` (so players discover the size questions).

## Game (`game.ts`)

- `newGame(titleId, monsters, random = Math.random)` → `{version: 1, titleId, secretId, asked: [], guesses: [], status: 'playing'}`; secret = `monsters[Math.floor(random() * n)]`.
- `ask(state, question, secret)` → new state with `{questionId, answer}` appended; unchanged if not playing or already asked.
- `guess(state, monsterId)` → appended; `status: 'won'` when it is the secret; unchanged if not playing or already guessed.
- `giveUp(state)` → `status: 'gave-up'` when playing.
- `remaining(monsters, questionsById, state)` → monsters for which every asked question gives the recorded answer and that are not among wrong guesses.
- `restore(saved, titleId, monsters, questionsById)` → the saved state if it is well-formed, version 1, same title, the secret exists, and every asked question id exists; else `null`.

## UI

Header nav gets **Guess** (`/guess`). The page (client component) shows: intro line; the question
combobox (ARIA 1.2 combobox + listbox, arrow keys/Enter/Escape; already-asked questions are shown
disabled with their answer); a live region announcing "Yes"/"No"; the asked list (newest first,
Yes/No badges); the guess picker (combobox over monster names, Enter guesses); "Give up" and "New
game"; a "Monsters that still fit: N" line with a show/hide list; a win/give-up panel with the counts
and the monster's facts summary. A footer note: answers come from MHWorldData; weaknesses use the
normal form.
