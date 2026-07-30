// Build Progression Guides — section entry (Feature 003, US1).
// Code-split: this route segment is the ONLY place that imports the guides bundle,
// so the loadout manager and planner never pay for it (FR-017, SC-006).
//
// Scaffold: the weapon/axis picker + build listing land with US1 (T017/T018) once the
// guides.json bundle is generated (T013/T014). Until then this renders the section shell.

export const metadata = {
  title: 'Build Progression Guides',
};

export default function GuidesPage() {
  return (
    <main>
      <h1>Build Progression Guides</h1>
      <p>
        Curated, weapon-based build progression — browse recommended builds by rank/star, story
        milestone, or target monster, then open one in the builder or set it as a planner goal.
      </p>
      <p>Game data © Capcom. Builds curated with attribution; see each build for its source.</p>
    </main>
  );
}
