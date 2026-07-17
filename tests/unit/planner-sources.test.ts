import { describe, it, expect } from 'vitest';
import { indexPlannerData, type PlannerData } from '../../lib/domain/planner/types';
import { resolveSources } from '../../lib/domain/planner/sources';
import type { MaterialTotal } from '../../lib/domain/planner/requirements';

// T024 / FR-007, FR-008, FR-015: for each required material, its sources (already
// ordered most-accessible-first in the bundle), the recommended one, and a flag for
// materials with no source (e.g. event tickets) so the gap can be surfaced.

const DATA: PlannerData = {
  title: { id: 'mh-world', name: 'MH World', dataVersion: 'test-1' },
  provenance: { source: 'test', importedAt: '2026-01-01T00:00:00.000Z' },
  items: [
    { id: 'mhw-item-carapace', name: 'Bazelgeuse Carapace', rarity: 6 },
    { id: 'mhw-item-ticket', name: 'Appreciation Ticket', rarity: 5 },
  ],
  recipes: [],
  // Ordered most-accessible first (as the import guarantees): HR monster 69% before
  // the HR quest, and no source at all for the event ticket.
  sources: [
    { itemId: 'mhw-item-carapace', via: 'monster', ref: 'mhw-monster-37', refName: 'Bazelgeuse', method: 'Wound Back', rank: 'high', chance: 69 },
    { itemId: 'mhw-item-carapace', via: 'monster', ref: 'mhw-monster-37', refName: 'Bazelgeuse', method: 'Carve / Capture', rank: 'high', chance: 24 },
    { itemId: 'mhw-item-carapace', via: 'quest', ref: 'mhw-quest-100', refName: 'No Tomorrow for Usurpers', method: 'Quest reward', rank: 'high', chance: 20 },
  ],
  quests: [],
  monsters: [],
};

const idx = indexPlannerData(DATA);

const mat = (itemId: string, name: string, qty: number): MaterialTotal => ({ itemId, name, qty });

describe('resolveSources', () => {
  it('lists a material\'s sources with the most accessible first (FR-007/008)', () => {
    const [carapace] = resolveSources([mat('mhw-item-carapace', 'Bazelgeuse Carapace', 5)], idx);
    expect(carapace?.sources).toHaveLength(3);
    expect(carapace?.recommended?.chance).toBe(69);
    expect(carapace?.recommended?.via).toBe('monster');
    expect(carapace?.hasSource).toBe(true);
  });

  it('flags a material with no source so the gap can be shown (FR-015)', () => {
    const [ticket] = resolveSources([mat('mhw-item-ticket', 'Appreciation Ticket', 1)], idx);
    expect(ticket?.sources).toEqual([]);
    expect(ticket?.recommended).toBeNull();
    expect(ticket?.hasSource).toBe(false);
  });

  it('preserves the material quantity and name for display', () => {
    const [carapace] = resolveSources([mat('mhw-item-carapace', 'Bazelgeuse Carapace', 5)], idx);
    expect(carapace).toMatchObject({ qty: 5, name: 'Bazelgeuse Carapace' });
  });
});
