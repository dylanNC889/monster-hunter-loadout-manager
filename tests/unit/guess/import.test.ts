import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCsv, type CsvRow } from '../../../scripts/import-data/csv';
import {
  buildMonstersBundle,
  checkMonstersIntegrity,
  validateMonstersBundle,
  type MonstersSupplement,
  type RawMonstersSource,
} from '../../../scripts/import-data/monsters';
import monstersSchema from '../../../data/schema/monsters.schema.json';
import {
  AILMENTS,
  ELEMENTS,
  MONSTER_TYPES,
  STATUSES,
  type MonsterFacts,
  type MonstersBundle,
  type Strength,
} from '../../../lib/domain/guess/types';
import { MONSTERS_DATA_VERSION, mhWorldMonsters } from '../../../data/mh-world/monsters-current';
import supplementJson from '../../../data/mh-world/mhwd-be73622/monsters-supplement.json';

// T003–T006 / FR-004, FR-011, SC-001. Two layers:
//  1. the pure transform on a small fixture (rows copied verbatim from upstream), with the
//     expected facts written out by hand;
//  2. the SHIPPED bundle against the full upstream CSVs at the pinned commit (committed under
//     tests/fixtures/mh-world/monsters/mhwd-be73622/ so this runs offline): every field of every
//     monster is re-derived here, independently of the importer.

const COMMIT = 'be7362213d7d1e30b794e3b58d3f87712035658d';
const FIXTURES = join('tests', 'fixtures', 'mh-world', 'monsters');
const UPSTREAM = join(FIXTURES, 'mhwd-be73622');
const IMPORTED_AT = '2026-12-17T00:00:00.000Z';

const readCsv = (dir: string, file: string): CsvRow[] =>
  parseCsv(readFileSync(join(dir, `${file}.csv`), 'utf8'), file);

const loadRaw = (dir: string): RawMonstersSource => ({
  base: readCsv(dir, 'monster_base'),
  weaknesses: readCsv(dir, 'monster_weaknesses'),
  ailments: readCsv(dir, 'monster_ailments'),
});

const fixture = loadRaw(FIXTURES);

// Safi'jiiva is in the fixture with base + weakness rows but, as upstream, no ailment row.
const EXCLUDE_SAFI: MonstersSupplement = {
  monsters: [],
  excluded: [{ name: "Safi'jiiva", reason: 'No ailment row (test).' }],
};

const build = (raw: RawMonstersSource = fixture, supplement: MonstersSupplement = EXCLUDE_SAFI) =>
  buildMonstersBundle(raw, IMPORTED_AT, supplement);

function named(bundle: MonstersBundle, name: string): MonsterFacts {
  const m = bundle.monsters.find((x) => x.name === name);
  if (!m) throw new Error(`no monster named ${name}`);
  return m;
}

const notesOf = (bundle: MonstersBundle): string[] =>
  (bundle.provenance as { notes?: string[] }).notes ?? [];

/** Replace the cells of every row whose `key` column equals `value`. */
const patchRows = (rows: CsvRow[], key: string, value: string, patch: CsvRow): CsvRow[] =>
  rows.map((r) => (r[key] === value ? { ...r, ...patch } : r));

// --- 1. Transform on the fixture -----------------------------------------------------------

