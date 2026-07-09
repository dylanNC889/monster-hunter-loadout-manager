import { describe, it, expect } from 'vitest';
import { listTitles, getGameData, getGameIndex, hasTitle } from '../../lib/data/registry';

// FR-009 / SC-007: titles are isolated; adding a title is data-only.
describe('title registry', () => {
  it('lists at least two isolated titles', () => {
    const ids = listTitles().map((t) => t.id);
    expect(ids).toContain('mh-world');
    expect(ids).toContain('mh-rise');
  });

  it('returns only that title’s data — no cross-title bleed', () => {
    const world = getGameData('mh-world');
    const rise = getGameData('mh-rise');
    expect(world && rise).toBeTruthy();
    const worldWeaponIds = new Set(world!.weapons.map((w) => w.id));
    for (const w of rise!.weapons) {
      expect(worldWeaponIds.has(w.id)).toBe(false);
    }
    expect(getGameIndex('mh-rise')!.data.title.id).toBe('mh-rise');
  });

  it('reports unknown titles', () => {
    expect(hasTitle('mh-nope')).toBe(false);
    expect(getGameData('mh-nope')).toBeNull();
  });
});
