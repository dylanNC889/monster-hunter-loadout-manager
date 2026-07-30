import { describe, it, expect } from 'vitest';
import type { GuidesBundle } from '../../../lib/domain/guides/types';
import {
  checkpointsForAxis,
  weaponBuildsByCheckpoint,
  buildsForMonster,
} from '../../../lib/domain/guides/checkpoints';

function build(id: string, weaponId: string, checkpointIds: string[]): GuidesBundle['builds'][number] {
  return {
    id,
    name: `build ${id}`,
    weaponId,
    checkpointIds,
    fidelity: 'full',
    weapon: { label: 'W' },
    armor: [],
    skills: [],
    attribution: { source: 's' },
  };
}

const bundle: GuidesBundle = {
  title: { id: 'mh-world', name: 'MH World', dataVersion: 't' },
  provenance: { gamedataVersion: 'x', sources: [] },
  weapons: [{ id: 'great-sword', name: 'Great Sword' }],
  checkpoints: [
    { id: 'r-hr', axis: 'rank', order: 20, label: 'High Rank', rankTier: 'HR' },
    { id: 'r-mr6', axis: 'rank', order: 90, label: 'MR★ 6', rankTier: 'MR', starLevel: 6 },
    { id: 'r-mr4', axis: 'rank', order: 70, label: 'MR★ 4', rankTier: 'MR', starLevel: 4 },
    { id: 'r-fatalis', axis: 'rank', order: 130, label: 'Fatalis', rankTier: 'MR', endgameTier: 'fatalis' },
    { id: 's-nerg', axis: 'story', order: 40, label: 'Post-Nergigante', milestone: 'nergigante' },
    { id: 'c-alatreon', axis: 'counter', label: 'Alatreon', targetMonster: 'alatreon' },
    { id: 'c-fatalis', axis: 'counter', label: 'Fatalis', targetMonster: 'fatalis' },
  ],
  builds: [
    build('b1', 'great-sword', ['r-hr']),
    build('b2', 'great-sword', ['r-fatalis', 'c-fatalis']), // multi-axis, stored once
    build('b3', 'great-sword', ['c-alatreon']),
  ],
  counterGuidance: [],
};

describe('checkpointsForAxis', () => {
  it('orders rank checkpoints earliest → endgame by `order`', () => {
    expect(checkpointsForAxis(bundle, 'rank').map((c) => c.id)).toEqual([
      'r-hr',
      'r-mr4',
      'r-mr6',
      'r-fatalis',
    ]);
  });
  it('orders counter checkpoints by label (unordered axis)', () => {
    expect(checkpointsForAxis(bundle, 'counter').map((c) => c.id)).toEqual(['c-alatreon', 'c-fatalis']);
  });
});

describe('weaponBuildsByCheckpoint', () => {
  it('groups a weapon along the rank axis and shows interior gaps as empty groups (FR-004)', () => {
    const groups = weaponBuildsByCheckpoint(bundle, 'great-sword', 'rank');
    // HR (build) → MR4 (gap) → MR6 (gap) → Fatalis (build): unbroken path with interior gaps.
    expect(groups.map((g) => g.checkpoint.id)).toEqual(['r-hr', 'r-mr4', 'r-mr6', 'r-fatalis']);
    expect(groups.map((g) => g.builds.length)).toEqual([1, 0, 0, 1]);
  });
  it('a multi-axis build is reachable from each axis (stored once)', () => {
    const rank = weaponBuildsByCheckpoint(bundle, 'great-sword', 'rank');
    expect(rank.find((g) => g.checkpoint.id === 'r-fatalis')?.builds[0]?.id).toBe('b2');
    expect(buildsForMonster(bundle, 'fatalis').map((b) => b.id)).toEqual(['b2']);
  });
});

describe('buildsForMonster', () => {
  it('returns concrete counter builds keyed by target monster', () => {
    expect(buildsForMonster(bundle, 'alatreon').map((b) => b.id)).toEqual(['b3']);
    expect(buildsForMonster(bundle, 'kulve-taroth')).toEqual([]);
  });
});