describe('buildMonstersBundle on the CSV fixture', () => {
  it('keeps only large monsters, sorted by numeric MHWorldData id', () => {
    // Aptonoth and Jagras are small; Safi'jiiva is excluded by the supplement.
    expect(build().monsters.map((m) => m.id)).toEqual([
      'mhw-monster-17',
      'mhw-monster-20',
      'mhw-monster-24',
      'mhw-monster-31',
      'mhw-monster-36',
      'mhw-monster-43',
      'mhw-monster-51',
      'mhw-monster-52',
      'mhw-monster-119',
      'mhw-monster-136',
    ]);
  });

  it('derives every field for Barroth, using the normal form and ignoring the mud alt row', () => {
    expect(named(build(), 'Barroth')).toEqual({
      id: 'mhw-monster-20',
      name: 'Barroth',
      type: 'brute-wyvern',
      expansion: 'base',
      // The "when covered in mud" row has fire 0 / water 3: it must not leak in.
      weakness: { fire: 3, water: 0, thunder: 0, ice: 2, dragon: 1 },
      statusWeakness: { poison: 3, sleep: 2, paralysis: 3, blast: 3, stun: 1 },
      inflicts: ['waterblight', 'mud'],
      roar: 'small',
      wind: 'none',
      tremor: 'none',
      traps: { pitfall: true, shock: true },
      variantOf: null,
    } satisfies MonsterFacts);
  });

  it('derives Rathian, Pink Rathian (a variant of Rathian) and Rathalos', () => {
    const b = build();
    const rathian: MonsterFacts = {
      id: 'mhw-monster-24',
      name: 'Rathian',
      type: 'flying-wyvern',
      expansion: 'base',
      weakness: { fire: 0, water: 1, thunder: 2, ice: 1, dragon: 3 },
      statusWeakness: { poison: 1, sleep: 2, paralysis: 2, blast: 1, stun: 3 },
      inflicts: ['fireblight', 'poison'],
      roar: 'small',
      wind: 'small',
      tremor: 'none',
      traps: { pitfall: true, shock: true },
      variantOf: null,
    };
    expect(named(b, 'Rathian')).toEqual(rathian);
    expect(named(b, 'Pink Rathian')).toEqual({
      ...rathian,
      id: 'mhw-monster-36',
      name: 'Pink Rathian',
      variantOf: 'mhw-monster-24',
    });
    expect(named(b, 'Rathalos')).toEqual({
      ...rathian,
      id: 'mhw-monster-31',
      name: 'Rathalos',
      statusWeakness: { poison: 1, sleep: 2, paralysis: 2, blast: 1, stun: 2 },
      roar: 'large',
      wind: 'large',
    });
  });

  it('elder dragons have empty trap cells → both traps false; empty cells → none', () => {
    expect(named(build(), 'Nergigante')).toEqual({
      id: 'mhw-monster-43',
      name: 'Nergigante',
      type: 'elder-dragon',
      expansion: 'base',
      weakness: { fire: 1, water: 1, thunder: 3, ice: 1, dragon: 2 },
      statusWeakness: { poison: 2, sleep: 2, paralysis: 2, blast: 2, stun: 2 },
      inflicts: [],
      roar: 'large',
      wind: 'small',
      tremor: 'none',
      traps: { pitfall: false, shock: false },
      variantOf: null,
    } satisfies MonsterFacts);
  });

  it('Leshens: relict, base game (ids 51/52 < 100), no traps, Ancient Leshen → Leshen', () => {
    const b = build();
    const leshen: MonsterFacts = {
      id: 'mhw-monster-51',
      name: 'Leshen',
      type: 'relict',
      expansion: 'base',
      weakness: { fire: 3, water: 0, thunder: 2, ice: 1, dragon: 2 },
      statusWeakness: { poison: 3, sleep: 0, paralysis: 2, blast: 2, stun: 1 },
      inflicts: ['bleed'],
      roar: 'large',
      wind: 'none',
      tremor: 'none',
      traps: { pitfall: false, shock: false },
      variantOf: null,
    };
    expect(named(b, 'Leshen')).toEqual(leshen);
    expect(named(b, 'Ancient Leshen')).toEqual({
      ...leshen,
      id: 'mhw-monster-52',
      name: 'Ancient Leshen',
      variantOf: 'mhw-monster-51',
    });
  });

  it('expansion is iceborne exactly when the numeric id is ≥ 100 (Gold Rathian, Tigrex)', () => {
    const b = build();
    expect(named(b, 'Gold Rathian')).toEqual({
      id: 'mhw-monster-136',
      name: 'Gold Rathian',
      type: 'flying-wyvern',
      expansion: 'iceborne',
      weakness: { fire: 0, water: 2, thunder: 3, ice: 1, dragon: 0 },
      statusWeakness: { poison: 1, sleep: 2, paralysis: 2, blast: 1, stun: 2 },
      inflicts: ['fireblight', 'poison'],
      roar: 'large',
      wind: 'none',
      tremor: 'none',
      traps: { pitfall: true, shock: true },
      variantOf: 'mhw-monster-24',
    } satisfies MonsterFacts);
    expect(named(b, 'Tigrex').expansion).toBe('iceborne');
    expect(b.monsters.filter((m) => m.expansion === 'iceborne').map((m) => m.name)).toEqual([
      'Tigrex',
      'Gold Rathian',
    ]);
  });

  it('an all-empty ailment row gives no ailments and no roar/wind/tremor (Great Jagras)', () => {
    const jagras = named(build(), 'Great Jagras');
    expect(jagras.inflicts).toEqual([]);
    expect([jagras.roar, jagras.wind, jagras.tremor]).toEqual(['none', 'none', 'none']);
    // "Jagras" is a SMALL monster, so it is not a roster name and Great Jagras is no variant.
    expect(jagras.variantOf).toBeNull();
  });

  it("ignores the ailments 'regional' column (Tigrex has only regional = TRUE)", () => {
    expect(fixture.ailments.find((r) => r.base_name_en === 'Tigrex')?.regional).toBe('TRUE');
    expect(named(build(), 'Tigrex').inflicts).toEqual([]);
  });

  it('stamps title and provenance (pinned commit, license) and notes the exclusion', () => {
    const b = build();
    expect(b.title).toEqual({
      id: 'mh-world',
      name: 'Monster Hunter: World',
      dataVersion: 'mhwd-be73622',
    });
    expect(b.provenance).toMatchObject({
      source: 'https://github.com/gatheringhallstudios/MHWorldData',
      sourceVersion: COMMIT,
      importedAt: IMPORTED_AT,
    });
    expect(b.provenance.license).toMatch(/Capcom/);
    const excluded = notesOf(b).filter((n) => n.includes("Safi'jiiva"));
    expect(excluded).toHaveLength(1);
    expect(excluded[0]).toMatch(/mhw-monster-140/);
    expect(excluded[0]).toMatch(/No ailment row \(test\)\./);
  });

  it('a supplement entry fills inflicts/roar/wind/tremor and is cited in the notes', () => {
    // Synthetic values and URL — this checks the mechanism, it is not game data.
    const b = build(fixture, {
      monsters: [
        {
          name: "Safi'jiiva",
          inflicts: ['dragonblight'],
          roar: 'large',
          wind: 'none',
          tremor: 'small',
          sources: ['https://example.invalid/test-only'],
        },
      ],
      excluded: [],
    });
    const safi = named(b, "Safi'jiiva");
    expect(safi).toMatchObject({
      id: 'mhw-monster-140',
      type: 'elder-dragon',
      expansion: 'iceborne',
      // Weaknesses still come from the CSV normal row (the elderseal alt row is ignored).
      weakness: { fire: 2, water: 2, thunder: 2, ice: 2, dragon: 2 },
      inflicts: ['dragonblight'],
      roar: 'large',
      wind: 'none',
      tremor: 'small',
      traps: { pitfall: false, shock: false },
    });
    expect(notesOf(b).some((n) => n.includes("Safi'jiiva") && n.includes('example.invalid'))).toBe(
      true,
    );
  });
});

