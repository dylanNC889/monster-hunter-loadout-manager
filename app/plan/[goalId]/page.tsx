'use client';

import { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { getGoal, updateGoal } from '../../../lib/local/goal-store';
import { saveNew } from '../../../lib/local/store';
import { getPlannerIndex } from '../../../lib/data/planner';
import { getGameIndex } from '../../../lib/data/registry';
import { describeMissing, findMissingEntities } from '../../../lib/data/stale';
import { computeRequirements } from '../../../lib/domain/planner/requirements';
import { resolveSources } from '../../../lib/domain/planner/sources';
import { computeGating, computeProgression } from '../../../lib/domain/planner/gating';
import { computeProgress, setCollected, applyCraftedMaterials } from '../../../lib/domain/planner/progress';
import { MaterialsTable } from '../../../components/planner/MaterialsTable';
import { GatingControls } from '../../../components/planner/GatingControls';
import { ProgressionPath } from '../../../components/planner/ProgressionPath';
import { Checklist } from '../../../components/planner/Checklist';
import type { Goal, GoalProgress } from '../../../lib/domain/planner/types';

/** Goal detail (US2): the materials, per piece and aggregated, needed to make the
 *  target build. Importing the planner loader here code-splits the (large) planner
 *  bundle into this route only (FR-016, SC-007). */
export default function GoalDetailPage({ params }: { params: Promise<{ goalId: string }> }) {
  const { goalId } = use(params);
  const [goal, setGoal] = useState<Goal | null | undefined>(undefined);
  const [msg, setMsg] = useState<string | null>(null);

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
  const gating = useMemo(
    () => (req ? computeGating(req, goal?.progress.hunterRank) : null),
    [req, goal?.progress.hunterRank],
  );
  const summary = useMemo(
    () => (req && goal ? computeProgress(req, goal.progress) : null),
    [req, goal],
  );
  // What's still needed per material (required − collected), so the materials list
  // shrinks as pieces are crafted or materials gathered.
  const remainingByItem = useMemo(
    () => Object.fromEntries((summary?.materials ?? []).map((m) => [m.itemId, m.remaining])),
    [summary],
  );

  function persistProgress(progress: GoalProgress) {
    if (!goal) return;
    updateGoal(window.localStorage, goal.id, { progress });
    setGoal({ ...goal, progress });
  }

  function setHunterRank(rank: string | undefined) {
    if (!goal) return;
    persistProgress({ ...goal.progress, hunterRank: rank });
  }

  function setMaterialQty(itemId: string, qty: number) {
    if (!goal || !req) return;
    const required = req.totals.find((t) => t.itemId === itemId)?.qty ?? 0;
    persistProgress(setCollected(goal.progress, itemId, qty, required));
  }

  function toggleCraft(gearId: string, crafted: boolean) {
    if (!goal || !req) return;
    const set = new Set(goal.progress.crafted);
    if (crafted) set.add(gearId);
    else set.delete(gearId);
    // Crafting a piece ticks off its materials too (and un-crafting removes them).
    const piece = req.pieces.find((p) => p.gearId === gearId);
    const requiredByItem = Object.fromEntries(req.totals.map((t) => [t.itemId, t.qty]));
    let next: GoalProgress = { ...goal.progress, crafted: [...set] };
    if (piece) next = applyCraftedMaterials(next, piece.materials, crafted, requiredByItem);
    persistProgress(next);
  }

  // Convert this goal into a saved loadout (FR-017).
  function saveAsLoadout() {
    if (!goal) return;
    saveNew(window.localStorage, {
      name: goal.name,
      titleId: goal.titleId,
      dataVersion: goal.dataVersion,
      selection: goal.selection,
    });
    setMsg('Saved as a loadout in My Loadouts.');
  }

  // Gear that no longer exists in the current data (goal saved against an older
  // version) — surfaced, not silently dropped (FR-015, T044).
  const missing = useMemo(
    () => (goal && gearIdx ? findMissingEntities(goal.selection, gearIdx) : []),
    [goal, gearIdx],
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
      <div className="builder-topline">
        <h1>{goal.name}</h1>
        <button type="button" onClick={saveAsLoadout}>
          Save as loadout
        </button>
      </div>
      <p className="muted small">Target build · {goal.titleId}</p>
      {msg && <p className="badge ok save-msg">{msg}</p>}
      {missing.length > 0 && (
        <p className="badge warn save-msg" role="status">
          This goal was made with older game data — {missing.length} item
          {missing.length === 1 ? '' : 's'} no longer exist ({describeMissing(missing)}); their
          requirements are omitted.
        </p>
      )}

      {!plannerIdx ? (
        <p className="badge warn">No planner data is bundled for this game title yet.</p>
      ) : req ? (
        <>
          {gating && <GatingControls gating={gating} onRankChange={setHunterRank} />}
          {gating && <ProgressionPath progression={computeProgression(gating)} />}
          {summary && (
            <Checklist
              summary={summary}
              gearName={gearName}
              onSetMaterialQty={setMaterialQty}
              onToggleCraft={toggleCraft}
            />
          )}
          <MaterialsTable
            totals={totals}
            pieces={req.pieces}
            gating={gating ?? undefined}
            gearName={gearName}
            remainingByItem={remainingByItem}
            craftedGearIds={new Set(goal.progress.crafted)}
          />
        </>
      ) : null}
    </section>
  );
}
