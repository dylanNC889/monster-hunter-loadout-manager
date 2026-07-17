import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildPlannerBundle,
  validatePlanner,
  checkPlannerIntegrity,
  type GearInput,
  type RawPlannerSource,
} from '../../scripts/import-data/planner';
import { PLANNER_DATA_VERSION, mhWorldPlanner } from '../../data/mh-world/planner-current';
import type { PlannerData } from '../../lib/domain/planner/types';

// T003 (write-first) / FR-014, FR-015, Principle III: the planner import output must
// be schema-valid AND referentially coherent (every recipe material, source item,
// quest, and monster ref resolves), with weapon upgrade trees aggregated and
// non-craftable gear represented by acquisition.
//
// Fixture mirrors the upstream shapes: recipes join by English name; a weapon's
// materials are split across a Create row (root) + Upgrade rows (each rung of the
// `previous_en` chain); ranks are LR/HR/MR; sources come from monsters, gathering,
// and quest rewards.
const GEAR: GearInput = {
  weapons: [
    { id: 'mhw-weapon-1', name: 'Iron Katana I', rank: 'low' },
    { id: 'mhw-weapon-2', name: 'Iron Katana II', rank: 'high' },
    { id: 'mhw-weapon-9', name: 'Kjárr Katana "Decay"', rank: 'master' }, // non-craftable
  ],
  armor: [{ id: 'mhw-armor-10', name: 'Bazel Helm α', rank: 'high' }],
  charms: [{ id: 'mhw-charm-30', name: 'Attack Charm III' }],
};

const RAW: RawPlannerSource = {
  weaponBase: [
    { name_en: 'Iron Katana I', previous_en: '', rarity: '1' },
    { name_en: 'Iron Katana II', previous_en: 'Iron Katana I', rarity: '2' },
    { name_en: 'Kjárr Katana "Decay"', previous_en: '', rarity: '12' },
  ],
  weaponCraft: [
    { base_name_en: 'Iron Katana I', weapon_type: 'long-sword', type: 'Create', item1_name: 'Iron Ore', item1_qty: '3', item2_name: '', item2_qty: '', item3_name: '', item3_qty: '', item4_name: '', item4_qty: '' },
    { base_name_en: 'Iron Katana II', weapon_type: 'long-sword', type: 'Upgrade', item1_name: 'Iron Ore', item1_qty: '5', item2_name: 'Machalite Ore', item2_qty: '2', item3_name: '', item3_qty: '', item4_name: '', item4_qty: '' },
    // Kjárr Katana has NO craft row → non-craftable.
  ],
  armorCraft: [
    { base_name_en: 'Bazel Helm α', item1_name: 'Bazelgeuse Carapace', item1_qty: '5', item2_name: 'Iron Ore', item2_qty: '2', item3_name: '', item3_qty: '', item4_name: '', item4_qty: '' },
  ],
  charmCraft: [
    { base_name_en: 'Attack Charm III', type: 'Create', item1_name: 'Bazelgeuse Carapace', item1_qty: '1', item2_name: '', item2_qty: '', item3_name: '', item3_qty: '', item4_name: '', item4_qty: '' },
  ],
  items: [
    { id: '1', name_en: 'Iron Ore', rarity: '1' },
    { id: '2', name_en: 'Machalite Ore', rarity: '3' },
    { id: '3', name_en: 'Bazelgeuse Carapace', rarity: '6' },
  ],
  monsterBase: [{ id: '42', name_en: 'Bazelgeuse' }],
  monsterRewards: [
    { base_name_en: 'Bazelgeuse', rank: 'HR', condition_en: 'Carve / Capture', item_en: 'Bazelgeuse Carapace', stack: '1', percentage: '24' },
    { base_name_en: 'Bazelgeuse', rank: 'HR', condition_en: 'Wound Back', item_en: 'Bazelgeuse Carapace', stack: '1', percentage: '69' },
  ],
  locationItems: [
    { base_name_en: 'Ancient Forest', area: '1', rank: 'LR', item: 'Iron Ore', stack: '1', percentage: '70', nodes: '2' },
  ],
  questBase: [
    { id: '100', name_en: 'No Tomorrow for Usurpers', category: 'assignment', rank: 'HR', stars: '6', quest_type: 'hunt' },
  ],
  questRewards: [
    { base_id: '100', group: 'A', item_en: 'Bazelgeuse Carapace', stack: '2', percentage: '20' },
  ],
  questMonsters: [{ base_id: '100', monster_en: 'Bazelgeuse', quantity: '1', is_objective: '1' }],
};