describe('variantOf: the longest OTHER roster name that ends this one after a space', () => {
  const ailmentColumns = Object.keys(fixture.ailments[0] ?? {}).filter((k) => k !== 'base_name_en');
  // Synthetic rows (only names matter here).
  const synthetic = (names: string[]): RawMonstersSource => ({
    base: names.map((name, i) => ({
      id: String(200 + i),
      name_en: name,
      ecology_en: 'Flying Wyvern',
      size: 'large',
      pitfall_trap: '',
      shock_trap: '',
      vine_trap: '',
    })),
    weaknesses: names.map((name) => ({
      name_en: name,
      form: 'normal',
      alt_description: '',
      ...Object.fromEntries([...ELEMENTS, ...STATUSES].map((k) => [k, '1'])),
    })),
    ailments: names.map((name) => ({
      base_name_en: name,
      ...Object.fromEntries(ailmentColumns.map((k) => [k, ''])),
    })),
  });
  const variantsOf = (names: string[]) =>
    Object.fromEntries(
      build(synthetic(names), { monsters: [], excluded: [] }).monsters.map((m, _, all) => [
        m.name,
        all.find((x) => x.id === m.variantOf)?.name ?? null,
      ]),
    );

  it('picks the longest match', () => {
    expect(variantsOf(['Hazak', 'Vaal Hazak', 'Blackveil Vaal Hazak'])).toEqual({
      Hazak: null,
      'Vaal Hazak': 'Hazak',
      'Blackveil Vaal Hazak': 'Vaal Hazak',
    });
  });

  it('needs a space before the shorter name (no partial words, no hyphens)', () => {
    expect(variantsOf(['Rathalos', 'XRathalos', 'Ya-Ku', 'Tzitzi-Ya-Ku'])).toEqual({
      Rathalos: null,
      XRathalos: null,
      'Ya-Ku': null,
      'Tzitzi-Ya-Ku': null,
    });
  });
});

