import { describe, it, expect } from 'vitest';
import { indexGameData, type GameData } from '../../../lib/domain/types';
import { guideBuildToSelection, alignDecorations } from '../../../lib/domain/guides/to-loadout';
import type { GuideBuild } from '../../../lib/domain/guides/types';

const data: GameData = {
  title: { id: 'mh-world', name: 'MH World', dataVersion: 't' },
  skills: [],
  bonuses: [],
  decorations: [],
  charms: [{ id: 'c-1', name: 'Challenger Charm V', skills: [] }],
  weapons: [{ id: 'w-1', name: 'Blade', type: 'great-sword', slots: [2], skills: [] }],
  armor: [
    { id: 'a-head', name: 'Helm', slot: 'head', decorationSlots: [4, 1, 1], skills: [] },
    { id: 'a-chest', name: 'Mail', slot: 'chest', decorationSlots: [1], skills: [] },
  ],
};
const idx = indexGameData(data);

describe('alignDecorations', () => {
  it('places decos into the smallest fitting slot, largest first; empties stay null', () => {
    // slots [4,1,1]; decos: a size-4 and a size-1
    const out = alignDecorations([4, 1, 1], [
      { refId: 'd4', name: 'Big', size: 4 },
      { refId: 'd1', name: 'Small', size: 1 },
    ]);
    expect(out).toEqual(['d4', 'd1', null]);
  });
  it('a decoration too big for any free slot is dropped, not forced', () => {
    expect(alignDecorations([1], [{ refId: 'd4', name: 'Big', size: 4 }])).toEqual([null]);
  });
});

const fullBuild: GuideBuild = {
  id: 'b',
  name: 'Test',
  weaponId: 'great-sword',
  checkpointIds: ['x'],
  fidelity: 'full',
  weapon: { refId: 'w-1', label: 'Blade', decorations: [{ refId: 'dX', name: 'Jewel', size: 2 }] },
  armor: [
    { slot: 'head', refId: 'a-head', label: 'Helm', decorations: [{ refId: 'dY', name: 'Jewel', size: 1 }] },
    { slot: 'chest', label: 'Missing Chest', unresolved: true }, // unresolved → left out
  ],
  charm: { refId: 'c-1', label: 'Challenger Charm V' },
  skills: [],
  attribution: { source: 's' },
};

describe('guideBuildToSelection', () => {
  it('builds a Selection with decorations aligned to each piece; flags incomplete for unresolved gear', () => {
    const { selection, incomplete } = guideBuildToSelection(fullBuild, idx);
    expect(selection.weapon).toEqual({ id: 'w-1', decorations: ['dX'] }); // weapon slots [2]
    // slots [4,1,1]: a size-1 deco takes the size-1 slot, leaving the size-4 slot free.
    expect(selection.armor.head).toEqual({ id: 'a-head', decorations: [null, 'dY', null] });
    expect(selection.armor.chest).toBeUndefined(); // unresolved, not faked (FR-015)
    expect(selection.charm).toEqual({ id: 'c-1' });
    expect(incomplete).toBe(true);
  });
});
