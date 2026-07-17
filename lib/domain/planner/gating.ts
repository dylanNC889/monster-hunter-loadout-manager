import type { Requirements } from './requirements';

/**
 * Rank/quest gating for a goal (FR-009, FR-010, FR-015).
 *
 * A piece's required rank is the highest rank across its craft steps (the final
 * rung of an upgrade tree). Given the player's self-reported hunter rank, anything
 * above it is flagged locked. MHWorldData has no explicit "quest that unlocks the
 * forge" mapping (research D3), so `forgeUnlockKnown` is always false and the gap is
 * surfaced — the material-source quests (shown via the sources view) stand in for
 * "what stands between you and this."
 *
 * Pure input→output.
 */

const RANK_ORDER: Record<string, number> = { low: 0, high: 1, master: 2 };

/** True when `rank` is strictly above the player's `hunterRank`. Unknown player rank locks nothing. */
export function isRankLocked(rank: string | undefined, hunterRank: string | undefined): boolean {
  if (!rank || !hunterRank) return false;
  const r = RANK_ORDER[rank];
  const h = RANK_ORDER[hunterRank];
  if (r === undefined || h === undefined) return false;
  return r > h;
}

function maxRank(ranks: string[]): string | undefined {
  let best: string | undefined;
  for (const r of ranks) {
    if (RANK_ORDER[r] === undefined) continue;
    if (best === undefined || (RANK_ORDER[r] ?? 0) > (RANK_ORDER[best] ?? 0)) best = r;
  }
  return best;
}

export interface PieceGating {
  gearId: string;
  /** Highest craft-step rank; undefined for non-craftable / rank-less pieces. */
  requiredRank?: string;
  locked: boolean;
  /** Always false: MHWorldData has no forge-unlock quest (FR-015, research D3). */
  forgeUnlockKnown: boolean;
}

export interface GoalGating {
  hunterRank?: string;
  pieces: PieceGating[];
  /** The rank needed to make the whole build (highest across pieces). */
  maxRank?: string;
  anyLocked: boolean;
}

export function computeGating(req: Requirements, hunterRank: string | undefined): GoalGating {
  const pieces: PieceGating[] = req.pieces.map((p) => {
    const requiredRank = maxRank(p.steps.map((s) => s.rank).filter((r): r is string => Boolean(r)));
    return {
      gearId: p.gearId,
      requiredRank,
      locked: isRankLocked(requiredRank, hunterRank),
      forgeUnlockKnown: false,
    };
  });
  return {
    hunterRank,
    pieces,
    maxRank: maxRank(pieces.map((p) => p.requiredRank).filter((r): r is string => Boolean(r))),
    anyLocked: pieces.some((p) => p.locked),
  };
}
