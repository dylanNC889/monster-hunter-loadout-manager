import { ARMOR_SLOTS, type Selection } from '../types';
import type { MaterialRequirement, PlannerIndex } from './types';

/**
 * Compute what a goal's target build takes to make (FR-004, FR-005, FR-006).
 *
 * Per equipped piece: the materials summed across its craft chain (armor/charm one
 * step; a weapon the whole Create+Upgrade tree). Plus a deduplicated grand total
 * across every piece and step. Non-craftable pieces are shown by acquisition; gear
 * with no recipe data at all is flagged as a gap, not silently empty (FR-015).
 *
 * Pure input→output, like lib/domain/build.ts — safe to recompute on every edit.
 */

export interface MaterialTotal {
  itemId: string;
  name: string;
  rarity?: number;
  qty: number;
}

export interface StepRequirement {
  label?: string;
  rank?: string;
  materials: MaterialTotal[];
}

export interface PieceRequirement {
  gearId: string;
  craftable: boolean;
  /** For non-craftable pieces (FR-006). */
  acquisition?: string;
  /** True when the piece has no recipe data at all (FR-015). */
  dataGap?: boolean;
  /** Craft steps (an upgrade tree for weapons); empty for non-craftable. */
  steps: StepRequirement[];
  /** This piece's total materials, summed across its steps. */
  materials: MaterialTotal[];
}

export interface Requirements {
  pieces: PieceRequirement[];
  /** Deduplicated total across the whole goal (FR-005). */
  totals: MaterialTotal[];
  /** Gear ids with no recipe data (FR-015). */
  missing: string[];
}

function equippedGearIds(selection: Selection): string[] {
  const ids: string[] = [];
  if (selection.weapon) ids.push(selection.weapon.id);
  for (const slot of ARMOR_SLOTS) {
    const sel = selection.armor[slot];
    if (sel) ids.push(sel.id);
  }
  if (selection.charm) ids.push(selection.charm.id);
  return ids;
}

/** Sum (itemId, qty) pairs, resolve display names, sort by quantity then name. */
function sumMaterials(pairs: MaterialRequirement[], idx: PlannerIndex): MaterialTotal[] {
  const totals = new Map<string, number>();
  for (const { itemId, qty } of pairs) totals.set(itemId, (totals.get(itemId) ?? 0) + qty);
  return [...totals.entries()]
    .map(([itemId, qty]) => {
      const item = idx.item.get(itemId);
      return { itemId, name: item?.name ?? itemId, rarity: item?.rarity, qty };
    })
    .sort((a, b) => b.qty - a.qty || a.name.localeCompare(b.name));
}

export function computeRequirements(selection: Selection, idx: PlannerIndex): Requirements {
  const pieces: PieceRequirement[] = [];
  const missing: string[] = [];
  const grand: MaterialRequirement[] = [];

  for (const gearId of equippedGearIds(selection)) {
    const recipe = idx.recipe.get(gearId);

    if (!recipe) {
      pieces.push({ gearId, craftable: false, dataGap: true, steps: [], materials: [] });
      missing.push(gearId);
      continue;
    }
    if (!recipe.craftable) {
      pieces.push({ gearId, craftable: false, acquisition: recipe.acquisition, steps: [], materials: [] });
      continue;
    }

    const steps: StepRequirement[] = recipe.steps.map((s) => ({
      label: s.label,
      rank: s.rank,
      materials: sumMaterials(s.materials, idx),
    }));
    const flat = recipe.steps.flatMap((s) => s.materials);
    pieces.push({ gearId, craftable: true, steps, materials: sumMaterials(flat, idx) });
    grand.push(...flat);
  }

  return { pieces, totals: sumMaterials(grand, idx), missing };
}
