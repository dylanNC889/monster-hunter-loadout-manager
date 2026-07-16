import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildBundle,
  validateBundle,
  checkIntegrity,
  dataVersionFor,
  slug,
  type Bundle,
  type RawSource,
} from '../../scripts/import-data/mh-world';
import { MH_WORLD_DATA_VERSION, mhWorld } from '../../data/mh-world/current';

// T012 (write-first) / FR-008 + Principle III: the import pipeline output must be
// schema-valid, coherent, and must record title, data version, and provenance.
//
// The fixture mirrors the upstream quirks the transform has to survive: joins are
// by English NAME, not id; a single bonus spans an α and a β set; slot columns use
// 0 for "no slot"; and a weapon's `skill` column may name a SET BONUS rather than
// a skill (Kjarr weapons feed Kulve Taroth Essence).
const RAW: RawSource = {
  skills: [{ name_en: 'Attack Boost' }, { name_en: 'Critical Element' }, { name_en: 'Inheritance' }],
  skillLevels: [
    { base_name_en: 'Attack Boost', level: '1' },
    { base_name_en: 'Attack Boost', level: '7' },
    { base_name_en: 'Critical Element', level: '1' },
    { base_name_en: 'Inheritance', level: '1' },
  ],
  armor: [
    { id: '10', name_en: 'Dragonhead α+', type: 'head', rarity: '12', defense_base: '78', slot_1: '4', slot_2: '0', slot_3: '0' },
    { id: '11', name_en: 'Dragonhide β+', type: 'chest', rarity: '12', defense_base: '78', slot_1: '0', slot_2: '0', slot_3: '0' },
  ],
  armorSkills: [
    { base_name_en: 'Dragonhead α+', skill1_name: 'Attack Boost', skill1_level: '4', skill2_name: '', skill2_level: '' },
    { base_name_en: 'Dragonhide β+', skill1_name: 'Attack Boost', skill1_level: '2', skill2_name: 'Critical Element', skill2_level: '1' },
  ],
  // Two DISTINCT sets that share ONE bonus.
  sets: [
    { name_en: 'Dragon α+', rank: 'MR', monster: 'Fatalis', head: 'Dragonhead α+', chest: '', arms: '', waist: '', legs: '', bonus: 'Fatalis Legend' },
    { name_en: 'Dragon β+', rank: 'MR', monster: 'Fatalis', head: '', chest: 'Dragonhide β+', arms: '', waist: '', legs: '', bonus: 'Fatalis Legend' },
  ],
  setBonuses: [
    { name_en: 'Fatalis Legend', skill1_name: 'Inheritance', skill1_required: '2', skill2_name: '', skill2_required: '' },
  ],
  decorations: [
    { id: '20', name_en: 'Attack Jewel 1', slot: '1', rarity: '5', skill1_name: 'Attack Boost', skill1_level: '1', skill2_name: '', skill2_level: '' },
    { id: '21', name_en: 'Attack/Element Jewel 4', slot: '4', rarity: '10', skill1_name: 'Attack Boost', skill1_level: '1', skill2_name: 'Critical Element', skill2_level: '1' },
  ],
  charms: [{ id: '30', name_en: 'Attack Charm III', rarity: '7', skill1_name: 'Attack Boost', skill1_level: '3', skill2_name: '', skill2_level: '' }],
  weapons: [
    { id: '40', name_en: 'Buster Sword', weapon_type: 'great-sword', rarity: '1', attack: '384', affinity: '0', element1: '', slot_1: '1', slot_2: '0', slot_3: '0', skill: '' },
    { id: '41', name_en: 'Kjarr Sword "Decay"', weapon_type: 'sword-and-shield', rarity: '12', attack: '238', affinity: '15', element1: 'Dragon', slot_1: '0', slot_2: '0', slot_3: '0', skill: 'Kulve Taroth Essence' },
    { id: '42', name_en: 'Empress Blade', weapon_type: 'long-sword', rarity: '11', attack: '1008', affinity: '-15', element1: 'Blast', slot_1: '2', slot_2: '1', slot_3: '0', skill: 'Critical Element' },
  ],
};
// The Kjarr weapon feeds a bonus, so that bonus must exist in setBonuses.
RAW.setBonuses.push({ name_en: 'Kulve Taroth Essence', skill1_name: 'Critical Element', skill1_required: '1', skill2_name: '', skill2_required: '' });
RAW.sets.push({ name_en: 'Kulve Taroth α+', rank: 'MR', monster: 'Kulve Taroth', head: '', chest: '', arms: '', waist: '', legs: '', bonus: 'Kulve Taroth Essence' });

