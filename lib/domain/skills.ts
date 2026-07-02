import type { GameIndex, Selection, SkillGrant, ComputedSkill } from './types';
import { ARMOR_SLOTS } from './types';

/**
 * Sum raw skill points contributed by equipped gear, decorations, and charm.
 * Does NOT include set/group bonuses (see bonuses.ts). Unknown ids are skipped
 * so partial or stale selections never throw.
 */
export function aggregateBaseSkills(selection: Selection, idx: GameIndex): Map<string, number> {
  const totals = new Map<string, number>();
  const add = (grants: SkillGrant[] | undefined): void => {
    for (const g of grants ?? []) {
      totals.set(g.skillId, (totals.get(g.skillId) ?? 0) + g.level);
    }
  };

  // Weapon innate skills + weapon decorations.
  if (selection.weapon) {
    add(idx.weapon.get(selection.weapon.id)?.skills);
    add(decorationGrants(selection.weapon.decorations, idx));
  }

  // Armor innate skills + armor decorations.
  for (const slot of ARMOR_SLOTS) {
    const sel = selection.armor[slot];
    if (!sel) continue;
    add(idx.armor.get(sel.id)?.skills);
    add(decorationGrants(sel.decorations, idx));
  }

  // Charm skills.
  if (selection.charm) {
    add(idx.charm.get(selection.charm.id)?.skills);
  }

  return totals;
}

function decorationGrants(decoIds: (string | null)[], idx: GameIndex): SkillGrant[] {
  const grants: SkillGrant[] = [];
  for (const id of decoIds) {
    if (!id) continue;
    const deco = idx.decoration.get(id);
    if (deco) grants.push(...deco.skills);
  }
  return grants;
}

/**
 * Cap raw totals at each skill's max level, recording wasted (over-cap) points.
 * Sorted highest-level first, then by name, for stable display.
 */
export function capSkills(raw: Map<string, number>, idx: GameIndex): ComputedSkill[] {
  const out: ComputedSkill[] = [];
  for (const [skillId, rawLevel] of raw) {
    const skill = idx.skill.get(skillId);
    const maxLevel = skill?.maxLevel ?? rawLevel;
    const level = Math.min(rawLevel, maxLevel);
    out.push({
      skillId,
      name: skill?.name ?? skillId,
      level,
      rawLevel,
      maxLevel,
      wasted: Math.max(0, rawLevel - maxLevel),
    });
  }
  out.sort((a, b) => b.level - a.level || a.name.localeCompare(b.name));
  return out;
}
