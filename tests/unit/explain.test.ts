import { describe, it, expect } from 'vitest';
import { indexGameData } from '../../lib/domain/types';
import { explainSkills } from '../../lib/domain/explain';
import { fixtureGameData, knownGoodSelection } from '../fixtures/mh-world';

const idx = indexGameData(fixtureGameData);

describe('explainSkills', () => {
  const sources = explainSkills(knownGoodSelection, idx);

  it('attributes every point of a skill to a source (summing to the raw total)', () => {
    const atkTotal = (sources['atk'] ?? []).reduce((n, s) => n + s.level, 0);
    expect(atkTotal).toBe(7); // head +1, arms +1, charm +2, 3× attack jewels
    expect(sources['atk']).toContainEqual({ source: 'Charm: Attack Charm', level: 2 });
  });

  it('attributes set-bonus skills to the bonus', () => {
    expect(sources['bonusA']).toEqual([{ source: 'Set bonus: Alpha Set Bonus', level: 1 }]);
  });

  it('produces no entry for skills not present', () => {
    expect(sources['nonexistent']).toBeUndefined();
  });
});
