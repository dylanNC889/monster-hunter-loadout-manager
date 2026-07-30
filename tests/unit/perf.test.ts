import { describe, it, expect } from 'vitest';
import { indexGameData, type Selection } from '../../lib/domain/types';
import { computeBuild } from '../../lib/domain/build';
import { explainSkills } from '../../lib/domain/explain';
import { mhWorld } from '../../data/mh-world/current';

// T057 / SC-005: recompute must feel instant (< 100 ms) on typical edits. Measured
// against the REAL imported dataset (3544 weapons, 1595 armor, …), on a full build
// (every slot equipped, every decoration slot filled) — the worst case, so if this
// clears 100 ms a one-piece edit does too. The index is built once and reused, as
// the client does; an edit only re-runs computeBuild + explainSkills.
const idx = indexGameData(mhWorld);

function fillSlots(slots: number[]): (string | null)[] {
  return slots.map((size) => idx.data.decorations.find((d) => d.size <= size)?.id ?? null);
}

function fullSelection(): Selection {
  const armor: Selection['armor'] = {};
  for (const slot of ['head', 'chest', 'arms', 'waist', 'legs'] as const) {
    const piece =
      idx.data.armor.find((a) => a.slot === slot && a.decorationSlots.length > 0) ??
      idx.data.armor.find((a) => a.slot === slot);
    if (piece) armor[slot] = { id: piece.id, decorations: fillSlots(piece.decorationSlots) };
  }
  const weapon = idx.data.weapons.find((w) => w.slots.length > 0) ?? idx.data.weapons[0];
  const charm = idx.data.charms[0];
  return {
    weapon: weapon ? { id: weapon.id, decorations: fillSlots(weapon.slots) } : null,
    armor,
    charm: charm ? { id: charm.id } : null,
  };
}

describe('recompute performance (SC-005)', () => {
  const selection = fullSelection();

  it('recomputes a full build in well under 100 ms', () => {
    // Warm up so we don't time first-call/JIT costs.
    for (let i = 0; i < 10; i++) {
      computeBuild(selection, idx);
      explainSkills(selection, idx);
    }
    const runs = 200;
    const start = performance.now();
    for (let i = 0; i < runs; i++) {
      computeBuild(selection, idx);
      explainSkills(selection, idx);
    }
    const avgMs = (performance.now() - start) / runs;
    expect(avgMs).toBeLessThan(100);
  });

  it('the timed build is a real, valid, fully-equipped selection', () => {
    // Guards against the perf test passing on a trivial (empty) build.
    expect(selection.weapon).not.toBeNull();
    expect(Object.keys(selection.armor)).toHaveLength(5);
    const result = computeBuild(selection, idx);
    expect(result.validation.valid).toBe(true);
    expect(result.skills.length).toBeGreaterThan(0);
  });
});
