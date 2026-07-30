import { GoalList } from '../../components/planner/GoalList';

/** The build planner (Feature 002) — an optional companion to the loadout manager.
 *  Planner reference data is loaded only under this route (code-split, FR-016). */
export default function PlanPage() {
  return (
    <section>
      <h1>Build Planner</h1>
      <p className="muted small">
        Set a build as a goal to see the materials, sources, and unlocks needed to make it.
        Goals are private and saved in this browser (or your account when signed in).
      </p>
      <GoalList />
    </section>
  );
}
