import type { GameData } from '../domain/types';

/**
 * SAMPLE Monster Hunter World-style dataset for the local demo. Hand-authored and
 * intentionally simplified — NOT the real imported dataset. Values are plausible
 * but not canonical. Structured exactly like the real data so the UI + domain
 * logic are unaffected when the real dataset replaces it.
 */
export const sampleMHWorld: GameData = {
  title: { id: 'mh-world', name: 'Monster Hunter World (sample data)', dataVersion: 'sample-0.3' },

  skills: [
    { id: 'attack', name: 'Attack Boost', maxLevel: 7 },
    { id: 'we', name: 'Weakness Exploit', maxLevel: 3 },
    { id: 'ce', name: 'Critical Eye', maxLevel: 7 },
    { id: 'crit-boost', name: 'Critical Boost', maxLevel: 3 },
    { id: 'agitator', name: 'Agitator', maxLevel: 5 },
    { id: 'peak', name: 'Peak Performance', maxLevel: 3 },
    { id: 'hb', name: 'Health Boost', maxLevel: 3 },
    { id: 'divine', name: 'Divine Blessing', maxLevel: 3 },
    { id: 'constitution', name: 'Constitution', maxLevel: 5 },
    { id: 'evade', name: 'Evade Window', maxLevel: 5 },
    { id: 'handi', name: 'Handicraft', maxLevel: 5 },
    { id: 'guard', name: 'Guard', maxLevel: 5 },
    { id: 'earplug', name: 'Earplugs', maxLevel: 5 },
    { id: 'focus', name: 'Focus', maxLevel: 3 },
    { id: 'bonus-guts', name: 'Bazel Set: Guts', maxLevel: 1 },
    { id: 'bonus-elem', name: 'Kushala Set: True Element', maxLevel: 1 },
    { id: 'bonus-nerg', name: 'Nergigante Set: Hasten Recovery', maxLevel: 1 },
    { id: 'group-crit', name: 'Teostra Group: Master’s Touch', maxLevel: 1 },
  ],

  weapons: [
    { id: 'w-gs-1', name: 'Buster Sword I', type: 'Great Sword', slots: [1], skills: [] },
    { id: 'w-gs-2', name: 'Wyvern Ignition "Impact"', type: 'Great Sword', slots: [4, 2, 1], skills: [{ skillId: 'attack', level: 1 }] },
    { id: 'w-ls-1', name: 'Iai Blade I', type: 'Long Sword', slots: [2], skills: [{ skillId: 'we', level: 1 }] },
    { id: 'w-ls-2', name: 'Wyvern Blade "Luna"', type: 'Long Sword', slots: [4, 1], skills: [{ skillId: 'handi', level: 1 }] },
    { id: 'w-sns-1', name: 'Wide Blade I', type: 'Sword & Shield', slots: [1, 1], skills: [] },
    { id: 'w-db-1', name: 'Twin Nails', type: 'Dual Blades', slots: [2], skills: [{ skillId: 'ce', level: 1 }] },
    { id: 'w-hammer-1', name: 'Kaiser Devastator', type: 'Hammer', slots: [2, 1], skills: [{ skillId: 'agitator', level: 1 }] },
    { id: 'w-lance-1', name: 'Fortress Buster', type: 'Lance', slots: [1], skills: [{ skillId: 'guard', level: 1 }] },
    { id: 'w-cb-1', name: 'Empress Sword "Styx"', type: 'Charge Blade', slots: [2, 1], skills: [{ skillId: 'guard', level: 1 }] },
    { id: 'w-ig-1', name: 'Hidden Gouger', type: 'Insect Glaive', slots: [2], skills: [{ skillId: 'focus', level: 1 }] },
    { id: 'w-bow-1', name: 'Flying Kadachi Strikebow', type: 'Bow', slots: [1, 1], skills: [{ skillId: 'ce', level: 1 }] },
    { id: 'w-lbg-1', name: 'Karma', type: 'Light Bowgun', slots: [2, 1], skills: [] },
    { id: 'w-hbg-1', name: 'Zorah Magdaros HBG', type: 'Heavy Bowgun', slots: [3], skills: [] },
  ],

  armor: [
    // Bazel set — offensive, set bonus "Guts" at 3 pieces
    { id: 'a-head-bazel', name: 'Bazel Helm', slot: 'head', decorationSlots: [1], skills: [{ skillId: 'attack', level: 1 }], setId: 'bazel' },
    { id: 'a-chest-bazel', name: 'Bazel Mail', slot: 'chest', decorationSlots: [2], skills: [{ skillId: 'we', level: 1 }], setId: 'bazel' },
    { id: 'a-arms-bazel', name: 'Bazel Vambraces', slot: 'arms', decorationSlots: [1], skills: [{ skillId: 'attack', level: 1 }, { skillId: 'ce', level: 1 }], setId: 'bazel' },
    { id: 'a-waist-bazel', name: 'Bazel Coil', slot: 'waist', decorationSlots: [1], skills: [{ skillId: 'we', level: 1 }], setId: 'bazel' },
    { id: 'a-legs-bazel', name: 'Bazel Greaves', slot: 'legs', decorationSlots: [], skills: [{ skillId: 'agitator', level: 2 }], setId: 'bazel' },

    // Kushala set — crit/handicraft, set bonus "True Element" at 3 pieces
    { id: 'a-head-kushala', name: 'Kushala Cap', slot: 'head', decorationSlots: [2], skills: [{ skillId: 'ce', level: 2 }], setId: 'kushala' },
    { id: 'a-chest-kushala', name: 'Kushala Cista', slot: 'chest', decorationSlots: [1], skills: [{ skillId: 'handi', level: 1 }], setId: 'kushala' },
    { id: 'a-arms-kushala', name: 'Kushala Grip', slot: 'arms', decorationSlots: [1], skills: [{ skillId: 'ce', level: 1 }], setId: 'kushala' },
    { id: 'a-waist-kushala', name: 'Kushala Cocoon', slot: 'waist', decorationSlots: [2], skills: [{ skillId: 'handi', level: 1 }], setId: 'kushala' },
    { id: 'a-legs-kushala', name: 'Kushala Crus', slot: 'legs', decorationSlots: [1], skills: [{ skillId: 'crit-boost', level: 1 }], setId: 'kushala' },

    // Nergigante set — sustain, set bonus "Hasten Recovery" at 3 pieces
    { id: 'a-head-nerg', name: 'Nergigante Helm', slot: 'head', decorationSlots: [1], skills: [{ skillId: 'agitator', level: 1 }], setId: 'nergigante' },
    { id: 'a-chest-nerg', name: 'Nergigante Mail', slot: 'chest', decorationSlots: [1], skills: [{ skillId: 'peak', level: 1 }], setId: 'nergigante' },
    { id: 'a-arms-nerg', name: 'Nergigante Vambraces', slot: 'arms', decorationSlots: [2], skills: [{ skillId: 'agitator', level: 1 }], setId: 'nergigante' },
    { id: 'a-waist-nerg', name: 'Nergigante Coil', slot: 'waist', decorationSlots: [1], skills: [{ skillId: 'peak', level: 1 }], setId: 'nergigante' },
    { id: 'a-legs-nerg', name: 'Nergigante Greaves', slot: 'legs', decorationSlots: [2], skills: [{ skillId: 'agitator', level: 1 }], setId: 'nergigante' },

    // Teostra pieces — share a GROUP bonus ("Master’s Touch" at 2 pieces)
    { id: 'a-arms-teostra', name: 'Teostra Grip', slot: 'arms', decorationSlots: [1], skills: [{ skillId: 'ce', level: 1 }], groupId: 'teostra' },
    { id: 'a-waist-teostra', name: 'Teostra Coil', slot: 'waist', decorationSlots: [1], skills: [{ skillId: 'crit-boost', level: 1 }], groupId: 'teostra' },

    // Mix-in pieces (no set/group)
    { id: 'a-head-vitality', name: 'Kadachi Helm', slot: 'head', decorationSlots: [1], skills: [{ skillId: 'hb', level: 1 }] },
    { id: 'a-chest-divine', name: 'Vaal Hazak Mail', slot: 'chest', decorationSlots: [1], skills: [{ skillId: 'divine', level: 1 }] },
    { id: 'a-waist-const', name: 'Odogaron Coil', slot: 'waist', decorationSlots: [2], skills: [{ skillId: 'constitution', level: 1 }] },
    { id: 'a-legs-evade', name: 'Girros Greaves', slot: 'legs', decorationSlots: [1], skills: [{ skillId: 'evade', level: 1 }] },
    { id: 'a-legs-earplug', name: 'Baan Greaves', slot: 'legs', decorationSlots: [1], skills: [{ skillId: 'earplug', level: 1 }] },
  ],

  decorations: [
    { id: 'd-attack', name: 'Attack Jewel', size: 1, skills: [{ skillId: 'attack', level: 1 }] },
    { id: 'd-expert', name: 'Expert Jewel', size: 1, skills: [{ skillId: 'ce', level: 1 }] },
    { id: 'd-vitality', name: 'Vitality Jewel', size: 1, skills: [{ skillId: 'hb', level: 1 }] },
    { id: 'd-defense', name: 'Protection Jewel', size: 1, skills: [{ skillId: 'divine', level: 1 }] },
    { id: 'd-friendship', name: 'Fitness Jewel', size: 1, skills: [{ skillId: 'constitution', level: 1 }] },
    { id: 'd-jumping', name: 'Jumping Jewel', size: 2, skills: [{ skillId: 'evade', level: 1 }] },
    { id: 'd-tenderizer', name: 'Tenderizer Jewel', size: 2, skills: [{ skillId: 'we', level: 1 }] },
    { id: 'd-handi', name: 'Handicraft Jewel', size: 2, skills: [{ skillId: 'handi', level: 1 }] },
    { id: 'd-critical', name: 'Critical Jewel', size: 2, skills: [{ skillId: 'crit-boost', level: 1 }] },
    { id: 'd-guard', name: 'Guard Jewel', size: 2, skills: [{ skillId: 'guard', level: 1 }] },
    { id: 'd-focus', name: 'Focus Jewel', size: 2, skills: [{ skillId: 'focus', level: 1 }] },
    { id: 'd-agitator', name: 'Agitator Jewel', size: 2, skills: [{ skillId: 'agitator', level: 1 }] },
    { id: 'd-earplug', name: 'Earplug Jewel', size: 3, skills: [{ skillId: 'earplug', level: 2 }] },
    { id: 'd-hard-attack', name: 'Hard Attack Jewel', size: 4, skills: [{ skillId: 'attack', level: 2 }] },
    { id: 'd-hard-expert', name: 'Hard Expert Jewel', size: 4, skills: [{ skillId: 'ce', level: 2 }] },
  ],

  charms: [
    { id: 'c-attack', name: 'Attack Charm III', skills: [{ skillId: 'attack', level: 3 }] },
    { id: 'c-expert', name: 'Expert Charm II', skills: [{ skillId: 'ce', level: 2 }] },
    { id: 'c-vitality', name: 'Vitality Charm III', skills: [{ skillId: 'hb', level: 3 }] },
    { id: 'c-handi', name: 'Handicraft Charm II', skills: [{ skillId: 'handi', level: 2 }] },
    { id: 'c-guard', name: 'Guard Charm II', skills: [{ skillId: 'guard', level: 2 }] },
    { id: 'c-agitator', name: 'Challenger Charm III', skills: [{ skillId: 'agitator', level: 3 }] },
    { id: 'c-crit', name: 'Critical Charm III', skills: [{ skillId: 'crit-boost', level: 3 }] },
    { id: 'c-earplug', name: 'Earplug Charm II', skills: [{ skillId: 'earplug', level: 2 }] },
  ],

  bonuses: [
    { id: 'bazel-set', name: 'Bazelgeuse Mastery', kind: 'set', memberId: 'bazel', ranks: [{ piecesRequired: 3, skill: { skillId: 'bonus-guts', level: 1 } }] },
    { id: 'kushala-set', name: 'Kushala Daora Flight', kind: 'set', memberId: 'kushala', ranks: [{ piecesRequired: 3, skill: { skillId: 'bonus-elem', level: 1 } }] },
    { id: 'nerg-set', name: 'Nergigante Hunger', kind: 'set', memberId: 'nergigante', ranks: [{ piecesRequired: 3, skill: { skillId: 'bonus-nerg', level: 1 } }] },
    { id: 'teostra-group', name: 'Teostra Technique (Group)', kind: 'group', memberId: 'teostra', ranks: [{ piecesRequired: 2, skill: { skillId: 'group-crit', level: 1 } }] },
  ],
};
