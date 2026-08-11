import type { GoalProgress } from './types';
import type { Requirements } from './requirements';

/**
 * Acquisition progress for a goal (FR-012): remaining per material, overall
 * completion, and which pieces are ready to craft (all their materials collected).
 * Pure input→output over the computed requirements + the stored progress.
 */

export interface MaterialProgress {
  itemId: string;
  name: string;
  required: number;
  /** How many the hunter has gathered by hand (the slider value). */
  collected: number;
  /** Accounted for = the greater of what's gathered by hand and what crafted pieces
   *  consume, capped at required. Drives "still needed" and the meter. */
  obtained: number;
  remaining: number;
  done: boolean;
}

export interface PieceProgress {
  gearId: string;
  crafted: boolean;
  /** Enough of this piece's materials remain — after already-crafted pieces take theirs —
   *  to craft it now. */
  ready: boolean;
}

export interface ProgressSummary {
  materials: MaterialProgress[];
  pieces: PieceProgress[];
  totalRequired: number;
  totalCollected: number;
  /** 0–100. */
  percent: number;
  craftedCount: number;
  complete: boolean;
}

/**
 * Record how many of `itemId` the hunter has, clamped to 0..required and floored
 * (whole items). Pure: returns a new GoalProgress, leaving the input untouched —
 * this backs the checklist's partial-quantity slider ("3 of 5").
 */
export function setCollected(
  progress: GoalProgress,
  itemId: string,
  qty: number,
  required: number,
): GoalProgress {
  const clamped = Math.max(0, Math.min(required, Math.floor(qty)));
  return { ...progress, collected: { ...(progress.collected ?? {}), [itemId]: clamped } };
}

export function computeProgress(req: Requirements, progress: GoalProgress): ProgressSummary {
  const collected = progress.collected ?? {};
  const crafted = progress.crafted ?? [];

  // What crafted pieces account for, per material — WITHOUT touching the sliders. A crafted
  // piece only credits the materials it actually uses; a material shared by several pieces
  // sums across the crafted ones (capped at required below).
  const craftedContribution: Record<string, number> = {};
  for (const piece of req.pieces) {
    if (!crafted.includes(piece.gearId)) continue;
    for (const m of piece.materials) {
      craftedContribution[m.itemId] = (craftedContribution[m.itemId] ?? 0) + m.qty;
    }
  }

  const materials: MaterialProgress[] = req.totals.map((t) => {
    const gathered = collected[t.itemId] ?? 0;
    // Combine hand-gathering with crafted pieces by taking whichever accounts for more,
    // capped at the requirement — never their sum. So crafting a piece you'd already
    // gathered the materials for changes nothing (no slider jump, no meter jump), and
    // gathering by hand plus crafting doesn't double-count the same items.
    const obtained = Math.min(t.qty, Math.max(gathered, craftedContribution[t.itemId] ?? 0));
    const remaining = Math.max(0, t.qty - obtained);
    return { itemId: t.itemId, name: t.name, required: t.qty, collected: gathered, obtained, remaining, done: remaining === 0 };
  });

  const pieces: PieceProgress[] = req.pieces.map((p) => ({
    gearId: p.gearId,
    crafted: crafted.includes(p.gearId),
    // Ready = enough of every material LEFT after already-crafted pieces consumed theirs
    // (craftedContribution). So crafting one piece can drop a sibling out of "ready to craft"
    // when they share a material and there isn't enough gathered for both.
    ready:
      p.craftable &&
      p.materials.length > 0 &&
      p.materials.every((m) => (collected[m.itemId] ?? 0) - (craftedContribution[m.itemId] ?? 0) >= m.qty),
  }));

  const totalRequired = req.totals.reduce((sum, t) => sum + t.qty, 0);
  const totalCollected = materials.reduce((sum, m) => sum + m.obtained, 0);
  const percent = totalRequired === 0 ? 100 : Math.round((totalCollected / totalRequired) * 100);

  return {
    materials,
    pieces,
    totalRequired,
    totalCollected,
    percent,
    craftedCount: pieces.filter((p) => p.crafted).length,
    complete: totalRequired > 0 && totalCollected >= totalRequired,
  };
}
