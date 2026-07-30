import { describe, it, expect } from 'vitest';
import { indexGameData } from '../../lib/domain/types';
import { filterGear, matchesQuery } from '../../lib/data/filter';
import { fixtureGameData } from '../fixtures/mh-world';

const idx = indexGameData(fixtureGameData);

// FR-010: search / filter selectable gear.
describe('matchesQuery', () => {
  it('matches case-insensitively; blank query matches all', () => {
    expect(matchesQuery('Attack Jewel', 'attack')).toBe(true);
    expect(matchesQuery('Attack Jewel', '   ')).toBe(true);
    expect(matchesQuery('Attack Jewel', 'guard')).toBe(false);
  });
});

describe('filterGear', () => {
  it('filters by item name', () => {
    expect(filterGear(fixtureGameData.armor, 'alpha', idx)).toHaveLength(5);
  });

  it('filters by a granted skill name', () => {
    const result = filterGear(fixtureGameData.armor, 'weakness', idx);
    expect(result.map((a) => a.id)).toEqual(['chest-alpha', 'chest-beta']);
  });

  it('returns everything for a blank query', () => {
    expect(filterGear(fixtureGameData.weapons, '  ', idx)).toHaveLength(fixtureGameData.weapons.length);
  });
});
