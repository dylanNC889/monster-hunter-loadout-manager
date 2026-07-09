import type { GameData } from '../domain/types';

/**
 * A second SAMPLE title (Monster Hunter Rise-flavored) so title switching is
 * demonstrable. Fully self-contained with its own ids — isolated from MH World
 * (constitution Principle V / FR-009). Not canonical data.
 */
export const sampleMHRise: GameData = {
  title: { id: 'mh-rise', name: 'Monster Hunter Rise (sample data)', dataVersion: 'sample-0.1' },

  skills: [
    { id: 'r-atk', name: 'Attack Boost', maxLevel: 7 },
    { id: 'r-we', name: 'Weakness Exploit', maxLevel: 5 },
    { id: 'r-ce', name: 'Critical Eye', maxLevel: 7 },
    { id: 'r-cb', name: 'Critical Boost', maxLevel: 3 },
    { id: 'r-spirit', name: "Spiribird's Call", maxLevel: 1 },
    { id: 'r-bonus', name: 'Rakna Set: Element Boost', maxLevel: 1 },
  ],

  weapons: [
    { id: 'r-w-gs', name: 'Kamura Cleaver', type: 'Great Sword', slots: [1], skills: [] },
    { id: 'r-w-ls', name: 'Kamura Blade', type: 'Long Sword', slots: [2, 1], skills: [{ skillId: 'r-we', level: 1 }] },
    { id: 'r-w-bow', name: 'Kamura Bow', type: 'Bow', slots: [1], skills: [{ skillId: 'r-ce', level: 1 }] },
    { id: 'r-w-gl', name: 'Kamura Glaive', type: 'Insect Glaive', slots: [2], skills: [] },
  ],

  armor: [
    { id: 'r-a-head', name: 'Rakna Helm', slot: 'head', decorationSlots: [1], skills: [{ skillId: 'r-we', level: 1 }], setId: 'rakna', bonusId: 'rakna-bonus' },
    { id: 'r-a-chest', name: 'Rakna Mail', slot: 'chest', decorationSlots: [2], skills: [{ skillId: 'r-atk', level: 1 }], setId: 'rakna', bonusId: 'rakna-bonus' },
    { id: 'r-a-arms', name: 'Rakna Braces', slot: 'arms', decorationSlots: [1], skills: [{ skillId: 'r-ce', level: 1 }], setId: 'rakna', bonusId: 'rakna-bonus' },
    { id: 'r-a-waist', name: 'Rakna Coil', slot: 'waist', decorationSlots: [1], skills: [{ skillId: 'r-atk', level: 1 }], setId: 'rakna', bonusId: 'rakna-bonus' },
    { id: 'r-a-legs', name: 'Rakna Greaves', slot: 'legs', decorationSlots: [], skills: [{ skillId: 'r-cb', level: 1 }], setId: 'rakna', bonusId: 'rakna-bonus' },
    { id: 'r-a-head-spirit', name: 'Kamura Helm', slot: 'head', decorationSlots: [1], skills: [{ skillId: 'r-spirit', level: 1 }] },
  ],

  decorations: [
    { id: 'r-d-attack', name: 'Attack Jewel', size: 1, skills: [{ skillId: 'r-atk', level: 1 }] },
    { id: 'r-d-expert', name: 'Expert Jewel', size: 1, skills: [{ skillId: 'r-ce', level: 1 }] },
    { id: 'r-d-tender', name: 'Tenderizer Jewel', size: 2, skills: [{ skillId: 'r-we', level: 1 }] },
    { id: 'r-d-critical', name: 'Critical Jewel', size: 2, skills: [{ skillId: 'r-cb', level: 1 }] },
  ],

  charms: [
    { id: 'r-c-attack', name: 'Attack Charm II', skills: [{ skillId: 'r-atk', level: 2 }] },
    { id: 'r-c-wex', name: 'Weakness Charm II', skills: [{ skillId: 'r-we', level: 2 }] },
  ],

  bonuses: [
    { id: 'r-rakna-set', name: 'Rakna-Kadaki Ambition', kind: 'set', memberId: 'rakna-bonus', ranks: [{ piecesRequired: 3, skill: { skillId: 'r-bonus', level: 1 } }] },
  ],
};
