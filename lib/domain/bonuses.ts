import type { GameIndex, Selection, ActiveBonus, SkillGrant } from './types';
import { ARMOR_SLOTS } from './types';

/**
 * Determine active set/group bonuses from the equipped gear by counting
 * qualifying pieces and applying each bonus's met rank thresholds.
 *
 * Set bonuses are counted by `bonusId`, not by `setId`. One bonus spans several
 * sets -- Bazel Alpha and Bazel Beta both feed "Bazelgeuse Protection", and
 * mixing them activates it in game. Weapons can carry a `bonusId` too: MH World's
 * Kjarr weapons count as one piece toward Kulve Taroth Essence.
 */
export function evaluateBonuses(selection: Selection, idx: GameIndex): ActiveBonus[] {
  const setCounts = new Map<string, number>();
  const groupCounts = new Map<string, number>();
  const bump = (counts: Map<string, number>, key: string) =>
    counts.set(key, (counts.get(key) ?? 0) + 1);

  for (const slot of ARMOR_SLOTS) {
    const sel = selection.armor[slot];
    if (!sel) continue;
    const piece = idx.armor.get(sel.id);
    if (!piece) continue;
    if (piece.bonusId) bump(setCounts, piece.bonusId);
    if (piece.groupId) bump(groupCounts, piece.groupId);
  }

  if (selection.weapon) {
    const weapon = idx.weapon.get(selection.weapon.id);
    if (weapon?.bonusId) bump(setCounts, weapon.bonusId);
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
