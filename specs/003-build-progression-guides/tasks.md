# Tasks: Build Progression Guides

**Input**: Design documents from `/specs/003-build-progression-guides/`
**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/guides.data-contract.md, quickstart.md

**Tests**: Included — the constitution (Principle II) mandates test-first for domain logic and a test
per functional requirement. Domain-core and import-transform tasks are written test-first; each user
story has an e2e test.

**Organization**: by user story (spec.md priorities). MVP = Setup + Foundational + US1 + US2.

## Format: `[ID] [P?] [Story] Description`
- **[P]**: parallelizable (different files, no dependency on incomplete tasks)
- File paths are exact. Stack/paths from plan.md (Next.js App Router + `lib/domain/guides` core; code-split `guides.json` bundle).

---

## Phase 1: Setup (shared infrastructure)

- [x] T001 [P] Add the guides bundle JSON schema at `data/schema/guides.schema.json` (GuidesBundle / GuideWeapon / Checkpoint{axis,order} / GuideBuild{fidelity,gear refs} / CounterGuidance per data-model.md and contracts/guides.data-contract.md)
- [x] T002 [P] Add per-title guides selector `data/mh-world/guides-current.ts` (mirrors `data/mh-world/planner-current.ts`)
- [x] T003 Extend the game-data registry `lib/data/registry.ts` to merge `data/mh-world/<version>/gamedata-supplement.json` onto `gamedata.json` (D9 — additive by id; used for guides gear resolution and open-in-builder)
- [x] T004 [P] Scaffold the code-split `/guides` route segment `app/guides/page.tsx` (empty shell) and confirm no guides import leaks into manager/planner routes

---

## Phase 2: Foundational (blocking prerequisites — MUST complete before any user story)

**⚠️ No user-story work begins until this phase is done.**

- [x] T005 [P] Guides domain types `lib/domain/guides/types.ts` (GuideBuild, CounterGuidance, Checkpoint, Fidelity = full|partial, GearRef{refId?,label,unresolved?,swappableElement?})
- [x] T006 [P] Unit tests for the gear resolver `tests/unit/guides/resolve.test.ts` — normalization (whitespace/apostrophe/`+`/level), armor by display-name OR setName+slot+tier, alias table, rename/typo maps, unresolved-flagging (fixtures from research.md D7 appendix)
- [x] T007 Implement `lib/domain/guides/resolve.ts` to pass T006 (resolves gear names→ids against gamedata ∪ supplement; flags unresolved, never fabricates) [FR-014/FR-015]
- [x] T008 [P] Unit tests for checkpoint ordering `tests/unit/guides/checkpoints.test.ts` (rank full-granularity order LR→MR endgame; story order; counter keyed by monster; a build reachable from multiple axes, stored once) [FR-002/003]
- [x] T009 Implement `lib/domain/guides/checkpoints.ts` to pass T008
- [x] T010 [P] Unit tests for fidelity handling `tests/unit/guides/fidelity.test.ts` (full vs partial; partial builder-seed leaves deco slots empty; element-swap resolves chosen element) [FR-006/010/012]
- [x] T011 Implement `lib/domain/guides/fidelity.ts` to pass T010
- [x] T012 [P] Unit tests for the import transform `tests/unit/guides/import.test.ts` (parse `docs/curated-builds/*.md` → builds; full-build skill-parity vs the existing `lib/domain` skill engine; gap report; asserts 100% gear resolution on the real corpus) [SC-002/005]
- [x] T013 Implement the guides import transform `scripts/import-data/guides.ts` (curated md → `guides.json`: resolver rules D7, checkpoint tagging, per-build attribution + uncertainty markers, gap report) and add `import:guides` to `package.json`
- [x] T014 Generate + validate the bundle: run `import:guides` → `data/mh-world/mhwd-be73622/guides.json`; add `validate:guides` (Ajv vs `guides.schema.json` + referential-integrity: every refId resolves in gamedata ∪ supplement or is flagged) [FR-014]
- [x] T015 Code-split read-only guides loader `lib/data/guides.ts` (per-title; loads only under `/guides`; mirrors `lib/data/planner.ts`) [FR-017/SC-006]

