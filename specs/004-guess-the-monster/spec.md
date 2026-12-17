# Feature Specification: Guess the Monster

**Feature Branch**: `004-guess-the-monster`

**Created**: 2026-12-17

**Status**: Approved (design choices confirmed by the owner, 2026-12-17)

**Input**: User description: "In the Monster Hunter loadout manager, add a new tab: a game to guess a
monster, and the game will answer with a yes or no."

## Clarifications

### Session 2026-12-17

- Q: How does the player ask questions? → A: **Type-to-find.** The player types words (e.g. "fire")
  and picks from matching yes/no questions ("Is it weak to fire?", "Can it inflict fireblight?").
  Every answer is computed from the bundled game data, so it is always correct, works offline and
  costs nothing. Free-text questions answered by an AI were considered and declined (needs an API
  key and server calls, can answer wrongly, not offline).
- Q: Where does it run? → A: Deployed from GitHub (Vercel); delivered on a feature branch for a
  preview, merged by the owner.

### Session 2026-12-18

- Q: Can there be fun questions too? → A: **Yes: "wacky" size comparisons** with everyday things
  (cars end to end, Sue the T. rex, a cricket pitch, an NBA court, a Boeing 737, an Olympic pool),
  plus name trivia (hyphen or apostrophe, double letter). Sizes are the game's own base sizes
  (SmartHunter overlay data, MIT, pinned), so the answers are as exact as the rest; each comparison
  states its length in metres, and no cut-off sits within 0.2 m of any monster's size.

## Dependencies

- **Feature 001 (Loadout Manager)**: the app shell, header navigation and active-title selector.
  The game is a separate, optional route; nothing in 001/002/003 changes behaviour.
- Game data comes from the same pinned MHWorldData commit as every other bundle.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ask yes/no questions about a secret monster (Priority: P1)

The game secretly picks one large monster. The player types a word or two, picks a matching
question, and gets a clear **Yes** or **No**. Answered questions build up a list so the player
can reason toward the answer.

**Why this priority**: Asking and getting truthful answers is the game.

**Independent Test**: Start a game with a known secret, ask a question whose answer is known from
the data, and confirm the answer and that it appears in the asked list.

**Acceptance Scenarios**:

1. **Given** a new game, **When** the player types "fire", **Then** the suggestions include
   questions about fire weakness and fireblight, and nothing unrelated.
2. **Given** the secret is Rathalos, **When** the player asks "Is it a Flying Wyvern?", **Then** the
   game answers **Yes** and lists the question with its answer.
3. **Given** a question already asked, **When** the player searches for it again, **Then** it is
   shown as already asked (with its answer) rather than asked twice.
4. **Given** an empty search box, **When** the player opens the suggestions, **Then** a starter set
   of broad questions is offered (type, expansion, elements).

### User Story 2 - Guess the monster, or give up (Priority: P1)

At any point the player can name a monster. A wrong guess is answered **No** and recorded; the
right one wins and shows how many questions and guesses it took. The player can give up to see the
answer, then start a new game.

**Why this priority**: Without guessing there is no way to win.

**Independent Test**: With a known secret, make a wrong guess (recorded as No) and then the right
guess (win summary); in another game, give up and see the reveal.

**Acceptance Scenarios**:

1. **Given** the secret is Rathalos, **When** the player guesses Rathian, **Then** the game says
   no, and Rathian is listed as a wrong guess.
2. **Given** the secret is Rathalos, **When** the player guesses Rathalos, **Then** the game shows a
   win with the counts of questions asked and guesses made.
3. **Given** a game in progress, **When** the player gives up, **Then** the secret is revealed and
   no further questions or guesses are accepted until a new game starts.
4. **Given** a finished game, **When** the player starts a new game, **Then** a monster is picked
   at random and the lists are cleared.

### User Story 3 - See how many monsters still fit (Priority: P2)

The game can show how many monsters are still consistent with every answer so far (and the wrong
guesses), and list them on request, so players can learn the roster and judge good questions.

**Why this priority**: A helper, not required to play.

**Independent Test**: After answering "Is it an Elder Dragon? → No", confirm the count drops by the
number of elder dragons and the list excludes them.

**Acceptance Scenarios**:

