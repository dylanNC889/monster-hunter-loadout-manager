import { describe, it, expect } from 'vitest';
import type { GuideBuild } from '../../../lib/domain/guides/types';
import { isFull, slotsWithoutDecorations, toBuilderSeed } from '../../../lib/domain/guides/fidelity';

const fullBuild: GuideBuild = {
  id: 'full',
  name: 'Full test build',
  weaponId: 'great-sword',
  checkpointIds: ['r-fatalis'],
  fidelity: 'full',
  weapon: { refId: 'w-1', label: 'Lightbreak Blade' },
  armor: [
    { slot: 'head', refId: 'a-head', label: 'Kaiser Crown β+', decorations: [{ refId: 'd-1', name: 'Expert Jewel+ 4', size: 4 }] },
    { slot: 'chest', refId: 'a-chest', label: 'Kaiser Mail β+', decorations: [] },
  ],
  charm: { refId: 'c-1', label: 'Challenger Charm V' },
  skills: [{ name: 'Weakness Exploit', level: 3 }],
  attribution: { source: 's' },
};

const partialBuild: GuideBuild = {
  id: 'partial',
  name: 'Partial test build',
  weaponId: 'sword-and-shield',
  checkpointIds: ['c-alatreon'],
  fidelity: 'partial',
  weapon: { label: 'any melee', swappableElement: 'ice|fire' },
  armor: [
    { slot: 'head', refId: 'a-velk-head', label: 'Velkhana Helm β+' }, // no decorations (partial)
    { slot: 'chest', label: 'Mystery Chest', unresolved: true }, // unresolved gear
  ],
  charm: { refId: 'c-1', label: 'Challenger Charm V' },
  skills: [{ name: 'Critical Element', level: 1 }],
  attribution: { source: 's' },
};

describe('fidelity', () => {
  it('isFull distinguishes full vs partial', () => {
    expect(isFull(fullBuild)).toBe(true);
    expect(isFull(partialBuild)).toBe(false);
  });

  it('slotsWithoutDecorations flags slots lacking per-slot decos', () => {
    expect(slotsWithoutDecorations(fullBuild)).toEqual(['chest']); // chest has empty deco array
    expect(slotsWithoutDecorations(partialBuild)).toEqual(['head', 'chest']);
  });
});

describe('toBuilderSeed', () => {
  it('seeds a full build with gear + per-slot decorations', () => {
    const seed = toBuilderSeed(fullBuild);
    expect(seed.weapon).toEqual({ id: 'w-1', decorations: [] });
    expect(seed.armor.head).toEqual({ id: 'a-head', decorations: ['d-1'] });
    expect(seed.charm).toEqual({ id: 'c-1' });
    expect(seed.incomplete).toBe(false);
  });

  it('seeds a partial build with known gear and EMPTY deco slots; never invents (FR-012)', () => {
    const seed = toBuilderSeed(partialBuild, { element: 'ice' });
    expect(seed.armor.head).toEqual({ id: 'a-velk-head', decorations: [] });
    expect(seed.armor.chest).toBeUndefined(); // unresolved gear omitted, not faked
    expect(seed.weapon).toBeNull(); // "any melee" has no refId
    expect(seed.incomplete).toBe(true);
    expect(seed.element).toBe('ice'); // element-swap passthrough (FR-010)
  });
});