---

## Phase 3: User Story 1 — Browse builds for a weapon along its progression (P1)

**Goal**: Pick a weapon + axis and see its curated builds grouped and ordered by checkpoint, gaps shown.
**Independent test**: For a weapon on the rank axis, builds appear grouped by checkpoint earliest→endgame; a checkpoint with no build shows "no curated build".

- [x] T016 [P] [US1] e2e test `tests/e2e/guides-browse.spec.ts` (weapon → checkpoints grouped + correctly ordered; gap rendered as "no curated build") [SC-005]
- [x] T017 [US1] Guides landing `app/guides/page.tsx` — title + weapon picker + axis toggle (rank/story/counter) [FR-001/002]
- [x] T018 [US1] Weapon page `app/guides/[weapon]/page.tsx` — builds grouped by checkpoint, ordered per chosen axis; gaps as explicit "no curated build" [FR-003/004]
- [x] T019 [P] [US1] Components `components/guides/` — checkpoint list, build summary card, gap marker (accessible)

**Checkpoint**: US1 is independently demoable — browsing works end-to-end.

---

## Phase 4: User Story 2 — View a build's full details + fidelity + attribution (P1)

**Goal**: Show a build's gear/decos/skills/set-bonuses, its checkpoint(s), fidelity, and source attribution.
**Independent test**: A full build shows all gear + per-slot decos; a partial build shows set + skills with a "no per-slot decorations" badge; both show checkpoint, title/version, attribution; uncertain fields marked.

- [x] T020 [P] [US2] e2e test `tests/e2e/guides-build-detail.spec.ts` (full vs partial rendering; attribution + uncertainty markers) [SC-002]
- [x] T021 [US2] Build detail page `app/guides/build/[buildId]/page.tsx` [FR-005/007]
- [x] T022 [P] [US2] Components `components/guides/` — build detail (gear/deco/skill/set-bonus), fidelity badge, attribution + `(uncertain)` markers, unresolved-gear gap display [FR-006/007/015]

**Checkpoint**: US1 + US2 = the guides MVP (browse + read builds).

---

## Phase 5: User Story 3 — Open a guide build in the builder (P2)

**Goal**: Send a build into the builder as a pre-populated, editable copy.
**Independent test**: Full build pre-populates exactly; partial pre-fills known gear/skills with empty deco slots; editing never changes the curated build.

- [x] T023 [P] [US3] e2e test `tests/e2e/guides-open-in-builder.spec.ts` (single action; full exact; partial + empty deco slots; guide unchanged after editing) [FR-011/012/SC-004]
- [x] T024 [US3] Hand-off `lib/domain/guides/to-loadout.ts` — map a GuideBuild to a builder draft (reusing the existing share-decode / `loadouts/from-goal` seed shape); full→all, partial→known + empty deco slots; element-swap applies chosen element
- [x] T025 [US3] Wire "Open in builder" from the build detail page into `app/build` (operates on a copy) [FR-011]

---

## Phase 6: User Story 4 — Set a guide build as a planner goal (P2)

**Goal**: Turn a build into a Feature 002 goal (snapshot), auth-gated.
**Independent test**: Signed-in "set as goal" creates a goal capturing the build under `/plan`; a later guides-data change doesn't alter it; signed-out prompts sign-in.