describe('MH World import pipeline', () => {
  const bundle = buildBundle(RAW, '2026-01-01T00:00:00.000Z');

  it('produces schema-valid bundled data', () => {
    const { valid, errors } = validateBundle(bundle);
    expect(errors).toEqual([]);
    expect(valid).toBe(true);
  });

  it('produces referentially coherent data', () => {
    expect(checkIntegrity(bundle)).toEqual([]);
  });

  it('records title, data version, and provenance (FR-008)', () => {
    expect(bundle.title.id).toBe('mh-world');
    expect(bundle.title.dataVersion).toBe(dataVersionFor());
    expect(bundle.provenance.source).toContain('MHWorldData');
    expect(bundle.provenance.license).toContain('Capcom');
    expect(bundle.provenance.importedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('pins the data version to the upstream commit, not the import date', () => {
    expect(dataVersionFor('be7362213d7d1e30b794e3b58d3f87712035658d')).toBe('mhwd-be73622');
    const again = buildBundle(RAW, '2027-05-05T00:00:00.000Z');
    expect(again.title.dataVersion).toBe(bundle.title.dataVersion);
  });

  it('derives skill maxLevel from the levels table', () => {
    expect(bundle.skills.find((s) => s.id === 'mhw-skill-attack-boost')?.maxLevel).toBe(7);
  });

  // The crux: one bonus, two sets. Both pieces must tag the BONUS, while keeping
  // their own distinct setId for display.
  it('tags pieces from different sets with the same shared bonus', () => {
    const head = bundle.armor.find((a) => a.id === 'mhw-armor-10');
    const chest = bundle.armor.find((a) => a.id === 'mhw-armor-11');
    expect(head?.bonusId).toBe('mhw-bonus-fatalis-legend');
    expect(chest?.bonusId).toBe('mhw-bonus-fatalis-legend');
    expect(head?.setId).toBe('mhw-set-dragon-alpha-plus');
    expect(chest?.setId).toBe('mhw-set-dragon-beta-plus');
    expect(head?.setId).not.toBe(chest?.setId);
  });

  it('carries rank, monster, set name, rarity, and defense for grouping', () => {
    const head = bundle.armor.find((a) => a.id === 'mhw-armor-10');
    expect(head).toMatchObject({ rank: 'master', monster: 'Fatalis', setName: 'Dragon α+', rarity: 12, defense: 78 });
  });

  it('carries weapon stats for sort and filter (attack, affinity, element)', () => {
    const empress = bundle.weapons.find((w) => w.id === 'mhw-weapon-42');
    expect(empress).toMatchObject({ attack: 1008, affinity: -15, element: 'Blast' });
    // A weapon with no element carries none rather than an empty string.
    expect(bundle.weapons.find((w) => w.id === 'mhw-weapon-40')?.element).toBeUndefined();
  });

  it('reads a weapon whose `skill` column names a set bonus as a bonus, not a skill', () => {
    const kjarr = bundle.weapons.find((w) => w.id === 'mhw-weapon-41');
    expect(kjarr?.bonusId).toBe('mhw-bonus-kulve-taroth-essence');
    expect(kjarr?.skills).toEqual([]);
  });

  it('reads a weapon whose `skill` column names a real skill as a skill', () => {
    const empress = bundle.weapons.find((w) => w.id === 'mhw-weapon-42');
    expect(empress?.skills).toEqual([{ skillId: 'mhw-skill-critical-element', level: 1 }]);
    expect(empress?.bonusId).toBeUndefined();
    expect(empress?.slots).toEqual([2, 1]); // slot_3 of "0" dropped
  });

  it('keeps both skills on a combo decoration', () => {
    const combo = bundle.decorations.find((d) => d.id === 'mhw-deco-21');
    expect(combo?.skills).toHaveLength(2);
    expect(combo?.size).toBe(4);
  });

  it('slugs greek letters and plus signs into distinct ids', () => {
    expect(slug('Dragon α+')).toBe('dragon-alpha-plus');
    expect(slug('Dragon β+')).toBe('dragon-beta-plus');
    expect(slug('Razor Sharp/Spare Shot')).toBe('razor-sharp-spare-shot');
  });

  it('rejects data that violates the schema', () => {
    const broken = { ...bundle, skills: [{ id: 'x', name: 'X' }] }; // missing maxLevel
    expect(validateBundle(broken).valid).toBe(false);
  });

  it('flags a dangling skill reference that the schema alone would accept', () => {
    const dangling = {
      ...bundle,
      decorations: [
        { id: 'mhw-deco-99', name: 'Ghost Jewel', size: 1, skills: [{ skillId: 'nope', level: 1 }] },
      ],
    };
    expect(validateBundle(dangling).valid).toBe(true);
    expect(checkIntegrity(dangling)).toContain('decoration mhw-deco-99 references unknown skill nope');
  });

  it('flags a bonus that no gear feeds', () => {
    const orphan: Bundle = {
      ...bundle,
      armor: bundle.armor.map((a) => ({ ...a, bonusId: undefined })),
      weapons: bundle.weapons.map((w) => ({ ...w, bonusId: undefined })),
    };
    expect(checkIntegrity(orphan).some((e) => /has no gear that feeds it/.test(e))).toBe(true);
  });
});

/**
 * Guards the data actually committed to the repo and served by the registry, so a
 * bad import can never be merged silently. Regenerate with `npm run import:mh-world`.
 */
describe('committed MH World bundle', () => {
  const committed = JSON.parse(
    readFileSync(join('data', 'mh-world', MH_WORLD_DATA_VERSION, 'gamedata.json'), 'utf8'),
  ) as Bundle;

  it('is schema-valid', () => {
    const { valid, errors } = validateBundle(committed);
    expect(errors).toEqual([]);
    expect(valid).toBe(true);
  });

  it('is referentially coherent', () => {
    expect(checkIntegrity(committed)).toEqual([]);
  });

  it('is the bundle the registry serves, at the pinned version', () => {
    expect(committed.title.dataVersion).toBe(MH_WORLD_DATA_VERSION);
    expect(mhWorld.title.id).toBe('mh-world');
    expect(mhWorld.title.dataVersion).toBe(MH_WORLD_DATA_VERSION);
  });

  // The whole reason for moving off mhw-db.com, which stopped at rarity 8.
  it('includes the Iceborne weapon tree', () => {
    expect(committed.weapons.length).toBeGreaterThan(3000);
    expect(committed.weapons.filter((w) => (w.rarity ?? 0) >= 9).length).toBeGreaterThan(1500);
  });

  it('includes Iceborne armor, set bonuses, and combo decorations', () => {
    const bonusNames = committed.bonuses.map((b) => b.name);
    expect(bonusNames).toContain('Fatalis Legend');
    expect(bonusNames).toContain('Alatreon Divinity');
    expect(bonusNames).toContain('Kulve Taroth Essence');
    expect(committed.armor.some((a) => a.rank === 'master')).toBe(true);
    expect(committed.decorations.filter((d) => d.skills.length === 2).length).toBeGreaterThan(200);
  });

  it('has Kjarr weapons feeding the Kulve Taroth Essence bonus', () => {
    const kjarr = committed.weapons.filter((w) => w.bonusId === 'mhw-bonus-kulve-taroth-essence');
    expect(kjarr.length).toBeGreaterThan(300);
  });

  // Velkhana's armor is named "Rimeguard": the monster column is what makes it findable.
  it('records the monster a set comes from', () => {
    const rimeguard = committed.armor.find((a) => a.name.startsWith('Rimeguard'));
    expect(rimeguard?.monster).toBe('Velkhana');
  });
});
