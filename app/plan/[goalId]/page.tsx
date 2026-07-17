'use client';

import { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getGoal } from '../../../lib/local/goal-store';
import { getPlannerIndex } from '../../../lib/data/planner';
import { getGameIndex } from '../../../lib/data/registry';
import { computeRequirements } from '../../../lib/domain/planner/requirements';
import { resolveSources } from '../../../lib/domain/planner/sources';
import { MaterialsTable } from '../../../components/planner/MaterialsTable';
import type { Goal } from '../../../lib/domain/planner/types';

/** Goal detail (US2): the materials, per piece and aggregated, needed to make the
 *  target build. Importing the planner loader here code-splits the (large) planner
 *  bundle into this route only (FR-016, SC-007). */
export default function GoalDetailPage({ params }: { params: Promise<{ goalId: string }> }) {
  const { goalId } = use(params);
  const [goal, setGoal] = useState<Goal | null | undefined>(undefined);

  useEffect(() => {
    setGoal(getGoal(window.localStorage, goalId));
  }, [goalId]);

  const plannerIdx = useMemo(() => (goal ? getPlannerIndex(goal.titleId) : null), [goal]);
  const gearIdx = useMemo(() => (goal ? getGameIndex(goal.titleId) : null), [goal]);
  const req = useMemo(
    () => (goal && plannerIdx ? computeRequirements(goal.selection, plannerIdx) : null),
    [goal, plannerIdx],
  );
  const totals = useMemo(
    () => (req && plannerIdx ? resolveSources(req.totals, plannerIdx) : []),
    [req, plannerIdx],
  );

  const gearName = useMemo(
    () => (id: string) =>
      gearIdx?.weapon.get(id)?.name ??
      gearIdx?.armor.get(id)?.name ??
      gearIdx?.charm.get(id)?.name ??
      id,
    [gearIdx],
  );

  if (goal === undefined) return <p className="muted">Loading…</p>;
  if (goal === null) {
    return (
      <section className="intro">
        <h1>Goal not found</h1>
        <p className="muted">
          This goal isn&apos;t in this browser. <Link href="/plan">Back to the planner</Link>.
        </p>
      </section>
    );
  }

  return (
    <section>
      <p className="muted small">
        <Link href="/plan">← Planner</Link>
      </p>
      <h1>{goal.name}</h1>
      <p className="muted small">Target build · {goal.titleId}</p>

      {!plannerIdx ? (
        <p className="badge warn">No planner data is bundled for this game title yet.</p>
      ) : req ? (
        <MaterialsTable totals={totals} pieces={req.pieces} gearName={gearName} />
      ) : null}
    </section>
  );
}
