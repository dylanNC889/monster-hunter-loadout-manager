import { describe, it, expect } from 'vitest';
import { createGoal, getGoal, readAllGoals, removeGoal, updateGoal } from '../../lib/local/goal-store';
import type { Selection } from '../../lib/domain/types';

// T010 / FR-002: a goal is a snapshot of a target build, independent of later edits
// to any source loadout; re-sync is an explicit overwrite.

function fakeStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    removeItem: (k) => void m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    },
  } as Storage;
}

const sel = (weaponId: string): Selection => ({
  weapon: { id: weaponId, decorations: [] },
  armor: {},
  charm: null,
});

describe('goal snapshot store', () => {
  it('captures the build independent of later mutations to the source object', () => {
    const s = fakeStorage();
    const source = sel('mhw-weapon-1');
    const g = createGoal(s, { name: 'G', titleId: 'mh-world', dataVersion: 'v1', selection: source });
    // Mutate the source after the goal was created — the goal must not change.
    source.weapon!.id = 'CHANGED';
    expect(getGoal(s, g.id)?.selection.weapon?.id).toBe('mhw-weapon-1');
  });

  it('re-sync explicitly overwrites the snapshot', () => {
    const s = fakeStorage();
    const g = createGoal(s, { name: 'G', titleId: 'mh-world', dataVersion: 'v1', selection: sel('mhw-weapon-1') });
    updateGoal(s, g.id, { selection: sel('mhw-weapon-2') });
    expect(getGoal(s, g.id)?.selection.weapon?.id).toBe('mhw-weapon-2');
  });

  it('starts with empty progress', () => {
    const s = fakeStorage();
    const g = createGoal(s, { name: 'G', titleId: 'mh-world', dataVersion: null, selection: sel('mhw-weapon-1') });
    expect(g.progress).toEqual({ collected: {}, crafted: [] });
  });

  it('lists newest first, renames, and deletes', () => {
    const s = fakeStorage();
    const a = createGoal(s, { name: 'A', titleId: 'mh-world', dataVersion: null, selection: sel('mhw-weapon-1') });
    const b = createGoal(s, { name: 'B', titleId: 'mh-world', dataVersion: null, selection: sel('mhw-weapon-2') });
    expect(readAllGoals(s).map((g) => g.id)).toEqual([b.id, a.id]);

    updateGoal(s, a.id, { name: 'A2' });
    expect(getGoal(s, a.id)?.name).toBe('A2');

    removeGoal(s, b.id);
    expect(readAllGoals(s).map((g) => g.id)).toEqual([a.id]);
  });
});
