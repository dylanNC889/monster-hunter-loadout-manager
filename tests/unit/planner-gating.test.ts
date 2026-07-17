import { describe, it, expect } from 'vitest';
import { indexPlannerData, type PlannerData } from '../../lib/domain/planner/types';
import { computeRequirements } from '../../lib/domain/planner/requirements';
import { computeGating, isRankLocked } from '../../lib/domain/planner/gating';
import type { Selection } from '../../lib/domain/types';

// T027 / FR-009, FR-010, FR-015: required rank per piece; elements above the
// player's self-reported rank flagged locked; the forge-unlock quest surfaced as a
// known data gap (MHWorldData has no forge-unlock mapping — research D3).

const DATA: PlannerData = {
  title: { id: 'mh-world', name: 'MH World', dataVersion: 'test-1' },
  provenance: { source: 'test', importedAt: '2026-01-01T00:00:00.000Z' },
  items: [{ id: 'mhw-item-x', name: 'X' }],
  recipes: [
    {
      gearId: 'mhw-weapon-2',
      craftable: true,
      steps: [
        { rank: 'low', materials: [{ itemId: 'mhw-item-x', qty: 1 }] },
        { rank: 'high', materials: [{ itemId: 'mhw-item-x', qty: 1 }] },
      ],
    },
    { gearId: 'mhw-armor-10', craftable: true, steps: [{ rank: 'master', materials: [{ itemId: 'mhw-item-x', qty: 1 }] }] },
  ],
  sources: [],
  quests: [],
  monsters: [],
};

const idx = indexPlannerData(DATA);
const sel: Selection = {
  weapon: { id: 'mhw-weapon-2', decorations: [] },
  armor: { head: { id: 'mhw-armor-10', decorations: [] } },
  charm: null,
};
const req = computeRequirements(sel, idx);

describe('isRankLocked', () => {
  it('locks a rank strictly above the player\'s', () => {
    expect(isRankLocked('master', 'high')).toBe(true);
    expect(isRankLocked('high', 'high')).toBe(false);
    expect(isRankLocked('low', 'master')).toBe(false);
  });
  it('locks nothing when the player has not set a rank', () => {
    expect(isRankLocked('master', undefined)).toBe(false);
  });
});

describe('computeGating', () => {
  it('derives each piece\'s required rank from its highest craft step (FR-009)', () => {
    const g = computeGating(req, undefined);
    expect(g.pieces.find((p) => p.gearId === 'mhw-weapon-2')?.requiredRank).toBe('high');
    expect(g.pieces.find((p) => p.gearId === 'mhw-armor-10')?.requiredRank).toBe('master');
    expect(g.maxRank).toBe('master'); // the whole build needs Master Rank
  });

  it('flags pieces gated above the player\'s rank as locked (FR-010)', () => {
    const g = computeGating(req, 'high');
    expect(g.pieces.find((p) => p.gearId === 'mhw-weapon-2')?.locked).toBe(false);
    expect(g.pieces.find((p) => p.gearId === 'mhw-armor-10')?.locked).toBe(true);
    expect(g.anyLocked).toBe(true);
  });

  it('locks nothing when no hunter rank is set', () => {
    const g = computeGating(req, undefined);
    expect(g.anyLocked).toBe(false);
  });

  it('marks the forge-unlock quest as an unavailable data point (FR-015)', () => {
    const g = computeGating(req, undefined);
    expect(g.pieces.every((p) => p.forgeUnlockKnown === false)).toBe(true);
  });
});
