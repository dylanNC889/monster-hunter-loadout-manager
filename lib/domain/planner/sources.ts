import type { ItemSource, PlannerIndex } from './types';
import type { MaterialTotal } from './requirements';

/**
 * Resolve where each required material comes from (FR-007, FR-008). Sources are
 * pre-sorted most-accessible-first in the bundle (lowest rank, then highest
 * chance), so the first is the recommended one. A material with no source is
 * flagged, so the planner can surface the gap rather than imply it's uncraftable
 * (FR-015) — e.g. event tickets.
 *
 * Pure lookup over the prebuilt index.
 */

export interface MaterialWithSources {
  itemId: string;
  name: string;
  rarity?: number;
  qty: number;
  /** Ordered most-accessible-first. */
  sources: ItemSource[];
  /** The most accessible source, or null when none is known. */
  recommended: ItemSource | null;
  hasSource: boolean;
}

export function resolveSources(materials: MaterialTotal[], idx: PlannerIndex): MaterialWithSources[] {
  return materials.map((m) => {
    const sources = idx.sourcesByItem.get(m.itemId) ?? [];
    return {
      itemId: m.itemId,
      name: m.name,
      rarity: m.rarity,
      qty: m.qty,
      sources,
      recommended: sources[0] ?? null,
      hasSource: sources.length > 0,
    };
  });
}
