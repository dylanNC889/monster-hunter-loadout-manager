// Checkpoint ordering + grouping for the guides browse flow (FR-002/003/004).
// Pure, framework-free.

import type { GuidesBundle, GuideBuild, Checkpoint, CheckpointAxis } from './types';

/** Checkpoints on one axis, ordered earliest → endgame (rank/story) or by monster (counter). */
export function checkpointsForAxis(bundle: GuidesBundle, axis: CheckpointAxis): Checkpoint[] {
  const cps = bundle.checkpoints.filter((c) => c.axis === axis);
  if (axis === 'counter') {
    return cps.slice().sort((a, b) => a.label.localeCompare(b.label));
  }
  return cps.slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.label.localeCompare(b.label));
}

export interface CheckpointGroup {
  checkpoint: Checkpoint;
  builds: GuideBuild[];
}

/**
 * A weapon's builds grouped by checkpoint along an axis, in progression order, over
 * ALL axis checkpoints — a group with an empty `builds` array is a gap the UI must
 * render as "no curated build" (FR-004), never fabricated.
 */
export function weaponBuildsByCheckpoint(
  bundle: GuidesBundle,
  weaponId: string,
  axis: CheckpointAxis,
): CheckpointGroup[] {
  const axisCps = checkpointsForAxis(bundle, axis);
  const mine = bundle.builds.filter((b) => b.weaponId === weaponId);
  return axisCps
    .map((checkpoint) => ({
      checkpoint,
      builds: mine.filter((b) => b.checkpointIds.includes(checkpoint.id)),
    }))
    // Only surface checkpoints relevant to this weapon on this axis: those with a build,
    // OR (for rank/story) any checkpoint between the weapon's first and last build so the
    // progression reads as an unbroken path with visible interior gaps (FR-004/SC-005).
    .filter((g, i, all) => {
      if (axis === 'counter') return g.builds.length > 0;
      const withBuilds = all.map((x, idx) => (x.builds.length ? idx : -1)).filter((x) => x >= 0);
      if (withBuilds.length === 0) return false;
      return i >= withBuilds[0]! && i <= withBuilds[withBuilds.length - 1]!;
    });
}

/** Concrete counter builds for a monster (US5). */
export function buildsForMonster(bundle: GuidesBundle, targetMonster: string): GuideBuild[] {
  const cpIds = new Set(
    bundle.checkpoints
      .filter((c) => c.axis === 'counter' && c.targetMonster === targetMonster)
      .map((c) => c.id),
  );
  return bundle.builds.filter((b) => b.checkpointIds.some((id) => cpIds.has(id)));
}

/** The set of weapon ids that have at least one build (for the weapon picker). */
export function weaponsWithBuilds(bundle: GuidesBundle): Set<string> {
  return new Set(bundle.builds.map((b) => b.weaponId));
}
