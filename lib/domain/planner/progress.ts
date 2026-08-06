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
  collected: number;
  remaining: number;
  done: boolean;
}

export interface PieceProgress {
  gearId: string;
  crafted: boolean;
  /** All of this piece's materials are collected. */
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

/**
 * Fold a piece's own materials into `collected` when it is crafted (and back out when it
 * isn't): crafting a piece means you've gathered its materials, so ticking a piece ticks
 * off that many of each material. Additive/symmetric and clamped to 0..required, so a
 * material shared by two pieces fills as each is crafted. Pure — returns a new GoalProgress.
 */
export function applyCraftedMaterials(
  progress: GoalProgress,
  pieceMaterials: { itemId: string; qty: number }[],
  crafted: boolean,
  requiredByItem: Record<string, number>,
): GoalProgress {
  const collected = { ...(progress.collected ?? {}) };
  for (const m of pieceMaterials) {
    const required = requiredByItem[m.itemId] ?? Infinity;
    const next = (collected[m.itemId] ?? 0) + (crafted ? m.qty : -m.qty);
    collected[m.itemId] = Math.max(0, Math.min(required, next));
  }
  return { ...progress, collected };
}

export function computeProgress(req: Requirements, progress: GoalProgress): ProgressSummary {
  const collected = progress.collected ?? {};
  const crafted = progress.crafted ?? [];

  const materials: MaterialProgress[] = req.totals.map((t) => {
    const have = collected[t.itemId] ?? 0;
    const remaining = Math.max(0, t.qty - have);
    return { itemId: t.itemId, name: t.name, required: t.qty, collected: have, remaining, done: remaining === 0 };
  });

  const pieces: PieceProgress[] = req.pieces.map((p) => ({
    gearId: p.gearId,
    crafted: crafted.includes(p.gearId),
    ready: p.craftable && p.materials.length > 0 && p.materials.every((m) => (collected[m.itemId] ?? 0) >= m.qty),
  }));

  const totalRequired = req.totals.reduce((sum, t) => sum + t.qty, 0);
  const totalCollected = req.totals.reduce((sum, t) => sum + Math.min(t.qty, collected[t.itemId] ?? 0), 0);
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
