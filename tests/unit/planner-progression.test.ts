import { describe, it, expect } from 'vitest';
import { computeProgression } from '../../lib/domain/planner/gating';
import type { GoalGating } from '../../lib/domain/planner/gating';

// T036 / FR-011: an ordered progression path of the ranks the build needs, with the
// next actionable step highlighted given the player's progress.

const gating = (hunterRank: string | undefined): GoalGating => ({
  hunterRank,
  anyLocked: false,
  maxRank: 'master',
  pieces: [
    { gearId: 'w', requiredRank: 'high', locked: false, forgeUnlockKnown: false },
    { gearId: 'a', requiredRank: 'master', locked: false, forgeUnlockKnown: false },
    { gearId: 'b', requiredRank: 'high', locked: false, forgeUnlockKnown: false },
  ],
});

describe('computeProgression', () => {
  it('orders the ranks the build needs, low → master (FR-011)', () => {
    const path = computeProgression(gating(undefined));
    expect(path.steps.map((s) => s.rank)).toEqual(['high', 'master']);
    // Counts how many pieces each rank unlocks.
    expect(path.steps.find((s) => s.rank === 'high')?.pieceCount).toBe(2);
    expect(path.steps.find((s) => s.rank === 'master')?.pieceCount).toBe(1);
  });

  it('highlights the next step and marks reached ranks given progress', () => {
    const path = computeProgression(gating('high'));
    const high = path.steps.find((s) => s.rank === 'high');
    const master = path.steps.find((s) => s.rank === 'master');
    expect(high?.reached).toBe(true);
    expect(master?.reached).toBe(false);
    expect(path.nextRank).toBe('master');
    expect(master?.isNext).toBe(true);
    expect(high?.isNext).toBe(false);
  });

  it('with no recorded rank, the lowest needed rank is next', () => {
    const path = computeProgression(gating(undefined));
    expect(path.nextRank).toBe('high');
    expect(path.steps.find((s) => s.rank === 'high')?.isNext).toBe(true);
  });

  it('is complete (no next) once the player has reached the top rank', () => {
    const path = computeProgression(gating('master'));
    expect(path.nextRank).toBeUndefined();
    expect(path.steps.every((s) => s.reached)).toBe(true);
  });
});