describe('buildMonstersBundle refuses input it cannot represent faithfully', () => {
  const tryBuild =
    (raw: Partial<RawMonstersSource>, supplement = EXCLUDE_SAFI) =>
    () =>
      build({ ...fixture, ...raw }, supplement);

  it('a large monster with no ailment data that is neither supplied nor excluded', () => {
    expect(tryBuild({}, { monsters: [], excluded: [] })).toThrow(/Safi'jiiva/);
  });

  it('a large monster with no normal weakness row', () => {
    const weaknesses = fixture.weaknesses.filter((r) => r.name_en !== 'Rathalos');
    expect(tryBuild({ weaknesses })).toThrow(/Rathalos/);
  });

  it('two normal weakness rows, or two ailment rows, for one monster', () => {
    const w = fixture.weaknesses.find((r) => r.name_en === 'Rathalos' && r.form === 'normal')!;
    expect(tryBuild({ weaknesses: [...fixture.weaknesses, w] })).toThrow(/Rathalos/);
    const a = fixture.ailments.find((r) => r.base_name_en === 'Rathalos')!;
    expect(tryBuild({ ailments: [...fixture.ailments, a] })).toThrow(/Rathalos/);
  });

  it('a weakness cell that is not a whole 0–3 star count (empty, 4, 1.5)', () => {
    for (const bad of ['', '4', '1.5', '-1']) {
      const weaknesses = patchRows(fixture.weaknesses, 'name_en', 'Leshen', { stun: bad });
      expect(tryBuild({ weaknesses }), `stun=${JSON.stringify(bad)}`).toThrow(/Leshen/);
    }
  });

  it('a roar/wind/tremor cell outside small/large/extreme/empty', () => {
    const ailments = patchRows(fixture.ailments, 'base_name_en', 'Rathian', { wind: 'medium' });
    expect(tryBuild({ ailments })).toThrow(/Rathian/);
  });

  it('an ailment cell other than TRUE or empty, or an unknown ailment column', () => {
    const yes = patchRows(fixture.ailments, 'base_name_en', 'Rathian', { poison: 'yes' });
    expect(tryBuild({ ailments: yes })).toThrow(/Rathian/);
    const extra = fixture.ailments.map((r) => ({ ...r, frenzy: '' }));
    expect(tryBuild({ ailments: extra })).toThrow(/frenzy/);
  });

  it('an ecology that is not a known monster type, or a trap cell other than TRUE/empty', () => {
    const eco = patchRows(fixture.base, 'name_en', 'Leshen', { ecology_en: 'Leviathan' });
    expect(tryBuild({ base: eco })).toThrow(/Leshen/);
    const trap = patchRows(fixture.base, 'name_en', 'Barroth', { pitfall_trap: 'FALSE' });
    expect(tryBuild({ base: trap })).toThrow(/Barroth/);
  });

  it('weakness or ailment rows naming no large monster', () => {
    const w = { ...fixture.weaknesses[0]!, name_en: 'Rathalos Prime' };
    expect(tryBuild({ weaknesses: [...fixture.weaknesses, w] })).toThrow(/Rathalos Prime/);
    const a = { ...fixture.ailments[0]!, base_name_en: 'Jagras' }; // Jagras is small
    expect(tryBuild({ ailments: [...fixture.ailments, a] })).toThrow(/Jagras/);
  });

  describe('a malformed supplement', () => {
    const entry = {
      name: "Safi'jiiva",
      inflicts: ['dragonblight' as const],
      roar: 'large' as const,
      wind: 'none' as const,
      tremor: 'none' as const,
      sources: ['https://example.invalid/test-only'],
    };
    const supp = (over: Partial<MonstersSupplement>): MonstersSupplement => ({
      monsters: [],
      excluded: [],
      ...over,
    });

    it('an entry without sources, or with a source that is not an http(s) URL', () => {
      expect(tryBuild({}, supp({ monsters: [{ ...entry, sources: [] }] }))).toThrow(/source/);
      expect(tryBuild({}, supp({ monsters: [{ ...entry, sources: ['a wiki'] }] }))).toThrow(
        /source/,
      );
    });

    it('an entry with a value outside the contract enums', () => {
      const bad = { ...entry, roar: 'huge' } as unknown as typeof entry;
      expect(tryBuild({}, supp({ monsters: [bad] }))).toThrow(/huge/);
      const ail = { ...entry, inflicts: ['frenzy'] } as unknown as typeof entry;
      expect(tryBuild({}, supp({ monsters: [ail] }))).toThrow(/frenzy/);
    });

    it('an entry for a monster that already has an ailment row (no two sources of truth)', () => {
      const rathian = { ...entry, name: 'Rathian' };
      expect(tryBuild({}, supp({ monsters: [rathian], excluded: EXCLUDE_SAFI.excluded }))).toThrow(
        /Rathian/,
      );
    });

    it('an entry or exclusion naming no large monster', () => {
      expect(tryBuild({}, supp({ monsters: [{ ...entry, name: 'Jagras' }] }))).toThrow(/Jagras/);
      expect(
        tryBuild({}, supp({ excluded: [...EXCLUDE_SAFI.excluded, { name: 'Nope', reason: 'x' }] })),
      ).toThrow(/Nope/);
    });

    it('a monster both supplied and excluded, or an exclusion without a reason', () => {
      expect(tryBuild({}, supp({ monsters: [entry], excluded: EXCLUDE_SAFI.excluded }))).toThrow(
        /Safi'jiiva/,
      );
      expect(tryBuild({}, supp({ excluded: [{ name: "Safi'jiiva", reason: ' ' }] }))).toThrow(
        /reason/,
      );
    });
  });
});

describe('validateMonstersBundle (data/schema/monsters.schema.json)', () => {
  it('accepts the fixture bundle', () => {
    const { valid, errors } = validateMonstersBundle(build());
    expect(errors).toEqual([]);
    expect(valid).toBe(true);
  });

  const withMonster = (patch: (m: Record<string, unknown>) => void) => {
    const b = structuredClone(build()) as unknown as { monsters: Record<string, unknown>[] };
    patch(b.monsters[0]!);
    return validateMonstersBundle(b).valid;
  };

  it.each<[string, (m: Record<string, unknown>) => void]>([
    ['4 stars', (m) => ((m.weakness as Record<string, unknown>).fire = 4)],
    ['fractional stars', (m) => ((m.statusWeakness as Record<string, unknown>).stun = 1.5)],
    ['a missing element', (m) => delete (m.weakness as Record<string, unknown>).dragon],
    ['an unknown roar strength', (m) => (m.roar = 'huge')],
    ['an unknown ailment', (m) => (m.inflicts = ['frenzy'])],
    ['a duplicated ailment', (m) => (m.inflicts = ['poison', 'poison'])],
    ['an unknown type', (m) => (m.type = 'leviathan')],
    ['an unknown expansion', (m) => (m.expansion = 'sunbreak')],
    ['a malformed id', (m) => (m.id = 'great-jagras')],
    ['a malformed variantOf', (m) => (m.variantOf = 'rathian')],
    ['an empty name', (m) => (m.name = '')],
    ['a missing traps object', (m) => delete m.traps],
    ['an extra field', (m) => (m.habitat = 'Ancient Forest')],
  ])('rejects %s', (_, patch) => {
    expect(withMonster(patch)).toBe(false);
  });

  it('its enums are exactly the contract constants in lib/domain/guess/types.ts', () => {
    const props = monstersSchema.definitions.monster.properties;
    expect(props.type.enum).toEqual([...MONSTER_TYPES]);
    expect(props.inflicts.items.enum).toEqual([...AILMENTS]);
    expect(props.weakness.required).toEqual([...ELEMENTS]);
    expect(props.statusWeakness.required).toEqual([...STATUSES]);
    expect(monstersSchema.definitions.strength.enum).toEqual(['none', 'small', 'large', 'extreme']);
  });

  it('rejects a bundle without provenance license, with an extra top-level key, or no monsters', () => {
    const noLicense = structuredClone(build()) as unknown as { provenance: { license?: string } };
    delete noLicense.provenance.license;
    expect(validateMonstersBundle(noLicense).valid).toBe(false);
    expect(validateMonstersBundle({ ...build(), extra: 1 }).valid).toBe(false);
    expect(validateMonstersBundle({ ...build(), monsters: [] }).valid).toBe(false);
  });
});

describe('checkMonstersIntegrity', () => {
  it('passes for the fixture bundle against its raw rows and supplement', () => {
    expect(checkMonstersIntegrity(build(), fixture, EXCLUDE_SAFI)).toEqual([]);
  });

  const mutated = (fn: (monsters: MonsterFacts[]) => MonsterFacts[]): MonstersBundle => {
    const b = structuredClone(build());
    return { ...b, monsters: fn(b.monsters) };
  };

  it('flags duplicate ids and names', () => {
    const dupId = mutated((ms) => [...ms, { ...ms[0]!, name: 'Copy' }]);
    expect(checkMonstersIntegrity(dupId).join('\n')).toMatch(/duplicate id/);
    const dupName = mutated((ms) => [...ms, { ...ms[0]!, id: 'mhw-monster-999' }]);
    expect(checkMonstersIntegrity(dupName).join('\n')).toMatch(/duplicate name/);
  });

  it('flags a variantOf that does not resolve, or points at itself', () => {
    const dangling = mutated((ms) => ms.map((m) => ({ ...m, variantOf: 'mhw-monster-999' })));
    expect(checkMonstersIntegrity(dangling).join('\n')).toMatch(/mhw-monster-999/);
    const self = mutated((ms) => ms.map((m) => ({ ...m, variantOf: m.id })));
    expect(checkMonstersIntegrity(self).join('\n')).toMatch(/itself/);
  });

  it('with the raw rows: flags a large monster silently dropped, or an excluded one present', () => {
    const dropped = mutated((ms) => ms.filter((m) => m.name !== 'Rathalos'));
    expect(checkMonstersIntegrity(dropped, fixture, EXCLUDE_SAFI).join('\n')).toMatch(/Rathalos/);
    const noExclusion: MonstersSupplement = { monsters: [], excluded: [] };
    expect(checkMonstersIntegrity(build(), fixture, noExclusion).join('\n')).toMatch(/Safi'jiiva/);
  });

  it('with the raw rows: flags a monster with no weakness row or no ailment data', () => {
    const noWeakness = {
      ...fixture,
      weaknesses: fixture.weaknesses.filter((r) => r.name_en !== 'Leshen'),
    };
    expect(checkMonstersIntegrity(build(), noWeakness, EXCLUDE_SAFI).join('\n')).toMatch(/Leshen/);
    const noAilment = {
      ...fixture,
      ailments: fixture.ailments.filter((r) => r.base_name_en !== 'Leshen'),
    };
    expect(checkMonstersIntegrity(build(), noAilment, EXCLUDE_SAFI).join('\n')).toMatch(/Leshen/);
  });
});

// --- 2. The shipped bundle ------------------------------------------------------------------

describe('shipped monsters.json (npm run import:monsters)', () => {
  const shipped = mhWorldMonsters;
  const upstream = loadRaw(UPSTREAM);
  const supplement = supplementJson as unknown as MonstersSupplement;
  const large = upstream.base.filter((r) => r.size === 'large');

  // sha256 of the three files at the pinned commit, so the offline copies can't drift.
  const UPSTREAM_SHA256: Record<string, string> = {
    monster_base: '92e56bc81738e5998b4b67e89292e428562b41bec0e50c61c6f8665ca62d57e7',
    monster_weaknesses: '72601f1d02e153f916b368853caa67719a42e3ee7633446fb71b78868f9e381a',
    monster_ailments: 'a433cfd550f56c59987f37a54055964cbe2cf7a91114b716dafa799a6a549f41',
  };

  it('the committed upstream CSVs are the pinned-commit files, byte for byte', () => {
    for (const [file, sha] of Object.entries(UPSTREAM_SHA256)) {
      const bytes = readFileSync(join(UPSTREAM, `${file}.csv`));
      expect(createHash('sha256').update(bytes).digest('hex'), file).toBe(sha);
    }
  });

  it('is versioned and provenance-stamped to the pinned commit (FR-011)', () => {
    expect(MONSTERS_DATA_VERSION).toBe('mhwd-be73622');
    expect(shipped.title).toEqual({
      id: 'mh-world',
      name: 'Monster Hunter: World',
      dataVersion: MONSTERS_DATA_VERSION,
    });
    expect(shipped.provenance.source).toBe('https://github.com/gatheringhallstudios/MHWorldData');
    expect(shipped.provenance.sourceVersion).toBe(COMMIT);
    expect(Number.isNaN(Date.parse(shipped.provenance.importedAt))).toBe(false);
  });

  it('is schema-valid', () => {
    const { valid, errors } = validateMonstersBundle(shipped);
    expect(errors).toEqual([]);
    expect(valid).toBe(true);
  });

  it('is integrity-clean against the upstream CSVs and the supplement', () => {
    expect(checkMonstersIntegrity(shipped, upstream, supplement)).toEqual([]);
  });

  it('roster: the 71 large monsters minus the 3 with no permitted ailment source', () => {
    expect(large).toHaveLength(71);
    const noAilmentRow = large
      .map((r) => r.name_en ?? '')
      .filter((n) => !upstream.ailments.some((a) => a.base_name_en === n));
    expect(noAilmentRow).toEqual(["Safi'jiiva", 'Furious Rajang', 'Raging Brachydios']);
    // See monsters-supplement.json: no source that permits automated access gave their
    // inflicts/roar/wind/tremor, so they are left out and the bundle says so.
    expect(supplement.monsters).toEqual([]);
    expect(supplement.excluded.map((e) => e.name).sort()).toEqual([...noAilmentRow].sort());
    expect(shipped.monsters).toHaveLength(68);
    for (const name of noAilmentRow) {
      expect(shipped.monsters.some((m) => m.name === name)).toBe(false);
      expect(notesOf(shipped).some((n) => n.startsWith('Excluded') && n.includes(name))).toBe(true);
    }
  });

  it('ids are unique, sorted by numeric id, and equal planner.json ids for the same names', () => {
    const ids = shipped.monsters.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    const nums = ids.map((id) => Number(id.replace('mhw-monster-', '')));
    expect(nums).toEqual([...nums].sort((a, b) => a - b));
    const planner = JSON.parse(
      readFileSync(join('data', 'mh-world', 'mhwd-be73622', 'planner.json'), 'utf8'),
    ) as { monsters: { id: string; name: string }[] };
    const plannerId = new Map(planner.monsters.map((m) => [m.name, m.id]));
    for (const m of shipped.monsters) expect(plannerId.get(m.name), m.name).toBe(m.id);
  });

  it('has 21 variants (the 23 of the name rule minus Furious Rajang and Raging Brachydios)', () => {
    const name = (id: string | null) => shipped.monsters.find((m) => m.id === id)?.name;
    const pairs = shipped.monsters
      .filter((m) => m.variantOf !== null)
      .map((m) => `${m.name} → ${name(m.variantOf)}`);
    expect(pairs).toHaveLength(21);
    expect(pairs).toEqual(
      expect.arrayContaining([
        'Pink Rathian → Rathian',
        'Gold Rathian → Rathian',
        'Blackveil Vaal Hazak → Vaal Hazak',
        'Scarred Yian Garuga → Yian Garuga',
        'Ancient Leshen → Leshen',
      ]),
    );
  });

  it('every field of every monster equals the raw upstream CSVs (SC-001)', () => {
    const baseById = new Map(upstream.base.map((r) => [`mhw-monster-${r.id}`, r]));
    const names = shipped.monsters.map((m) => m.name);
    const idOf = new Map(shipped.monsters.map((m) => [m.name, m.id]));
    const star = (cell: string | undefined) => {
      expect(cell).toMatch(/^[0-3]$/);
      return Number(cell);
    };
    for (const m of shipped.monsters) {
      const base = baseById.get(m.id);
      expect(base, m.id).toBeDefined();
      if (!base) continue;
      expect(base.size).toBe('large');
      const w = upstream.weaknesses.filter((r) => r.name_en === m.name && r.form === 'normal');
      expect(w, m.name).toHaveLength(1);
      const a = upstream.ailments.filter((r) => r.base_name_en === m.name);
      const supplied = supplement.monsters.find((s) => s.name === m.name);
      expect(a.length + (supplied ? 1 : 0), m.name).toBe(1);
      const ail = a[0];
      const strength = (col: 'roar' | 'wind' | 'tremor'): Strength =>
        ail ? ((ail[col] || 'none') as Strength) : supplied![col];
      const longest = names
        .filter((n) => n !== m.name && m.name.endsWith(` ${n}`))
        .sort((x, y) => y.length - x.length)[0];

      const expected: MonsterFacts = {
        id: `mhw-monster-${base.id}`,
        name: base.name_en ?? '',
        type: (base.ecology_en ?? '').toLowerCase().replace(/ /g, '-') as MonsterFacts['type'],
        expansion: Number(base.id) >= 100 ? 'iceborne' : 'base',
        weakness: Object.fromEntries(
          ELEMENTS.map((e) => [e, star(w[0]?.[e])]),
        ) as MonsterFacts['weakness'],
        statusWeakness: Object.fromEntries(
          STATUSES.map((s) => [s, star(w[0]?.[s])]),
        ) as MonsterFacts['statusWeakness'],
        inflicts: ail
          ? AILMENTS.filter((x) => ail[x.replace('-', '_')] === 'TRUE')
          : supplied!.inflicts,
        roar: strength('roar'),
        wind: strength('wind'),
        tremor: strength('tremor'),
        traps: { pitfall: base.pitfall_trap === 'TRUE', shock: base.shock_trap === 'TRUE' },
        variantOf: longest ? (idOf.get(longest) ?? 'missing') : null,
      };
      expect(m, m.name).toEqual(expected);
    }
  });

  it('rebuilding from the committed upstream CSVs reproduces the shipped bundle exactly', () => {
    const rebuilt = buildMonstersBundle(upstream, shipped.provenance.importedAt, supplement);
    expect(rebuilt).toEqual(shipped);
  });
});
