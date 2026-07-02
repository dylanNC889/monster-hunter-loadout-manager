import { describe, it, expect } from 'vitest';
import { indexGameData } from '../../lib/domain/types';
import { evaluateBonuses } from '../../lib/domain/bonuses';
import { computeBuild } from '../../lib/domain/build';
import { fixtureGameData, knownGoodSelection } from '../fixtures/mh-world';

const idx = indexGameData(fixtureGameData);

// FR-004: detect active set/group bonuses by equipped-piece count.
describe('evaluateBonuses', () => {
  it('activates the set bonus once the piece threshold is met', () => {
    const active = evaluateBonuses(knownGoodSelection, idx);
    expect(active).toHaveLength(1);
    expect(active[0]).toMatchObject({ bonusId: 'alpha-set', piecesEquipped: 5 });
    expect(active[0]?.grants).toEqual([{ skillId: 'bonusA', level: 1 }]);
  });

  it('does not activate below the threshold', () => {
    const twoPieces = {
      weapon: null,
      armor: {
        head: { id: 'head-alpha', decorations: [null] },
        chest: { id: 'chest-alpha', decorations: [null] },
      },
      charm: null,
    };
    expect(evaluateBonuses(twoPieces, idx)).toHaveLength(0);
  });
});

// FR-002 + FR-004 integration: bonuses fold into the final capped skills.
describe('computeBuild bonus integration', () => {
  it('includes the set-bonus skill in the computed skills', () => {
    const { skills } = computeBuild(knownGoodSelection, idx);
    const bonusA = skills.find((s) => s.skillId === 'bonusA');
    expect(bonusA).toMatchObject({ level: 1, maxLevel: 1, wasted: 0 });
    expect(skills.find((s) => s.skillId === 'atk')).toMatchObject({ level: 7 });
  });
});
