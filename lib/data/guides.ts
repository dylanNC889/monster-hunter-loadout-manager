import type { GuidesBundle } from '../domain/guides/types';
import { mhWorldGuides } from '../../data/mh-world/guides-current';

/**
 * Read-only Build Progression Guides data, per title. This module statically imports
 * the (large) guides bundle, so it must be imported ONLY from the `/guides` route —
 * Next then code-splits it into the guides chunk and the loadout manager / planner
 * never pay for it (FR-017, SC-006). A title with no guides returns null.
 */
const GUIDES: Record<string, GuidesBundle> = {
  [mhWorldGuides.title.id]: mhWorldGuides,
};

export function hasGuides(titleId: string): boolean {
  return titleId in GUIDES;
}

export function getGuides(titleId: string): GuidesBundle | null {
  return GUIDES[titleId] ?? null;
}
