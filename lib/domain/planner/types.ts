// Types for the build-target planner (Feature 002). The read-only PlannerData
// mirrors the bundled `planner.json`; Goal/Progress are user-owned. Pure data —
// no framework or IO dependencies, like lib/domain/types.ts.

import type { Selection } from '../types';

/** A craftable input material. */
export interface Item {
  id: string;
  name: string;
  /** Presentation only. */
  rarity?: number;
}

/** One material requirement within a craft step. */
export interface MaterialRequirement {
  itemId: string;
  qty: number;
}

/**
 * One step toward a gear piece. Armor/charms have a single step; a weapon has the
 * ordered chain of Create + Upgrade steps from its `previous_en` lineage.
 */
export interface RecipeStep {
  /** Intermediate name (e.g. the weapon at this rung of an upgrade chain). */
  label?: string;
  /** Forge/upgrade zenny cost. */
  zenny?: number;
  /** Rank gating this step, e.g. 'low' | 'high' | 'master'. */
  rank?: string;
  materials: MaterialRequirement[];
}

/** How a gear piece is obtained — a recipe (steps) or, if not craftable, a method. */
export interface Recipe {
  /** FK to a gear id in gamedata.json (mhw-weapon-*, mhw-armor-*, mhw-charm-*). */
  gearId: string;
  craftable: boolean;
  /** Present when `craftable` is false: how the piece is acquired (FR-006), or a gap note (FR-015). */
  acquisition?: string;
  steps: RecipeStep[];
}

export type SourceVia = 'monster' | 'gather' | 'quest';

/** Where a material comes from. */
export interface ItemSource {
  itemId: string;
  via: SourceVia;
  /** monster id / location name / quest id. */
  ref: string;
  refName: string;
  /** Carve / capture / part-break / reward condition (monsters), gather node, etc. */
  method?: string;
  rank: string;
  /** Reward/gather percentage. */
  chance?: number;
}

export interface Quest {
  id: string;
  name: string;
  rank: string;
  /** Difficulty stars, for progression ordering (FR-011). */
  stars?: number;
  type?: string;
}

export interface Monster {
  id: string;
  name: string;
}

export interface PlannerTitle {
  id: string;
  name: string;
  dataVersion: string;
}

export interface PlannerProvenance {
  source: string;
  sourceVersion?: string;
  importedAt: string;
  license?: string;
}

/** The read-only bundled planner data for one title (mirrors planner.json). */
export interface PlannerData {
  title: PlannerTitle;
  provenance: PlannerProvenance;
  items: Item[];
  recipes: Recipe[];
  sources: ItemSource[];
  quests: Quest[];
  monsters: Monster[];
}

/** O(1)-lookup view of PlannerData, built once and reused for recomputes. */
export interface PlannerIndex {
  data: PlannerData;
  item: Map<string, Item>;
  recipe: Map<string, Recipe>;
  /** itemId → its sources (ordered most-accessible-first). */
  sourcesByItem: Map<string, ItemSource[]>;
  quest: Map<string, Quest>;
  monster: Map<string, Monster>;
}

export function indexPlannerData(data: PlannerData): PlannerIndex {
  const byId = <T extends { id: string }>(xs: T[]): Map<string, T> =>
    new Map(xs.map((x) => [x.id, x]));
  const sourcesByItem = new Map<string, ItemSource[]>();
  for (const s of data.sources) {
    const list = sourcesByItem.get(s.itemId);
    if (list) list.push(s);
    else sourcesByItem.set(s.itemId, [s]);
  }
  return {
    data,
    item: byId(data.items),
    recipe: new Map(data.recipes.map((r) => [r.gearId, r])),
    sourcesByItem,
    quest: byId(data.quests),
    monster: byId(data.monsters),
  };
}

// --- User-owned goal + progress (persisted; snapshot semantics, FR-002) --------

export interface GoalProgress {
  /** itemId → quantity collected. */
  collected: Record<string, number>;
  /** Crafted piece keys (gear ids). */
  crafted: string[];
  /** Self-reported hunter rank, e.g. 'low' | 'high' | 'master'. */
  hunterRank?: string;
}

export interface Goal {
  id: string;
  titleId: string;
  /** Bundle version the snapshot was captured against (stale handling). */
  dataVersion: string | null;
  name: string;
  /** Snapshot of the target build (same shape as a loadout). Independent of edits (FR-002). */
  selection: Selection;
  progress: GoalProgress;
  createdAt: string;
  updatedAt: string;
}

/** The fields needed to create/update a goal (no server-managed timestamps/id). */
export interface GoalDraft {
  name: string;
  titleId: string;
  dataVersion: string | null;
  selection: Selection;
}
