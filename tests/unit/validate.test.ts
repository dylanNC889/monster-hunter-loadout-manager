import { describe, it, expect } from 'vitest';
import { indexGameData } from '../../lib/domain/types';
import { validateSelection } from '../../lib/domain/validate';
import { fixtureGameData, knownGoodSelection } from '../fixtures/mh-world';

const idx = indexGameData(fixtureGameData);

// FR-005: decoration slot-fit and slot-count validation.
describe('validateSelection', () => {
  it('accepts a fully valid build', () => {
    expect(validateSelection(knownGoodSelection, idx)).toEqual({ valid: true, errors: [] });
  });

  it('rejects a decoration larger than its slot (US1 acceptance scenario 2)', () => {
    const result = validateSelection(
      { weapon: { id: 'w1', decorations: ['big-deco', null] }, armor: {}, charm: null },
      idx,
    );
    expect(result.valid).toBe(false);
    expect(result.errors).toContainEqual(
      expect.objectContaining({ code: 'DECORATION_TOO_LARGE', location: 'weapon.decorations[0]' }),
    );
  });

  it('rejects more decorations than the piece has slots', () => {
    const result = validateSelection(
      { weapon: { id: 'w1', decorations: ['atk-deco', 'atk-deco', 'atk-deco'] }, armor: {}, charm: null },
      idx,
    );
    expect(result.errors).toContainEqual(expect.objectContaining({ code: 'TOO_MANY_DECORATIONS' }));
  });

  it('flags unknown entities', () => {
    const result = validateSelection(
      { weapon: null, armor: { head: { id: 'nope', decorations: [] } }, charm: null },
      idx,
    );
    expect(result.errors).toContainEqual(
      expect.objectContaining({ code: 'UNKNOWN_ENTITY', location: 'armor.head' }),
    );
  });

  it('allows a partial/empty build (no pieces selected)', () => {
    expect(validateSelection({ weapon: null, armor: {}, charm: null }, idx).valid).toBe(true);
  });
});
