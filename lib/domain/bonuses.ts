import type { GameIndex, Selection, ActiveBonus, SkillGrant } from './types';
import { ARMOR_SLOTS } from './types';

/**
 * Determine active set/group bonuses from the equipped armor by counting
 * qualifying pieces and applying each bonus's met rank thresholds.
 */
export function evaluateBonuses(selection: Selection, idx: GameIndex): ActiveBonus[] {
  const setCounts = new Map<string, number>();
  const groupCounts = new Map<string, number>();

  for (const slot of ARMOR_SLOTS) {
    const sel = selection.armor[slot];
    if (!sel) continue;
    const piece = idx.armor.get(sel.id);
    if (!piece) continue;
    if (piece.setId) setCounts.set(piece.setId, (setCounts.get(piece.setId) ?? 0) + 1);
    if (piece.groupId) groupCounts.set(piece.groupId, (groupCounts.get(piece.groupId) ?? 0) + 1);
  }

  const active: ActiveBonus[] = [];
  for (const bonus of idx.bonuses) {
    const count =
      bonus.kind === 'set'
        ? setCounts.get(bonus.memberId) ?? 0
        : groupCounts.get(bonus.memberId) ?? 0;
    const grants: SkillGrant[] = bonus.ranks
      .filter((r) => count >= r.piecesRequired)
      .map((r) => r.skill);
    if (grants.length > 0) {
      active.push({ bonusId: bonus.id, name: bonus.name, kind: bonus.kind, piecesEquipped: count, grants });
    }
  }
  return active;
}

/** Flatten active bonus grants into a list of skill points. */
export function bonusSkillGrants(active: ActiveBonus[]): SkillGrant[] {
  return active.flatMap((b) => b.grants);
}
