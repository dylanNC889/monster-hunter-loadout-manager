import { describe, it, expect } from 'vitest';
import { indexPlannerData, type GoalProgress, type PlannerData } from '../../lib/domain/planner/types';
import { computeRequirements } from '../../lib/domain/planner/requirements';
import { computeProgress, setCollected } from '../../lib/domain/planner/progress';
import type { Selection } from '../../lib/domain/types';

// T030 / FR-012: remaining requirements and overall completion from collected
// materials + crafted pieces; a piece with all its materials collected is
// ready-to-craft.

const DATA: PlannerData = {
  title: { id: 'mh-world', name: 'MH World', dataVersion: 'test-1' },
  provenance: { source: 'test', importedAt: '2026-01-01T00:00:00.000Z' },
  items: [
    { id: 'mhw-item-iron-ore', name: 'Iron Ore' },
    { id: 'mhw-item-machalite-ore', name: 'Machalite Ore' },
  ],
  recipes: [
    { gearId: 'mhw-weapon-2', craftable: true, steps: [{ rank: 'low', materials: [{ itemId: 'mhw-item-iron-ore', qty: 8 }, { itemId: 'mhw-item-machalite-ore', qty: 2 }] }] },
    { gearId: 'mhw-armor-10', craftable: true, steps: [{ rank: 'high', materials: [{ itemId: 'mhw-item-iron-ore', qty: 2 }] }] },
  ],
  sources: [],
  quests: [],
  monsters: [],
};

const idx = indexPlannerData(DATA);
const sel: Selection = {
  weapon: { id: 'mhw-weapon-2', decorations: [] },
  armor: { head: { id: 'mhw-armor-10', decorations: [] } },
  charm: null,
};
const req = computeRequirements(sel, idx); // totals: iron-ore 10, machalite 2

const progress = (over: Partial<GoalProgress>): GoalProgress => ({ collected: {}, crafted: [], ...over });

describe('computeProgress', () => {
  it('computes remaining per material and overall percent (FR-012)', () => {
    const p = computeProgress(req, progress({ collected: { 'mhw-item-iron-ore': 10, 'mhw-item-machalite-ore': 1 } }));
    const iron = p.materials.find((m) => m.itemId === 'mhw-item-iron-ore');
    const mach = p.materials.find((m) => m.itemId === 'mhw-item-machalite-ore');
    expect(iron).toMatchObject({ required: 10, collected: 10, remaining: 0, done: true });
    expect(mach).toMatchObject({ required: 2, collected: 1, remaining: 1, done: false });
    expect(p.percent).toBe(92); // (10 + 1) / (10 + 2)
    expect(p.complete).toBe(false);
  });

  it('caps over-collection and reaches 100% when everything is gathered', () => {
    const p = computeProgress(req, progress({ collected: { 'mhw-item-iron-ore': 99, 'mhw-item-machalite-ore': 2 } }));
    expect(p.percent).toBe(100);
    expect(p.complete).toBe(true);
  });

  it('marks a piece ready-to-craft once its own materials are collected (FR-012)', () => {
    // Armor needs iron-ore 2; the weapon needs more. Collect just enough for armor.
    const p = computeProgress(req, progress({ collected: { 'mhw-item-iron-ore': 2 } }));
    expect(p.pieces.find((x) => x.gearId === 'mhw-armor-10')?.ready).toBe(true);
    expect(p.pieces.find((x) => x.gearId === 'mhw-weapon-2')?.ready).toBe(false);
  });

  it('reflects crafted pieces', () => {
    const p = computeProgress(req, progress({ crafted: ['mhw-armor-10'] }));
    expect(p.pieces.find((x) => x.gearId === 'mhw-armor-10')?.crafted).toBe(true);
    expect(p.craftedCount).toBe(1);
  });

  it('is 100% for a build with nothing to craft', () => {
    const empty = computeRequirements({ weapon: null, armor: {}, charm: null }, idx);
    expect(computeProgress(empty, progress({})).percent).toBe(100);
  });
});

// Partial-material quantity (backlog enhancement — "3 of 5"): the checklist slider
// records HAVING SOME of a material, not just all-or-nothing.
describe('setCollected', () => {
  it('records a partial quantity, immutably', () => {
    const p0 = progress({ collected: { 'mhw-item-iron-ore': 1 } });
    const p1 = setCollected(p0, 'mhw-item-iron-ore', 3, 10);
    expect(p1.collected['mhw-item-iron-ore']).toBe(3);
    // Input is not mutated.
    expect(p0.collected['mhw-item-iron-ore']).toBe(1);
    // Progress reflects the partial amount.
    expect(computeProgress(req, p1).materials.find((m) => m.itemId === 'mhw-item-iron-ore'))
      .toMatchObject({ collected: 3, remaining: 7, done: false });
  });

  it('clamps to 0..required and floors fractional input', () => {
    const p = progress({});
    expect(setCollected(p, 'mhw-item-iron-ore', -2, 10).collected['mhw-item-iron-ore']).toBe(0);
    expect(setCollected(p, 'mhw-item-iron-ore', 99, 10).collected['mhw-item-iron-ore']).toBe(10);
    expect(setCollected(p, 'mhw-item-iron-ore', 3.7, 10).collected['mhw-item-iron-ore']).toBe(3);
  });

  it('preserves other materials and crafted pieces', () => {
    const p0 = progress({ collected: { 'mhw-item-machalite-ore': 2 }, crafted: ['mhw-armor-10'] });
    const p1 = setCollected(p0, 'mhw-item-iron-ore', 5, 10);
    expect(p1.collected['mhw-item-machalite-ore']).toBe(2);
    expect(p1.crafted).toEqual(['mhw-armor-10']);
  });

  it('tolerates missing collected map', () => {
    const p1 = setCollected({ crafted: [] } as unknown as GoalProgress, 'mhw-item-iron-ore', 4, 10);
    expect(p1.collected['mhw-item-iron-ore']).toBe(4);
  });
});
