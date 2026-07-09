import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  buildBundle,
  validateBundle,
  checkIntegrity,
  dataVersionFor,
  type Bundle,
  type RawSource,
} from '../../scripts/import-data/mh-world';
import { MH_WORLD_DATA_VERSION, mhWorld } from '../../data/mh-world/current';

// T012 (write-first) / FR-008 + Principle III: the import pipeline output must be
// schema-valid, coherent, and must record title, data version, and provenance.
//
// The fixture mirrors the upstream quirks the transform has to survive: grants key
// on `skill` (the tree id) rather than `id`; the hands slot is called `gloves`;
// charms nest their real entries under `ranks`; and one bonus id is reused across
// several sets.
const RAW: RawSource = {
  skills: [
    { id: 1, name: 'Attack Boost', ranks: [{ level: 1 }, { level: 2 }, { level: 3 }] },
    { id: 2, name: 'Poison Resistance', ranks: [{ level: 1 }] },
  ],
  armor: [
    {
      id: 10,
      name: 'Leather Headgear',
      type: 'head',
      rank: 'low',
      slots: [{ rank: 1 }],
      skills: [{ skill: 1, level: 2 }],
      armorSet: { id: 100, name: 'Leather' },
    },
    {
      id: 11,
      name: 'Leather Gloves',
      type: 'gloves', // upstream name for the `arms` slot
      rank: 'master',
      slots: [],
      skills: [{ skill: 2, level: 1 }],
      armorSet: { id: 101, name: 'Bazel' },
    },
  ],
  sets: [
    {
      id: 100,
      bonus: { name: 'Anja Power', ranks: [{ pieces: 3, skill: { skill: 1, level: 1 } }] },
    },
    // Same upstream bonus name/shape on a different set: ids must not collide.
    {
      id: 101,
      bonus: { name: 'Anja Power', ranks: [{ pieces: 2, skill: { skill: 1, level: 1 } }] },
    },
  ],
  decorations: [{ id: 20, name: 'Attack Jewel 1', slot: 1, skills: [{ skill: 1, level: 1 }] }],
  charms: [
    {
      id: 30,
      ranks: [
        { level: 1, name: 'Attack Charm 1', skills: [{ skill: 1, level: 1 }] },
        { level: 2, name: 'Attack Charm 2', skills: [{ skill: 1, level: 2 }] },
      ],
    },
  ],
  weapons: [{ id: 40, name: 'Buster Blade', type: 'great-sword', slots: [{ rank: 1 }] }],
};

describe('MH World import pipeline', () => {
  const bundle = buildBundle(RAW, '2026-01-01T00:00:00.000Z');

  it('produces schema-valid bundled data', () => {
    const { valid, errors } = validateBundle(bundle);
    expect(errors).toEqual([]);
    expect(valid).toBe(true);
  });

  it('produces referentially coherent data (no dangling skills, no duplicate ids)', () => {
    expect(checkIntegrity(bundle)).toEqual([]);
  });

  it('records title, data version, and provenance (FR-008)', () => {
    expect(bundle.title.id).toBe('mh-world');
    expect(bundle.title.dataVersion).toBe('mhw-db-2026-01-01');
    expect(bundle.provenance.source).toContain('mhw-db.com');
    expect(bundle.provenance.license).toContain('Capcom');
    expect(bundle.provenance.importedAt).toBe('2026-01-01T00:00:00.000Z');
  });

  it('derives the data version from the import date', () => {
    expect(dataVersionFor('2026-07-09T12:34:56.000Z')).toBe('mhw-db-2026-07-09');
  });

  it('keys skill grants on the upstream skill-tree id, not the rank id', () => {
    const head = bundle.armor.find((a) => a.id === 'mhw-armor-10');
    expect(head?.skills).toEqual([{ skillId: 'mhw-skill-1', level: 2 }]);
    expect(bundle.skills.find((s) => s.id === 'mhw-skill-1')?.maxLevel).toBe(3);
  });

  it('maps the upstream `gloves` slot onto the domain `arms` slot', () => {
    expect(bundle.armor.find((a) => a.id === 'mhw-armor-11')?.slot).toBe('arms');
  });

  // Both drive picker grouping/labels; neither is read by domain logic.
  it('carries the armor rank and the owning set name', () => {
    const head = bundle.armor.find((a) => a.id === 'mhw-armor-10');
    expect(head?.rank).toBe('low');
    expect(head?.setName).toBe('Leather');
    expect(bundle.armor.find((a) => a.id === 'mhw-armor-11')?.rank).toBe('master');
  });

  it('flattens each charm rank into its own equippable charm', () => {
    const ids = bundle.charms.map((c) => c.id);
    expect(ids).toEqual(['mhw-charm-30-1', 'mhw-charm-30-2']);
    expect(bundle.charms[1]?.name).toBe('Attack Charm 2');
  });

  // Upstream reuses one bonus id across sets; keying on the set keeps ids unique
  // and keeps memberId pointing at the right set.
  it('gives each set its own bonus id and member set', () => {
    expect(bundle.bonuses.map((b) => b.id)).toEqual(['mhw-bonus-100', 'mhw-bonus-101']);
    expect(bundle.bonuses.map((b) => b.memberId)).toEqual(['mhw-set-100', 'mhw-set-101']);
    expect(checkIntegrity(bundle)).toEqual([]);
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

  it('carries real imported content, not the old placeholder sample', () => {
    expect(committed.provenance.source).toContain('mhw-db.com');
    expect(committed.skills.length).toBeGreaterThan(100);
    expect(committed.armor.length).toBeGreaterThan(1000);
    expect(committed.bonuses.every((b) => b.kind === 'set')).toBe(true);
  });
});
