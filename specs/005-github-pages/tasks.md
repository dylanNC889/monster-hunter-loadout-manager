# Tasks: Publish on GitHub Pages

- [x] T001 Unit tests: `appUrl` (with and without base path); static params cover every guide build, every counter link target, and match the guide links; build ids → dot-free URL slugs (`lib/site/guide-slug.ts`, unique, raw id still accepted) [FR-003, FR-005]
- [x] T002 `lib/site/url.ts`, `lib/data/static-params.ts` to pass T001
- [x] T003 Guide routes → server pages with `generateStaticParams`; `CounterMonsterView` client component [FR-003]
- [x] T004 Planner goal → `/plan/goal/?id=`; update `GoalList` [FR-004]
- [x] T005 Share links via `appUrl` in the builder and My Loadouts [FR-005]
- [x] T006 `next.config.mjs` Pages mode; `scripts/build-pages.mjs`; `npm run build:pages` [FR-001, FR-002]
- [x] T007 `scripts/serve-pages.mjs`, `playwright.pages.config.ts`, `tests/pages/smoke.spec.ts` [SC-001]
- [x] T008 `.github/workflows/pages.yml`; enable Pages (source: GitHub Actions) [FR-006]
- [x] T009 Verify: tsc, unit, lint, full e2e, `next build`, `build:pages` + smoke test [SC-002]
- [x] T010 README (live address, how deploys work), CLAUDE.md
