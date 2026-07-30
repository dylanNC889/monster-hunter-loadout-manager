import { describe, it, expect } from 'vitest';
import { indexGameData, type Selection } from '../../lib/domain/types';
import {
  describeMissing,
  findMissingEntities,
  isStaleVersion,
  pruneMissing,
} from '../../lib/data/stale';
import { computeBuild } from '../../lib/domain/build';
import { fixtureGameData, knownGoodSelection } from '../fixtures/mh-world';

const idx = indexGameData(fixtureGameData);

// T056: a loadout saved against older game data must be reported, not silently broken.
describe('isStaleVersion', () => {
  it('is stale only when a recorded version differs from the current one', () => {
    expect(isStaleVersion('old-1', 'new-2')).toBe(true);
    expect(isStaleVersion('same', 'same')).toBe(false);
    expect(isStaleVersion(null, 'new-2')).toBe(false); // never recorded: nothing to compare
  });
});

describe('findMissingEntities', () => {
  it('finds nothing in a fully valid selection', () => {
    expect(findMissingEntities(knownGoodSelection, idx)).toEqual([]);
  });

  it('reports a removed weapon, armor piece, and charm by location', () => {
    const selection: Selection = {
      weapon: { id: 'gone-weapon', decorations: [] },
      armor: { head: { id: 'gone-helm', decorations: [] }, chest: { id: 'chest-alpha', decorations: [null] } },
      charm: { id: 'gone-charm' },
    };
    expect(findMissingEntities(selection, idx)).toEqual([
      { location: 'weapon', id: 'gone-weapon', kind: 'weapon' },
      { location: 'armor.head', id: 'gone-helm', kind: 'armor' },
      { location: 'charm', id: 'gone-charm', kind: 'charm' },
    ]);
  });

  it('reports a removed decoration inside a piece that still exists', () => {
    const selection: Selection = {
      weapon: { id: 'w1', decorations: ['gone-deco', 'atk-deco'] },
      armor: {},
      charm: null,
    };
    expect(findMissingEntities(selection, idx)).toEqual([
      { location: 'weapon.decorations[0]', id: 'gone-deco', kind: 'decoration' },
    ]);
  });

  it('does not look inside a piece that is itself missing', () => {
    const selection: Selection = {
      weapon: { id: 'gone-weapon', decorations: ['also-gone'] },
      armor: {},
      charm: null,
    };
    expect(findMissingEntities(selection, idx)).toHaveLength(1);
  });
});

describe('pruneMissing', () => {
  it('leaves a valid selection untouched', () => {
    expect(pruneMissing(knownGoodSelection, idx)).toEqual(knownGoodSelection);
  });

  it('clears removed gear so the remaining build still computes', () => {
    const selection: Selection = {
      weapon: { id: 'gone-weapon', decorations: [] },
      armor: { head: { id: 'gone-helm', decorations: [] }, chest: { id: 'chest-alpha', decorations: ['we-deco'] } },
      charm: { id: 'gone-charm' },
    };
    const pruned = pruneMissing(selection, idx);
    expect(pruned.weapon).toBeNull();
    expect(pruned.armor.head).toBeNull();
    expect(pruned.armor.chest).toEqual({ id: 'chest-alpha', decorations: ['we-deco'] });
    expect(pruned.charm).toBeNull();

    // The pruned build is valid, where the original would have raised UNKNOWN_ENTITY.
    expect(computeBuild(pruned, idx).validation.valid).toBe(true);
    expect(computeBuild(selection, idx).validation.valid).toBe(false);
  });

  it('clears a removed decoration but keeps its slot', () => {
    const selection: Selection = {
      weapon: { id: 'w1', decorations: ['gone-deco', 'atk-deco'] },
      armor: {},
      charm: null,
    };
    expect(pruneMissing(selection, idx).weapon?.decorations).toEqual([null, 'atk-deco']);
  });

  // A re-import can change how many slots a piece has.
  it('re-fits the decoration array when the piece slot count shrank', () => {
    const selection: Selection = {
      weapon: { id: 'w1', decorations: ['atk-deco', 'atk-deco', 'atk-deco', 'atk-deco'] },
      armor: { waist: { id: 'waist-alpha', decorations: ['atk-deco'] } }, // waist has 0 slots
      charm: null,
    };
    const pruned = pruneMissing(selection, idx);
    expect(pruned.weapon?.decorations).toHaveLength(2); // w1 has slots [2, 1]
    expect(pruned.armor.waist?.decorations).toEqual([]);
  });
});

describe('describeMissing', () => {
  it('lists the locations', () => {
    expect(
      describeMissing([
        { location: 'weapon', id: 'x', kind: 'weapon' },
        { location: 'armor.head', id: 'y', kind: 'armor' },
      ]),
    ).toBe('weapon, armor.head');
  });
});
