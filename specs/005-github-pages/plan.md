# Implementation Plan: Publish on GitHub Pages

**Branch**: `005-github-pages` | **Spec**: [spec.md](spec.md)

## Approach

- **Config** (`next.config.mjs`): when `PAGES_BUILD=1`, add `output: 'export'`, `basePath`
  (`PAGES_BASE_PATH`, default `/monster-hunter-loadout-manager`), `trailingSlash: true`. Always
  expose the base path to the browser as `SITE_BASE_PATH` via `env` (empty in normal builds).
- **Build script** (`scripts/build-pages.mjs`, `npm run build:pages`): copy the repo to a temporary
  folder (skipping `node_modules`, `.next`, `out`, test output), link `node_modules`, delete the
  server-only paths (FR-002) there, run `next build` with `PAGES_BUILD=1`, move its `out/` back to
  the repo, add `.nojekyll`. The working copy is never modified.
- **Pre-built pages** (FR-003): `lib/data/static-params.ts` exports `guideBuildParams()` and
  `counterMonsterParams()` from the guides bundle. The two guide routes become server pages that
  export `generateStaticParams` and render the existing client views (`BuildDetail`, and the counter
  view moved to `components/guides/CounterMonsterView.tsx`), so the guides bundle stays out of other
  routes' client code.
- **Guide build slugs**: 385 of the 594 build ids contain a `.` (from source image names, e.g.
  `fat-bow-rUFH3fy.png`); a page address ending in `.png` is treated as a file. Links and pre-built
  pages use `guideBuildSlug(id)` (dots → hyphens; unique, tested); `BuildDetail` accepts the slug or
  the raw id, so old links still resolve on a server build.
- **Planner goal** (FR-004): `app/plan/[goalId]` moves to `app/plan/goal/page.tsx`, reading `?id=`
  with `useSearchParams` inside `Suspense`; `GoalList` links there.
- **Share links** (FR-005): `lib/site/url.ts` `appUrl(path)` = origin + `NEXT_PUBLIC_BASE_PATH` +
  path, used by the builder and My Loadouts.
- **Deploy** (FR-006): `.github/workflows/pages.yml` on push to `main` (and manual runs):
  checkout@v7, setup-node@v7 (Node 22, npm cache), `npm ci`, tsc, unit tests, lint,
  configure-pages@v6 (its `base_path` output feeds `PAGES_BASE_PATH`, so the path always matches
  how Pages serves the repo), `npm run build:pages`, upload-pages-artifact@v5 (`out/`),
  deploy-pages@v5. The repo's real name is lowercase (`monster-hunter-loadout-manager`); the
  default base path matches it.
  Pages source: GitHub Actions.
- **Tests**: unit tests for `appUrl` and the static params (every guide link target is listed);
  `playwright.pages.config.ts` + `tests/pages/smoke.spec.ts` against `out/`, served by
  `scripts/serve-pages.mjs` under the base path (SC-001).
