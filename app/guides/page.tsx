// Build Progression Guides — section entry (Feature 003, US1).
// Code-split: this route segment is the ONLY place that imports the guides bundle,
// so the loadout manager and planner never pay for it (FR-017, SC-006).

import { GuideBrowser } from '../../components/guides/GuideBrowser';

export const metadata = {
  title: 'Build Progression Guides',
};

export default function GuidesPage() {
  return (
    <section>
      <h1>Build Progression Guides</h1>
      <p className="muted small">
        Curated, weapon-based build progression — browse recommended builds by rank/star, story
        milestone, or target monster, then open one in the builder or set it as a planner goal.
        Game data © Capcom; each build shows its source.
      </p>
      <GuideBrowser />
    </section>
  );
}
