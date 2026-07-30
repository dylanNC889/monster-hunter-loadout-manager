import { indexPlannerData, type PlannerData, type PlannerIndex } from '../domain/planner/types';
import { mhWorldPlanner } from '../../data/mh-world/planner-current';

/**
 * Read-only planner reference data, per title. This module statically imports the
 * (large) planner bundle, so it must be imported ONLY from the `/plan` route — Next
 * then code-splits the bundle into the planner chunk and the loadout manager never
 * pays for it (FR-016, SC-007). A title with no planner data returns null (FR-015).
 */
const PLANNERS: Record<string, PlannerData> = {
  [mhWorldPlanner.title.id]: mhWorldPlanner,
};

export function hasPlanner(titleId: string): boolean {
  return titleId in PLANNERS;
}

export function getPlannerData(titleId: string): PlannerData | null {
  return PLANNERS[titleId] ?? null;
}

export function getPlannerIndex(titleId: string): PlannerIndex | null {
  const data = PLANNERS[titleId];
  return data ? indexPlannerData(data) : null;
}