describe('planner import pipeline', () => {
  const bundle = buildPlannerBundle(RAW, GEAR, '2026-01-01T00:00:00.000Z');

  it('produces schema-valid planner data', () => {
    const { valid, errors } = validatePlanner(bundle);
    expect(errors).toEqual([]);
    expect(valid).toBe(true);
  });

  it('produces referentially coherent data', () => {
    expect(checkPlannerIntegrity(bundle)).toEqual([]);
  });

  it('records title and provenance (FR-014)', () => {
    expect(bundle.title.id).toBe('mh-world');
    expect(bundle.provenance.source).toContain('MHWorldData');
    expect(bundle.provenance.importedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('aggregates a weapon upgrade tree into ordered steps (FR-004)', () => {
    const recipe = bundle.recipes.find((r) => r.gearId === 'mhw-weapon-2');
    expect(recipe?.craftable).toBe(true);
    // Root Create step, then the Upgrade step, in chain order.
    expect(recipe?.steps.map((s) => s.label)).toEqual(['Iron Katana I', 'Iron Katana II']);
    expect(recipe?.steps[0]?.materials).toEqual([{ itemId: 'mhw-item-iron-ore', qty: 3 }]);
    expect(recipe?.steps[1]?.materials).toEqual([
      { itemId: 'mhw-item-iron-ore', qty: 5 },
      { itemId: 'mhw-item-machalite-ore', qty: 2 },
    ]);
  });

  it('represents a non-craftable weapon by acquisition, not a recipe (FR-006)', () => {
    const recipe = bundle.recipes.find((r) => r.gearId === 'mhw-weapon-9');
    expect(recipe?.craftable).toBe(false);
    expect(recipe?.steps).toEqual([]);
    expect(recipe?.acquisition).toMatch(/Kulve Taroth/i);
  });

  it('resolves armor and charm recipes with the gear rank', () => {
    const armor = bundle.recipes.find((r) => r.gearId === 'mhw-armor-10');
    expect(armor?.steps[0]?.rank).toBe('high');
    expect(armor?.steps[0]?.materials).toContainEqual({ itemId: 'mhw-item-bazelgeuse-carapace', qty: 5 });
    const charm = bundle.recipes.find((r) => r.gearId === 'mhw-charm-30');
    expect(charm?.steps[0]?.materials).toEqual([{ itemId: 'mhw-item-bazelgeuse-carapace', qty: 1 }]);
  });

  it('resolves item sources across monster/gather/quest, most-accessible first (FR-007/008)', () => {
    const sources = bundle.sources.filter((s) => s.itemId === 'mhw-item-bazelgeuse-carapace');
    // HR monster (Wound Back 69% before Carve 24%) and an HR quest reward.
    expect(sources.map((s) => s.via)).toContain('monster');
    expect(sources.map((s) => s.via)).toContain('quest');
    const top = sources[0];
    expect(top?.rank).toBe('high');
    expect(top?.via).toBe('monster');
    expect(top?.chance).toBe(69); // highest-chance HR source first
  });

  it('scopes items to those referenced by recipes', () => {
    // Machalite Ore is referenced (Iron Katana II); include it. All three items used.
    expect(bundle.items.map((i) => i.id).sort()).toEqual([
      'mhw-item-bazelgeuse-carapace',
      'mhw-item-iron-ore',
      'mhw-item-machalite-ore',
    ]);
  });

  it('flags a dangling material the schema alone would accept', () => {
    const broken = {
      ...bundle,
      recipes: [
        { gearId: 'mhw-armor-99', craftable: true, steps: [{ rank: 'low', materials: [{ itemId: 'ghost', qty: 1 }] }] },
      ],
    };
    expect(validatePlanner(broken).valid).toBe(true);
    expect(checkPlannerIntegrity(broken).some((e) => /ghost/.test(e))).toBe(true);
  });
});

/** Guards the planner bundle actually committed and served (T005). Regenerate with
 *  `npm run import:mh-world`. */
describe('committed MH World planner bundle', () => {
  const committed = JSON.parse(
    readFileSync(join('data', 'mh-world', PLANNER_DATA_VERSION, 'planner.json'), 'utf8'),
  ) as PlannerData;

  it('is schema-valid', () => {
    const { valid, errors } = validatePlanner(committed);
    expect(errors).toEqual([]);
    expect(valid).toBe(true);
  });

  it('is referentially coherent', () => {
    expect(checkPlannerIntegrity(committed)).toEqual([]);
  });

  it('is the bundle the loader serves, at the pinned version', () => {
    expect(committed.title.dataVersion).toBe(PLANNER_DATA_VERSION);
    expect(mhWorldPlanner.title.id).toBe('mh-world');
  });

  it('carries real recipes, sources, and non-craftable acquisition', () => {
    expect(committed.recipes.length).toBeGreaterThan(4000);
    expect(committed.items.length).toBeGreaterThan(800);
    expect(committed.sources.length).toBeGreaterThan(5000);
    // Bazel Helm α crafts from Bazelgeuse Carapace ×5.
    const bazel = committed.recipes.find((r) => r.gearId === 'mhw-armor-522');
    expect(bazel?.steps[0]?.materials).toContainEqual({ itemId: 'mhw-item-bazelgeuse-carapace', qty: 5 });
    // Some weapons are non-craftable (Kjárr) with an acquisition string.
    expect(committed.recipes.some((r) => !r.craftable && /Kulve/i.test(r.acquisition ?? ''))).toBe(true);
  });
});
