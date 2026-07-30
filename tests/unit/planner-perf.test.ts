import { describe, it, expect } from 'vitest';
import { indexGameData, type Selection } from '../../lib/domain/types';
import { indexPlannerData } from '../../lib/domain/planner/types';
import { computeRequirements } from '../../lib/domain/planner/requirements';
import { resolveSources } from '../../lib/domain/planner/sources';
import { computeGating } from '../../lib/domain/planner/gating';
import { computeProgress } from '../../lib/domain/planner/progress';
import { mhWorld } from '../../data/mh-world/current';
import { mhWorldPlanner } from '../../data/mh-world/planner-current';

// T048 / SC-002: the planner's full recompute (requirements → sources → gating →
// progress) must be instant (< 100 ms) on a full goal, against the REAL bundle
// (5456 recipes, 7673 sources). Indexes are built once and reused, as the UI does.
const gearIdx = indexGameData(mhWorld);
const plannerIdx = indexPlannerData(mhWorldPlanner);

function fullCraftableSelection(): Selection {
  const craftable = new Set(mhWorldPlanner.recipes.filter((r) => r.craftable).map((r) => r.gearId));
  const armor: Selection['armor'] = {};
  for (const slot of ['head', 'chest', 'arms', 'waist', 'legs'] as const) {
    const piece = mhWorld.armor.find((a) => a.slot === slot && craftable.has(a.id));
    if (piece) armor[slot] = { id: piece.id, decorations: [] };
  }
  const weapon = mhWorld.weapons.find((w) => craftable.has(w.id));
  const charm = mhWorld.charms.find((c) => craftable.has(c.id));
  return {
    weapon: weapon ? { id: weapon.id, decorations: [] } : null,
    armor,
    charm: charm ? { id: charm.id } : null,
  };
}

describe('planner recompute performance (SC-002)', () => {
  const selection = fullCraftableSelection();
  const progress = { collected: {}, crafted: [] };

  it('recomputes a full goal plan in well under 100 ms', () => {
    for (let i = 0; i < 10; i++) {
      const req = computeRequirements(selection, plannerIdx);
      resolveSources(req.totals, plannerIdx);
      computeGating(req, 'high');
      computeProgress(req, progress);
    }
    const runs = 200;
    const start = performance.now();
    for (let i = 0; i < runs; i++) {
      const req = computeRequirements(selection, plannerIdx);
      resolveSources(req.totals, plannerIdx);
      computeGating(req, 'high');
      computeProgress(req, progress);
    }
    const avgMs = (performance.now() - start) / runs;
    expect(avgMs).toBeLessThan(100);
  });

  it('the timed goal is a real, fully-equipped, craftable build', () => {
    expect(selection.weapon).not.toBeNull();
    expect(Object.keys(selection.armor)).toHaveLength(5);
    const req = computeRequirements(selection, plannerIdx);
    expect(req.totals.length).toBeGreaterThan(0);
    expect(req.missing).toEqual([]);
    // Reference the gear index so the "unused import" is meaningful (names resolve).
    expect(gearIdx.weapon.get(selection.weapon!.id)).toBeTruthy();
  });
});
