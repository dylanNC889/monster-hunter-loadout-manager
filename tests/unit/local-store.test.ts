import { describe, it, expect } from 'vitest';
import { readAll, getOne, saveNew, updateOne, removeOne, importLoadouts } from '../../lib/local/store';
import { knownGoodSelection } from '../fixtures/mh-world';

/** Minimal in-memory Storage for testing (Node has no localStorage). */
function fakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k) => map.get(k) ?? null,
    key: (i) => Array.from(map.keys())[i] ?? null,
    removeItem: (k) => void map.delete(k),
    setItem: (k, v) => void map.set(k, v),
  };
}

const draft = {
  name: 'Crit Build',
  titleId: 'mh-world',
  dataVersion: 'sample',
  selection: knownGoodSelection,
};

describe('local loadout store', () => {
  it('starts empty and round-trips a saved loadout', () => {
    const s = fakeStorage();
    expect(readAll(s)).toEqual([]);
    const saved = saveNew(s, draft);
    expect(saved.id).toBeTruthy();
    expect(getOne(s, saved.id)).toMatchObject({ name: 'Crit Build', selection: knownGoodSelection });
    expect(readAll(s)).toHaveLength(1);
  });

  it('updates name while preserving id', () => {
    const s = fakeStorage();
    const saved = saveNew(s, draft);
    const updated = updateOne(s, saved.id, { name: 'Renamed' });
    expect(updated?.id).toBe(saved.id);
    expect(getOne(s, saved.id)?.name).toBe('Renamed');
  });

  it('deletes a loadout', () => {
    const s = fakeStorage();
    const saved = saveNew(s, draft);
    removeOne(s, saved.id);
    expect(getOne(s, saved.id)).toBeNull();
    expect(readAll(s)).toEqual([]);
  });

  it('tolerates corrupt storage', () => {
    const s = fakeStorage();
    s.setItem('mhlm.loadouts.v1', 'not json');
    expect(readAll(s)).toEqual([]);
  });

  it('imports valid entries and skips invalid ones', () => {
    const s = fakeStorage();
    const n = importLoadouts(s, [
      { name: 'A', selection: knownGoodSelection },
      { name: 'B', titleId: 'mh-world', selection: knownGoodSelection },
      { notName: true },
      'garbage',
    ]);
    expect(n).toBe(2);
    expect(readAll(s)).toHaveLength(2);
    expect(readAll(s).every((l) => l.id)).toBe(true); // fresh ids assigned
  });

  it('ignores non-array import payloads', () => {
    const s = fakeStorage();
    expect(importLoadouts(s, { nope: 1 })).toBe(0);
  });
});