1. **Given** a new game, **Then** the count equals the full roster (68 for MH World).
2. **Given** answers so far, **When** the player opens the list, **Then** only monsters for which
   every asked question gives the recorded answer, and which were not wrongly guessed, are shown.

### User Story 4 - Keep the game across a reload (Priority: P3)

A game in progress survives a page reload or coming back later in the same browser.

**Independent Test**: Ask a question, reload, and confirm the same game and answers are shown.

### Edge Cases

- The active title has no monster data (e.g. the MH Rise sample): the page says the game is
  available for Monster Hunter: World and offers no questions.
- A saved game for an older data version or another title, or with an unknown secret: discarded,
  and a new game starts.
- A search with no matching question: say so and suggest broader words.
- Monsters with alternate forms (Alatreon, Kulve Taroth, mud-covered Barroth, ...): weakness
  questions use the normal form, and the page says so.
- Data the source lacks is never guessed at: there are no habitat questions (Iceborne habitats are
  missing from the source) and no tail/wing/horn questions (the parts table has no rows for 35 of
  the 71 monsters), and no wind-pressure or tremor questions (empty for most Iceborne monsters).
  Three monsters (Furious Rajang, Raging Brachydios, Safi'jiiva) have no ailment row and no
  permitted source had it, so they are left out of the roster (68 monsters); the bundle's
  provenance notes and `monsters-supplement.json` record this.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST offer a distinct "Guess the Monster" page, reachable from the header
  navigation, that loads its data only on that page (code-split).
- **FR-002**: A new game MUST pick one large monster uniformly at random from the active title's
  roster.
- **FR-003**: The system MUST provide yes/no questions covering: monster type; base game vs
  Iceborne; elemental weakness (2★ or more), resistance (0★) and biggest weakness per element;
  status weakness (2★ or more); each ailment it can inflict; roaring; pitfall and shock traps;
  size compared with everyday things (nine comparisons, see plan.md); being a variant of another
  monster, or having one; and its name (first letter, more than one word, a hyphen or apostrophe, a
  double letter).
- **FR-004**: Every answer MUST be computed from the bundled data for the secret monster; the system
  MUST NOT ask about attributes the data does not cover.
- **FR-005**: Typing in the question box MUST suggest matching questions (all typed words must match
  the question's words or keywords, by word prefix), with an empty box showing starter questions.
- **FR-006**: A question MUST NOT be asked twice in one game; asked questions are listed with their
  answers, newest first.
- **FR-007**: The player MUST be able to guess any monster in the roster by name; a wrong guess is
  answered no and listed; the right guess ends the game as won with question and guess counts.
- **FR-008**: The player MUST be able to give up, which reveals the secret and ends the game.
- **FR-009**: The system MUST be able to report the monsters still consistent with all answers and
  wrong guesses, and their count.
- **FR-010**: The game in progress MUST be saved in the browser and restored on reload; invalid or
  stale saves are discarded.
- **FR-011**: The monster data MUST be produced by the offline import from the pinned MHWorldData
  commit, validated against a JSON schema, and provenance-stamped (Principle III).
- **FR-012**: The page MUST meet WCAG 2.1 AA: keyboard-operable question search (combobox pattern)
  and guess picker, and answers announced to screen readers.
- **FR-013**: A title without monster data MUST show that the game is unavailable for it, without
  errors.

### Key Entities

- **Monster Facts**: per large monster: id, name, type, expansion, element and status weakness
  stars, ailments inflicted, roar/wind/tremor strength, trap susceptibility, variant-of, base size
  (cm). Read-only, per title, versioned.
- **Question**: id, category, display text, search keywords, and a pure answer function over
  Monster Facts.
- **Game State**: title, secret monster, asked questions with answers, guesses, status
  (playing / won / gave up). Browser-local only; no account data.

## Success Criteria *(mandatory)*

- **SC-001**: Every question's answer matches the source data for every monster (checked by
  tests against the real bundle for known monsters, and for all monsters against the raw fields).
- **SC-002**: Every one of the 68 MH World large monsters in the roster can be told apart: no two monsters give
  the same answers to every question.
- **SC-003**: A player can ask a question in at most three keystrokes plus Enter from a fresh
  page for the common categories (e.g. "fir" → Enter).
- **SC-004**: The loadout builder, planner and guides routes do not load the monster bundle.
