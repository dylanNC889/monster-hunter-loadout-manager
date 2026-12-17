# Tasks: Guess the Monster

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

**Tests**: Included — Principle II. Domain and import tasks are test-first; each user story has an
e2e test.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [x] T001 [P] Domain types `lib/domain/guess/types.ts` (MonsterFacts, MonstersBundle, Question, GameState)
- [x] T002 [P] Schema `data/schema/monsters.schema.json` per plan.md data contract

## Phase 2: Foundational — data (blocks every story)

- [x] T003 [P] CSV fixture `tests/fixtures/mh-world/monsters/` (base, weaknesses, ailments rows for a handful of monsters incl. a variant, an elder, a mud alt form)
- [x] T004 Import tests `tests/unit/guess/import.test.ts`: fixture → expected facts; real bundle validates, 68 monsters + exclusion note, ids match planner.json, every field equals the raw CSV for every monster [FR-004, FR-011, SC-001]
- [x] T005 Import `scripts/import-data/monsters.ts` (pure `buildMonstersBundle`, `validateMonstersBundle`, integrity, writer) + `import:monsters` script; supplement for the 3 monsters without ailment rows (cited) or exclusion
- [x] T006 Generate `data/mh-world/mhwd-be73622/monsters.json` + `data/mh-world/monsters-current.ts`

## Phase 3: Foundational — domain core (test-first)

- [x] T007 [P] `tests/unit/guess/questions.test.ts` — every catalogue row of plan.md on hand-built facts (ties for biggest weakness, letters only present ones, variant:has) [FR-003, FR-004]
- [x] T008 `lib/domain/guess/questions.ts` to pass T007
- [x] T009 [P] `tests/unit/guess/search.test.ts` — every-token prefix match, exact-match ranking, category order, starters, no-match [FR-005, SC-003]
- [x] T010 `lib/domain/guess/search.ts` to pass T009
- [x] T011 [P] `tests/unit/guess/game.test.ts` — new game uniform pick (injected random), ask once, guess wrong/right, give up, frozen after end, remaining, restore rejects stale/foreign/unknown [FR-002, FR-006–FR-010]
- [x] T012 `lib/domain/guess/game.ts` to pass T011
- [x] T013 `tests/unit/guess/bundle.test.ts` — real bundle: known facts (checked against the raw CSV), and every monster has a unique answer signature [SC-001, SC-002]

## Phase 4: User stories (UI)

- [x] T014 [US1] Loader `lib/data/monsters.ts` (per title, code-split; null for titles without data) [FR-001, FR-013]
- [x] T015 [US1] Route `app/guess/page.tsx`, `components/guess/GuessGame.tsx`, `Combobox.tsx` (one generic combobox for questions and guesses), header nav link (header now wraps on narrow screens), styles in `app/globals.css` [FR-001, FR-005, FR-006, FR-012]
- [x] T016 [US2] Guess combobox (reuses `Combobox.tsx`), guess / give up / new game / win panel [FR-007, FR-008]
- [x] T017 [US3] "Monsters that still fit" count + list [FR-009]
- [x] T018 [US4] Save/restore via `localStorage` `mhlm.guess.v1` [FR-010]
- [x] T019 e2e `tests/e2e/guess.spec.ts` — US1–US4 with a seeded saved game, the unavailable title, axe [FR-012, FR-013]

## Phase 5: Polish

- [x] T020 README section, CLAUDE.md agent context (active plan → 004), verify chain: `npm run import:monsters` → `npx tsc --noEmit` → `npm run test:unit` → `npm run lint` → `npx playwright test tests/e2e/guess.spec.ts` → `npm run build` (SC-004 chunk check)

## Phase 6: Wacky questions (added 2026-12-18)

- [x] T021 [P] Size source: pinned SmartHunter `MonsterDataConfig.cs` + `LICENSE.txt` as fixtures `tests/fixtures/mh-world/monsters/smarthunter/`; types `sizeCm` + `provenance.sizeSource`; plan.md "Sizes" section
- [x] T022 Import tests then import: parse base sizes (strict, name aliases), schema, integrity, regenerate `monsters.json` [FR-004, SC-001]
- [x] T023 [P] Question tests then questions: nine `size:*` comparisons, `name:punctuation`, `name:double-letter`, keywords, `size:t-rex` starter [FR-003, FR-005]
- [x] T024 Bundle tests: known sizes, every cut-off ≥ 0.2 m from every size, Yes-counts per plan, Ancient Leshen either value, SC-002 [SC-001, SC-002]
- [x] T025 UI: size in the reveal panel, size credit in the note, intro mentions "car"/"wacky"; e2e size test
- [x] T026 Docs (spec, README, CLAUDE.md) and the full verify chain
