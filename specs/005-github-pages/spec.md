# Feature Specification: Publish on GitHub Pages

**Feature Branch**: `005-github-pages`
**Created**: 2026-12-18
**Status**: Approved
**Input**: "it should be on github pages" / "i changed the repo to public. do github pages"

## Clarifications

### Session 2026-12-18

- Q: Where is the site hosted? → A: **GitHub Pages** at
  `https://dylannc889.github.io/Monster-Hunter-Loadout-Manager/`. The owner made the repo public
  for this (free plans only publish Pages from public repos); the files and all 91 commits were
  scanned for secrets first, and none were found.
- Q: What about accounts? → A: Pages serves static files only, so sign-in, cloud sync and server
  share links (`/share/<token>`) are left out of the Pages build. Their code stays in the repo for a
  server host later. Nothing in the site's navigation linked to them; every other feature already
  saves in the browser.

## User Scenarios & Testing

### User Story 1 — Use the app from the Pages address (Priority: P1)

Anyone can open the Pages address and use the builder, saved loadouts, planner, guides and Guess
the Monster, exactly as in the full app, with their data kept in the browser.

**Acceptance Scenarios**:
1. **Given** the Pages site, **When** I open the home page and follow each header link, **Then**
   each page loads under `/Monster-Hunter-Loadout-Manager/` with no failed requests.
2. **Given** a guide build or counter page address, **When** I open it directly (not by clicking),
   **Then** it loads (every one is pre-built).
3. **Given** a planner goal, **When** I open it and reload, **Then** it still shows.
4. **Given** the builder, **When** I copy a share link, **Then** the link includes the
   `/Monster-Hunter-Loadout-Manager` prefix and reopens the same build.

### User Story 2 — Merges deploy themselves (Priority: P1)

**Acceptance Scenarios**:
1. **Given** a push to `main`, **Then** a GitHub Actions workflow type-checks, unit-tests, lints,
   builds the static site and deploys it to Pages; a failing check stops the deploy.

## Requirements

- **FR-001**: `npm run build:pages` MUST produce a static site in `out/` for base path
  `/Monster-Hunter-Loadout-Manager` (overridable with `PAGES_BASE_PATH`), without changing the
  normal `npm run build`.
- **FR-002**: The Pages build MUST leave out server-only parts: `app/api`, `app/auth/callback`,
  `app/auth/sign-out`, `app/share`, `middleware.ts`. It MUST NOT delete them from the working copy.
- **FR-003**: Every guide build and counter page MUST be pre-built; the lists MUST come from the
  guides bundle, and every guide link target MUST be in them.
- **FR-004**: Planner goals MUST open at `/plan/goal/?id=<id>` (an address a static site can
  serve), in every build.
- **FR-005**: Links the app builds by hand (share links) MUST include the base path.
- **FR-006**: A workflow MUST deploy `main` to Pages after tsc, unit tests and lint pass.

## Success Criteria

- **SC-001**: A Playwright smoke test against the built `out/` folder, served under the base path,
  passes: every header page, a directly opened guide build and counter page, a planner goal with
  reload, a share link, and Guess the Monster; no 404s or console errors.
- **SC-002**: The existing suites (tsc, unit, lint, e2e, `next build`) still pass.
