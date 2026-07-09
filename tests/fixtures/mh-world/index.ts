import type { GameData, Selection } from '../../../lib/domain/types';

/**
 * Small hand-authored, schema-shaped MH World-style fixture. Values are chosen so
 * expected skill totals and set bonuses are easy to verify by hand (see unit tests).
 * Replaced at runtime by the imported bundled dataset; used only for tests.
 */
export const fixtureGameData: GameData = {
  title: { id: 'mh-world', name: 'Monster Hunter World', dataVersion: 'fixture-1' },
  skills: [
    { id: 'atk', name: 'Attack Boost', maxLevel: 7 },
    { id: 'we', name: 'Weakness Exploit', maxLevel: 3 },
    { id: 'ce', name: 'Critical Eye', maxLevel: 7 },
    { id: 'hb', name: 'Health Boost', maxLevel: 3 },
    { id: 'bonusA', name: 'Alpha Mastery', maxLevel: 1 },
  ],
  weapons: [
    { id: 'w1', name: 'Test Blade', type: 'great-sword', slots: [2, 1], skills: [] },
    // Carries the set bonus itself, like MH World's Kjarr weapons.
    { id: 'w-kjarr', name: 'Kjarr Test Blade', type: 'great-sword', slots: [], skills: [], bonusId: 'alpha-bonus' },
  ],
  // `alpha` and `beta` are distinct SETS sharing one BONUS, so mixing them must
  // still activate it -- exactly the Bazel Alpha / Bazel Beta case.
  armor: [
    { id: 'head-alpha', name: 'Alpha Helm', slot: 'head', decorationSlots: [1], skills: [{ skillId: 'atk', level: 1 }], setId: 'alpha', bonusId: 'alpha-bonus' },
    { id: 'chest-alpha', name: 'Alpha Mail', slot: 'chest', decorationSlots: [2], skills: [{ skillId: 'we', level: 1 }], setId: 'alpha', bonusId: 'alpha-bonus' },
    { id: 'arms-alpha', name: 'Alpha Vambraces', slot: 'arms', decorationSlots: [1], skills: [{ skillId: 'atk', level: 1 }], setId: 'alpha', bonusId: 'alpha-bonus' },
    { id: 'waist-alpha', name: 'Alpha Coil', slot: 'waist', decorationSlots: [], skills: [{ skillId: 'ce', level: 2 }], setId: 'alpha', bonusId: 'alpha-bonus' },
    { id: 'legs-alpha', name: 'Alpha Greaves', slot: 'legs', decorationSlots: [1], skills: [{ skillId: 'hb', level: 1 }], setId: 'alpha', bonusId: 'alpha-bonus' },
    { id: 'head-beta', name: 'Beta Helm', slot: 'head', decorationSlots: [1], skills: [{ skillId: 'atk', level: 1 }], setId: 'beta', bonusId: 'alpha-bonus' },
    { id: 'chest-beta', name: 'Beta Mail', slot: 'chest', decorationSlots: [2], skills: [{ skillId: 'we', level: 1 }], setId: 'beta', bonusId: 'alpha-bonus' },
  ],
  decorations: [
    { id: 'atk-deco', name: 'Attack Jewel', size: 1, skills: [{ skillId: 'atk', level: 1 }] },
    { id: 'we-deco', name: 'Weakness Jewel', size: 2, skills: [{ skillId: 'we', level: 1 }] },
    { id: 'ce-deco', name: 'Expert Jewel', size: 1, skills: [{ skillId: 'ce', level: 1 }] },
    { id: 'big-deco', name: 'Big Jewel', size: 3, skills: [{ skillId: 'atk', level: 1 }] },
  ],
  charms: [{ id: 'charm-atk', name: 'Attack Charm', skills: [{ skillId: 'atk', level: 2 }] }],
  bonuses: [
    {
      id: 'alpha-set',
      name: 'Alpha Set Bonus',
      kind: 'set',
      memberId: 'alpha-bonus',
      ranks: [{ piecesRequired: 3, skill: { skillId: 'bonusA', level: 1 } }],
    },
  ],
};

/**
 * A fully specified, known-correct build. Expected outcomes (verified in tests):
 *   atk = 7 (capped 7), we = 3 (capped 3), ce = 3, hb = 1, bonusA = 1 (alpha set, 5 pieces).
 */
export const knownGoodSelection: Selection = {
  weapon: { id: 'w1', decorations: ['we-deco', 'atk-deco'] },
  armor: {
    head: { id: 'head-alpha', decorations: ['atk-deco'] },
    chest: { id: 'chest-alpha', decorations: ['we-deco'] },
    arms: { id: 'arms-alpha', decorations: ['atk-deco'] },
    waist: { id: 'waist-alpha', decorations: [] },
    legs: { id: 'legs-alpha', decorations: ['ce-deco'] },
  },
  charm: { id: 'charm-atk' },
};
