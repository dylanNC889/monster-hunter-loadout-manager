import { describe, it, expect } from 'vitest';
import { indexGameData } from '../../lib/domain/types';
import { aggregateBaseSkills, capSkills } from '../../lib/domain/skills';
import { fixtureGameData, knownGoodSelection } from '../fixtures/mh-world';

const idx = indexGameData(fixtureGameData);

// FR-002: aggregate active skills from gear, decorations, and charm.
describe('aggregateBaseSkills', () => {
  it('sums innate + decoration + charm skill points (excluding set bonuses)', () => {
    const raw = aggregateBaseSkills(knownGoodSelection, idx);
    expect(raw.get('atk')).toBe(7); // head+1, arms+1, charm+2, 3× atk jewels
    expect(raw.get('we')).toBe(3); // chest+1, 2× weakness jewels
    expect(raw.get('ce')).toBe(3); // waist+2, 1× expert jewel
    expect(raw.get('hb')).toBe(1); // legs+1
    expect(raw.has('bonusA')).toBe(false); // set bonuses are not part of the base total
  });

  it('ignores unknown ids so partial/stale selections do not throw', () => {
    const raw = aggregateBaseSkills(
      { weapon: { id: 'ghost', decorations: ['nope'] }, armor: {}, charm: { id: 'missing' } },
      idx,
    );
    expect(raw.size).toBe(0);
  });
});

// FR-003: cap skills at max level and report wasted points.
describe('capSkills', () => {
  it('caps at maxLevel and reports wasted points', () => {
    const we = capSkills(new Map([['we', 5]]), idx).find((s) => s.skillId === 'we');
    expect(we).toMatchObject({ level: 3, rawLevel: 5, maxLevel: 3, wasted: 2 });
  });

  it('leaves under-cap skills untouched with zero waste', () => {
    const hb = capSkills(new Map([['hb', 1]]), idx).find((s) => s.skillId === 'hb');
    expect(hb).toMatchObject({ level: 1, wasted: 0 });
  });
});