- [x] T026 [P] [US4] e2e test `tests/e2e/guides-set-as-goal.spec.ts` (single-action goal creation; signed-out → sign-in prompt; guide update doesn't mutate goal; **and set-as-goal leaves the source guide build unchanged**) [FR-013/017/SC-004]
- [x] T027 [US4] Hand-off: map GuideBuild → goal via `lib/server/goal-input.ts` + `POST /api/v1/goals`; wire "Set as goal" (auth-gated) from build detail [FR-013]

---

## Phase 7: User Story 5 — Counter builds by monster (P2)

**Goal**: Reach concrete counter builds + Counter Guidance for a hard monster.
**Independent test**: A monster shows its concrete counter builds and, where guidance-only, a Counter Guidance panel clearly distinct from a build; element-swap indicated; full roster reachable.

- [x] T028 [P] [US5] e2e test `tests/e2e/guides-counter.spec.ts` (concrete builds + guidance panel distinct; element-swap; full roster Alatreon/Fatalis/Safi/Kulve/8 AT/4 specials reachable) [SC-003]
- [x] T029 [US5] Counter-by-monster page `app/guides/counter/[monster]/page.tsx` [FR-008]
- [x] T030 [P] [US5] Components `components/guides/` — Counter Guidance panel (element/resist/mantle/skills/mechanic) + element-swap indicator, visually distinct from a GuideBuild [FR-009/010]

---

## Phase 8: User Story 6 — Follow a weapon's progression path (P3)

**Goal**: Ordered path along an axis with a clear "next".
**Independent test**: Switching rank↔story reorders checkpoints into an unbroken path with the next step highlighted.

- [ ] T031 [P] [US6] e2e test `tests/e2e/guides-progression-path.spec.ts` (axis switch reorders; unbroken LR→MR-endgame path; "next" highlighted) [SC-005]
- [ ] T032 [US6] Progression-path view (axis switch + ordered path + current/next indicator) in `app/guides/[weapon]/page.tsx` + `components/guides/`

---

## Phase 9: Polish & cross-cutting

- [ ] T033 [P] Accessibility pass (Playwright + axe) across all guides flows — WCAG 2.1 AA (keyboard, labels, contrast)
- [ ] T034 [P] Attribution: per-build source + title/version display and the © Capcom notice on guides content; update `NOTICE` if needed — **with an automated e2e assertion that the © Capcom/attribution notice renders on guides content** (satisfies FR-016 under Principle II) [FR-016]
- [ ] T035 [P] Verify code-split (FR-017/SC-006): manager and planner pages do not fetch `guides.json` (network/bundle check)
- [ ] T036 [P] Multi-title check (SC-007): adding a title needs only its `guides.json` (+ any supplement) — no schema or `lib/domain/guides` change
- [ ] T037 Review the import gap report (FR-015): confirm 0 unresolved gear for MHW:IB (supplement covers Buff Chest α+ / Adept Stormslinger); document any genuinely-partial builds
- [ ] T038 [P] Performance (SC-001): browsing and opening a build render < 100 ms client-side from the bundle
- [ ] T039 [P] Docs: point `docs/curated-builds/README.md` + `docs/build-progression-sources.md` at the shipped bundle; note the D9 supplement

---

## Dependencies & completion order

- **Setup (T001–T004)** → **Foundational (T005–T015)** → user stories.
- **Foundational blocks everything.** Within it: types (T005) → resolver (T006/T007) → transform+bundle (T012–T014) → loader (T015); checkpoints (T008/T009) and fidelity (T010/T011) are parallel to the resolver.
- **US1 (T016–T019)** and **US2 (T020–T022)** are the P1 MVP and are independent once Foundational is done (US2 build-detail reuses US1's data layer but is separately testable).
- **US3 (T023–T025)**, **US4 (T026–T027)**, **US5 (T028–T030)**, **US6 (T031–T032)** each depend only on Foundational (+ a build to view); mutually independent — implement/deliver in any order after the MVP.
- **Polish (T033–T039)** last.

## Parallel execution examples

- **Foundational test-first batch**: T006, T008, T010, T012 (all `[P]`, different test files) can be written together, then their implementations T007/T009/T011/T013.
- **Per-story UI + e2e**: within a story the e2e test (`[P]`) and the `[P]` component task run alongside the page task, e.g. US1: T016 + T019 in parallel with T017/T018.
- **Polish**: T033–T036, T038, T039 are all `[P]`.

## Implementation strategy

- **MVP**: Setup + Foundational + **US1 + US2** — a browsable, readable guides section (no hand-offs yet). Ship/demo this first.
- **Increment 2**: US3 + US4 (builder/planner hand-offs) — the integration value.
- **Increment 3**: US5 (counter by monster) + US6 (progression path).
- **Then** Polish. Each story is an independently testable, deliverable slice.
