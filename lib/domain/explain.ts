import type { GameIndex, Selection, SkillGrant, ArmorSlot } from './types';
import { ARMOR_SLOTS } from './types';
import { evaluateBonuses } from './bonuses';

export interface SkillSource {
  source: string;
  level: number;
}

const SLOT_LABEL: Record<ArmorSlot, string> = {
  head: 'Head',
  chest: 'Chest',
  arms: 'Arms',
  waist: 'Waist',
  legs: 'Legs',
};

/**
 * Break down where each skill's points come from — gear, decorations, charm, and
 * set/group bonuses. Pure; keyed by skillId. Serializable (plain object) so it can
 * cross the server→client boundary for the shared-build view.
 */
export function explainSkills(selection: Selection, idx: GameIndex): Record<string, SkillSource[]> {
  const out: Record<string, SkillSource[]> = {};
  const add = (skillId: string, source: string, level: number): void => {
    (out[skillId] ??= []).push({ source, level });
  };
  const addGrants = (grants: SkillGrant[] | undefined, source: string): void => {
    for (const g of grants ?? []) add(g.skillId, source, g.level);
  };
  const addDecos = (decoIds: (string | null)[], where: string): void => {
    for (const id of decoIds) {
      if (!id) continue;
      const d = idx.decoration.get(id);
      if (d) addGrants(d.skills, `${where} deco: ${d.name}`);
    }
  };

  if (selection.weapon) {
    const w = idx.weapon.get(selection.weapon.id);
    if (w) addGrants(w.skills, `Weapon: ${w.name}`);
    addDecos(selection.weapon.decorations, 'Weapon');
  }

  for (const slot of ARMOR_SLOTS) {
    const sel = selection.armor[slot];
    if (!sel) continue;
    const piece = idx.armor.get(sel.id);
    if (piece) addGrants(piece.skills, `${SLOT_LABEL[slot]}: ${piece.name}`);
    addDecos(sel.decorations, SLOT_LABEL[slot]);
  }

  if (selection.charm) {
    const c = idx.charm.get(selection.charm.id);
    if (c) addGrants(c.skills, `Charm: ${c.name}`);
  }

  for (const bonus of evaluateBonuses(selection, idx)) {
    const label = bonus.kind === 'set' ? 'Set bonus' : 'Group bonus';
    for (const g of bonus.grants) add(g.skillId, `${label}: ${bonus.name}`, g.level);
  }

  return out;
}
