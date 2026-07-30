import { describe, it, expect } from 'vitest';
import { indexPlannerData, type PlannerData } from '../../lib/domain/planner/types';
import { computeRequirements } from '../../lib/domain/planner/requirements';
import type { Selection } from '../../lib/domain/types';

// T018/T019 / FR-004, FR-005, FR-006, SC-001, SC-003: per-piece materials and the
// aggregated, deduplicated grand total — summed across a weapon upgrade tree and
// shared across pieces — and non-craftable gear shown by acquisition.

const DATA: PlannerData = {
  title: { id: 'mh-world', name: 'MH World', dataVersion: 'test-1' },
  provenance: { source: 'test', importedAt: '2026-01-01T00:00:00.000Z' },
  items: [
    { id: 'mhw-item-iron-ore', name: 'Iron Ore', rarity: 1 },
    { id: 'mhw-item-machalite-ore', name: 'Machalite Ore', rarity: 3 },
    { id: 'mhw-item-bazelgeuse-carapace', name: 'Bazelgeuse Carapace', rarity: 6 },
  ],
  recipes: [
    {
      gearId: 'mhw-weapon-2',
      craftable: true,
      steps: [
        { label: 'Iron Katana I', rank: 'low', materials: [{ itemId: 'mhw-item-iron-ore', qty: 3 }] },
        {
          label: 'Iron Katana II',
          rank: 'high',
          materials: [
            { itemId: 'mhw-item-iron-ore', qty: 5 },
            { itemId: 'mhw-item-machalite-ore', qty: 2 },
          ],
        },
      ],
    },
    {
      gearId: 'mhw-armor-10',
      craftable: true,
      steps: [
        {
          rank: 'high',
          materials: [
            { itemId: 'mhw-item-bazelgeuse-carapace', qty: 5 },
            { itemId: 'mhw-item-iron-ore', qty: 2 },
          ],
        },
      ],
    },
    { gearId: 'mhw-weapon-9', craftable: false, acquisition: 'Kulve Taroth (Kjárr weapon)', steps: [] },
  ],
  sources: [],
  quests: [],
  monsters: [],
};

const idx = indexPlannerData(DATA);

const sel = (over: Partial<Selection>): Selection => ({ weapon: null, armor: {}, charm: null, ...over });

describe('computeRequirements', () => {
  it('sums a weapon upgrade tree per piece (FR-004)', () => {
    const req = computeRequirements(sel({ weapon: { id: 'mhw-weapon-2', decorations: [] } }), idx);
    const piece = req.pieces.find((p) => p.gearId === 'mhw-weapon-2');
    expect(piece?.craftable).toBe(true);
    expect(piece?.materials.map((m) => ({ itemId: m.itemId, qty: m.qty }))).toEqual([
      { itemId: 'mhw-item-iron-ore', qty: 8 }, // 3 + 5 across the two steps
      { itemId: 'mhw-item-machalite-ore', qty: 2 },
    ]);
  });

  it('aggregates a deduplicated grand total across pieces and steps (FR-005, SC-003)', () => {
    const req = computeRequirements(
      sel({
        weapon: { id: 'mhw-weapon-2', decorations: [] },
        armor: { head: { id: 'mhw-armor-10', decorations: [] } },
      }),
      idx,
    );
    // Iron Ore is shared: 8 (weapon) + 2 (armor) = 10.
    const map = Object.fromEntries(req.totals.map((t) => [t.itemId, t.qty]));
    expect(map).toEqual({
      'mhw-item-iron-ore': 10,
      'mhw-item-machalite-ore': 2,
      'mhw-item-bazelgeuse-carapace': 5,
    });
  });

  it('resolves item names for display', () => {
    const req = computeRequirements(sel({ weapon: { id: 'mhw-weapon-2', decorations: [] } }), idx);
    expect(req.totals.find((t) => t.itemId === 'mhw-item-iron-ore')?.name).toBe('Iron Ore');
  });

  it('shows a non-craftable piece by acquisition, not materials (FR-006)', () => {
    const req = computeRequirements(sel({ weapon: { id: 'mhw-weapon-9', decorations: [] } }), idx);
    const piece = req.pieces.find((p) => p.gearId === 'mhw-weapon-9');
    expect(piece?.craftable).toBe(false);
    expect(piece?.acquisition).toMatch(/Kulve Taroth/);
    expect(piece?.materials).toEqual([]);
    // A non-craftable piece contributes nothing to the totals.
    expect(req.totals).toEqual([]);
  });

  it('flags gear with no recipe data as a gap, not empty requirements (FR-015)', () => {
    const req = computeRequirements(sel({ weapon: { id: 'mhw-weapon-404', decorations: [] } }), idx);
    expect(req.missing).toContain('mhw-weapon-404');
    expect(req.pieces.find((p) => p.gearId === 'mhw-weapon-404')?.dataGap).toBe(true);
  });

  it('ignores empty slots', () => {
    const req = computeRequirements(sel({}), idx);
    expect(req.pieces).toEqual([]);
    expect(req.totals).toEqual([]);
  });
});
