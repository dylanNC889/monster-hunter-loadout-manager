import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseCsv, type CsvRow } from '../../../scripts/import-data/csv';
import {
  buildMonstersBundle,
  checkMonstersIntegrity,
  parseSmartHunterSizes,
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
// Sizes (plan.md "Sizes") come from SmartHunter's MonsterDataConfig.cs, committed under
// tests/fixtures/mh-world/monsters/smarthunter/ with its LICENSE.txt (both sha256-checked).

const COMMIT = 'be7362213d7d1e30b794e3b58d3f87712035658d';
const SH_COMMIT = 'e8f5003cb9a310b2dec3bc90f1b9073be50fa223';
const FIXTURES = join('tests', 'fixtures', 'mh-world', 'monsters');
const UPSTREAM = join(FIXTURES, 'mhwd-be73622');
const SMARTHUNTER = join(FIXTURES, 'smarthunter');
const IMPORTED_AT = '2026-12-17T00:00:00.000Z';

// --- SmartHunter text helpers ----------------------------------------------------------------

const realSmartHunter = readFileSync(join(SMARTHUNTER, 'MonsterDataConfig.cs'), 'utf8');

interface RealEntry {
  gameId: string;
  /** LOC_MONSTER_ name without the prefix. */
  loc: string;
  sizeCm: number;
  /** The entry's text, `{` to `}`. */
  block: string;
}

/**
 * The real file's entries, read line by line and independently of the importer's bracket
 * parser: each runs from a 12-space-indented `{` to the next 12-space-indented `}`, has its game
 * id on the next line, and has exactly one line that is just `<number>f,` (its base size).
 */
function realEntries(text: string): RealEntry[] {
  return [...text.matchAll(/^ {12}\{.*\n {16}"(em\d{3}_\d{2})",.*\n[\s\S]*?^ {12}\}/gm)].map(
    ([block, gameId]) => {
      const loc = /new MonsterConfig\("LOC_MONSTER_([A-Z_]+)"/.exec(block)?.[1];
      const sizes = [...block.matchAll(/^ +(\d+(?:\.\d+)?)f,$/gm)].map((m) => Number(m[1]));
      if (!gameId || !loc || sizes.length !== 1) {
        throw new Error(`unexpected SmartHunter entry: ${block.slice(0, 120)}`);
      }
      return { gameId, loc, sizeCm: sizes[0]!, block };
    },
  );
}

const REAL_ENTRIES = realEntries(realSmartHunter);

/** A SmartHunter-style file holding the given entries. */
const shFile = (entries: string[]) =>
  'public Dictionary<string, MonsterConfig> Monsters = new Dictionary<string, MonsterConfig>()\n' +
  `{\n${entries.join(',\n')}\n};\n`;

const PARTS = 'new MonsterPartConfig[] { new MonsterPartConfig("Part", "LOC_PART_HEAD") }';
const SOFTEN =
  'new MonsterSoftenPartsConfig[] { new MonsterSoftenPartsConfig("LOC_PART_HEAD", new uint[]{0, 5}) }';
const CROWN = 'new MonsterCrownConfig(CrownPreset.Standard)';

/** A hand-made SmartHunter-style entry: a parts array, then `args` (sizes, crowns, …). */
const shEntry = (gameId: string, loc: string, ...args: string[]) =>
  `{\n  "${gameId}", // true\n  new MonsterConfig("LOC_MONSTER_${loc}",\n    ` +
  `${[PARTS, ...args].join(',\n    ')}\n  )\n}`;

/** The LOC_MONSTER_ spelling of a roster name: upper case, each run of non-letters → '_'. */
const locName = (name: string) => name.toUpperCase().replace(/[^A-Z]+/g, '_');

// The CSV fixture's 11 large monsters (its 10-monster roster + Safi'jiiva, which the tests
// exclude), as their REAL entries cut verbatim from the SmartHunter fixture. The whole file can't
// be used with this small roster: its other 60 entries match no fixture monster, which the import
// refuses (tested below).
const FIXTURE_GAME_IDS = [
  'em001_00', // Rathian
  'em001_01', // Pink Rathian
  'em001_02', // Gold Rathian
  'em002_00', // Rathalos
  'em032_00', // Tigrex
  'em044_00', // Barroth
  'em101_00', // Great Jagras
  'em103_00', // Nergigante
  'em104_00', // Safi'jiiva
  'em127_00', // Leshen
  'em127_01', // Ancient Leshen
];
const fixtureBlocks = (except: string[] = []) =>
  REAL_ENTRIES.filter((e) => FIXTURE_GAME_IDS.includes(e.gameId) && !except.includes(e.gameId)).map(
    (e) => e.block,
  );

// --- CSV helpers -------------------------------------------------------------------------------

const readCsv = (dir: string, file: string): CsvRow[] =>
  parseCsv(readFileSync(join(dir, `${file}.csv`), 'utf8'), file);

const loadRaw = (dir: string, smartHunter: string): RawMonstersSource => ({
  base: readCsv(dir, 'monster_base'),
  weaknesses: readCsv(dir, 'monster_weaknesses'),
  ailments: readCsv(dir, 'monster_ailments'),
  smartHunter,
});

const fixture = loadRaw(FIXTURES, shFile(fixtureBlocks()));

// Safi'jiiva is in the fixture with base + weakness rows but, as upstream, no ailment row.
const EXCLUDE_SAFI: MonstersSupplement = {
  monsters: [],
  excluded: [{ name: "Safi'jiiva", reason: 'No ailment row (test).' }],
};
const NO_SUPPLEMENT: MonstersSupplement = { monsters: [], excluded: [] };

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

const ailmentColumns = Object.keys(fixture.ailments[0] ?? {}).filter((k) => k !== 'base_name_en');

/** Synthetic rows (only names matter), with a hand-made SmartHunter entry per name by default. */
const synthetic = (
  names: string[],
  smartHunter = shFile(
    names.map((n, i) => shEntry(`em${200 + i}_00`, locName(n), `${1000 + i}f`, CROWN)),
  ),
): RawMonstersSource => ({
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
  smartHunter,
});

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
      sizeCm: 1383.07,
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
      sizeCm: 1754.37,
    };
    expect(named(b, 'Rathian')).toEqual(rathian);
    // Pink Rathian's entry (em001_01) has the same base size as Rathian's.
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
      sizeCm: 1704.22,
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
      sizeCm: 1848.12,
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
      // "549.70f" in the file; its entry ends `549.70f, null, true` (no crown config).
      sizeCm: 549.7,
    };
    expect(named(b, 'Leshen')).toEqual(leshen);
    expect(named(b, 'Ancient Leshen')).toEqual({
      ...leshen,
      id: 'mhw-monster-52',
      name: 'Ancient Leshen',
      variantOf: 'mhw-monster-51',
      sizeCm: 633.81,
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
      sizeCm: 1754.37,
    } satisfies MonsterFacts);
    expect(named(b, 'Tigrex').expansion).toBe('iceborne');
    expect(named(b, 'Tigrex').sizeCm).toBe(1943.2);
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
    expect(jagras.sizeCm).toBe(1109.66);
  });

  it("ignores the ailments 'regional' column (Tigrex has only regional = TRUE)", () => {
    expect(fixture.ailments.find((r) => r.base_name_en === 'Tigrex')?.regional).toBe('TRUE');
    expect(named(build(), 'Tigrex').inflicts).toEqual([]);
  });

  it('stamps title and provenance (pinned commits, licenses) and notes the exclusion', () => {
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
    expect(b.provenance.sizeSource).toEqual({
      source:
        `https://github.com/dragonyue0417/SmartHunter/blob/${SH_COMMIT}/` +
        'SmartHunter/Game/Config/MonsterDataConfig.cs',
      sourceVersion: SH_COMMIT,
      license: 'MIT',
      copyright: 'Copyright (c) 2020 r00telement',
    });
    const excluded = notesOf(b).filter((n) => n.includes("Safi'jiiva"));
    expect(excluded).toHaveLength(1);
    expect(excluded[0]).toMatch(/mhw-monster-140/);
    expect(excluded[0]).toMatch(/No ailment row \(test\)\./);
    expect(notesOf(b).some((n) => n.includes('sizeCm') && n.includes('ANJANATH_FULGUR'))).toBe(
      true,
    );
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
      // Back in the roster, it takes its SmartHunter size (LOC_MONSTER_SAFI_JIIVA).
      sizeCm: 4799.78,
    });
    expect(notesOf(b).some((n) => n.includes("Safi'jiiva") && n.includes('example.invalid'))).toBe(
      true,
    );
  });
});

describe('variantOf: the longest OTHER roster name that ends this one after a space', () => {
  const variantsOf = (names: string[]) =>
    Object.fromEntries(
      build(synthetic(names), NO_SUPPLEMENT).monsters.map((m, _, all) => [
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

describe('sizes: parseSmartHunterSizes (one base size per entry)', () => {
  it("reads either layout: …, size, crown config) or Zorah's …, null, size, null, true)", () => {
    const text = shFile([
      shEntry('em002_00', 'RATHALOS', SOFTEN, '1704.22f', CROWN),
      shEntry('em106_00', 'ZORAH_MAGDAROS', 'null', '25764.59f', 'null', 'true'),
      shEntry('em127_00', 'LESHEN', SOFTEN, '549.70f', 'null', 'true'),
    ]);
    expect(parseSmartHunterSizes(text)).toEqual([
      { gameId: 'em002_00', name: 'RATHALOS', sizeCm: 1704.22 },
      { gameId: 'em106_00', name: 'ZORAH_MAGDAROS', sizeCm: 25764.59 },
      { gameId: 'em127_00', name: 'LESHEN', sizeCm: 549.7 },
    ]);
  });

  it('ignores comments: a commented-out entry, and numbers inside comments', () => {
    const fake = shEntry('em999_00', 'FAKE', '1f', CROWN);
    const text = shFile([
      `/* ${fake}, */ ` +
        shEntry('em002_00', 'RATHALOS', '/* was 1700f */ 1704.22f // not 9f\n', CROWN),
      `// ${fake.replace(/\n/g, ' ')}\n` + shEntry('em001_00', 'RATHIAN', '1754.37f', CROWN),
    ]);
    expect(parseSmartHunterSizes(text)).toEqual([
      { gameId: 'em002_00', name: 'RATHALOS', sizeCm: 1704.22 },
      { gameId: 'em001_00', name: 'RATHIAN', sizeCm: 1754.37 },
    ]);
  });

  it("refuses an entry with no size, even when the next entry has one (it can't borrow it)", () => {
    const text = shFile([
      shEntry('em001_00', 'RATHIAN', CROWN),
      shEntry('em002_00', 'RATHALOS', '1704.22f', CROWN),
    ]);
    expect(() => parseSmartHunterSizes(text)).toThrow(/em001_00.*RATHIAN/);
    // A double literal (no f) is not a size either.
    const double = shFile([shEntry('em002_00', 'RATHALOS', '1704.22', CROWN)]);
    expect(() => parseSmartHunterSizes(double)).toThrow(/RATHALOS/);
  });

  it('refuses two sizes in one entry, as two arguments or one nested in another argument', () => {
    const two = shFile([shEntry('em002_00', 'RATHALOS', '1704.22f', '1704.22f', CROWN)]);
    expect(() => parseSmartHunterSizes(two)).toThrow(/RATHALOS/);
    const nested = shFile([
      shEntry('em002_00', 'RATHALOS', '1704.22f', 'new MonsterCrownConfig(1.5f)'),
    ]);
    expect(() => parseSmartHunterSizes(nested)).toThrow(/RATHALOS/);
  });

  it('refuses a size that is not a MonsterConfig argument of its own, or is not positive', () => {
    for (const args of [
      ['new MonsterCrownConfig(1704.22f)'],
      ['0f', CROWN],
      ['-1704.22f', CROWN],
    ]) {
      const text = shFile([shEntry('em002_00', 'RATHALOS', ...args)]);
      expect(() => parseSmartHunterSizes(text), args.join(', ')).toThrow(/RATHALOS/);
    }
  });

  it('refuses text it cannot read as the Monsters dictionary', () => {
    expect(() => parseSmartHunterSizes('class Nothing {}')).toThrow(/Monsters/);
    const unclosed = shFile([shEntry('em002_00', 'RATHALOS', '1704.22f', CROWN)]).replace('};', '');
    expect(() => parseSmartHunterSizes(unclosed)).toThrow(/closed|unbalanced/);
    const badKey = shFile([shEntry('rathalos', 'RATHALOS', '1704.22f', CROWN)]);
    expect(() => parseSmartHunterSizes(badKey)).toThrow(/rathalos/);
    const badName = shFile(['{ "em002_00", new MonsterConfig("RATHALOS", 1704.22f, null, true) }']);
    expect(() => parseSmartHunterSizes(badName)).toThrow(/LOC_MONSTER_/);
    const twice = shFile([
      shEntry('em002_00', 'RATHALOS', '1704.22f', CROWN),
      shEntry('em002_00', 'RATHIAN', '1754.37f', CROWN),
    ]);
    expect(() => parseSmartHunterSizes(twice)).toThrow(/em002_00/);
  });
});

describe('sizes: matching SmartHunter entries to the roster', () => {
  it('matches by letters only, case-insensitively, plus the three explicit aliases', () => {
    const names = [
      "Safi'jiiva",
      'Kulu-Ya-Ku',
      'Anjanath',
      'Fulgur Anjanath',
      'Pukei-Pukei',
      'Coral Pukei-Pukei',
      'Paolumu',
      'Nightshade Paolumu',
    ];
    const text = shFile([
      shEntry('em104_00', 'SAFI_JIIVA', '4799.78f', CROWN),
      shEntry('em107_00', 'KULU_YA_KU', '901.24f', CROWN),
      shEntry('em100_00', 'ANJANATH', '1646.46f', CROWN),
      shEntry('em100_01', 'ANJANATH_FULGUR', '1600f', CROWN),
      shEntry('em102_00', 'PUKEI_PUKEI', '1102.45f', CROWN),
      shEntry('em102_01', 'PUKEI_PUKEI_CORAL', '1100f', CROWN),
      shEntry('em110_00', 'PAOLUMU', '1143.36f', CROWN),
      shEntry('em110_01', 'PAOLUMU_NIGHTSHADE', '1140f', CROWN),
    ]);
    const sizes = build(synthetic(names, text), NO_SUPPLEMENT).monsters.map((m) => [
      m.name,
      m.sizeCm,
    ]);
    expect(Object.fromEntries(sizes)).toEqual({
      "Safi'jiiva": 4799.78,
      'Kulu-Ya-Ku': 901.24,
      Anjanath: 1646.46,
      'Fulgur Anjanath': 1600,
      'Pukei-Pukei': 1102.45,
      'Coral Pukei-Pukei': 1100,
      Paolumu: 1143.36,
      'Nightshade Paolumu': 1140,
    });
  });

  it('refuses an entry that matches no roster or excluded monster (a rename cannot drop data)', () => {
    const extra = shFile([...fixtureBlocks(), shEntry('em999_00', 'RATHALOS_PRIME', '1f', CROWN)]);
    expect(() => build({ ...fixture, smartHunter: extra })).toThrow(/RATHALOS_PRIME/);
    // The whole real file against this small roster: Azure Rathalos (em002_01) etc. are in no
    // fixture CSV, so they match nothing.
    expect(() => build({ ...fixture, smartHunter: realSmartHunter })).toThrow(/AZURE_RATHALOS/);
  });

  it('refuses a roster monster with no entry, or with two', () => {
    const noRathalos = shFile(fixtureBlocks(['em002_00']));
    expect(() => build({ ...fixture, smartHunter: noRathalos })).toThrow(/Rathalos/);
    const twice = shFile([...fixtureBlocks(), shEntry('em002_09', 'RATHALOS', '1f', CROWN)]);
    expect(() => build({ ...fixture, smartHunter: twice })).toThrow(/Rathalos/);
    // An alias and a letters match for the same monster are two entries too.
    const both = shFile([
      shEntry('em100_01', 'ANJANATH_FULGUR', '1646.46f', CROWN),
      shEntry('em100_09', 'FULGUR_ANJANATH', '1f', CROWN),
    ]);
    expect(() => build(synthetic(['Fulgur Anjanath'], both), NO_SUPPLEMENT)).toThrow(
      /Fulgur Anjanath/,
    );
  });

  it("an excluded monster's entry is allowed but not needed", () => {
    expect(fixtureBlocks()).toHaveLength(11);
    expect(build().monsters.some((m) => m.name === "Safi'jiiva")).toBe(false);
    const withoutSafi = shFile(fixtureBlocks(['em104_00']));
    expect(build({ ...fixture, smartHunter: withoutSafi })).toEqual(build());
  });
});

describe('buildMonstersBundle refuses input it cannot represent faithfully', () => {
  const tryBuild =
    (raw: Partial<RawMonstersSource>, supplement = EXCLUDE_SAFI) =>
    () =>
      build({ ...fixture, ...raw }, supplement);

  it('a large monster with no ailment data that is neither supplied nor excluded', () => {
    expect(tryBuild({}, NO_SUPPLEMENT)).toThrow(/Safi'jiiva/);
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
    ['a missing size', (m) => delete m.sizeCm],
    ['a zero size', (m) => (m.sizeCm = 0)],
    ['a negative size', (m) => (m.sizeCm = -1704.22)],
    ['a size as a string', (m) => (m.sizeCm = '1704.22')],
    ['a null size', (m) => (m.sizeCm = null)],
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

  it('requires exactly the fields the import writes (monster facts and size provenance)', () => {
    const b = build();
    const monster = monstersSchema.definitions.monster;
    expect(monster.additionalProperties).toBe(false);
    expect([...monster.required].sort()).toEqual(Object.keys(b.monsters[0]!).sort());
    expect(Object.keys(monster.properties).sort()).toEqual(Object.keys(b.monsters[0]!).sort());
    const sizeSource = monstersSchema.properties.provenance.properties.sizeSource;
    expect(sizeSource.additionalProperties).toBe(false);
    expect([...sizeSource.required].sort()).toEqual(Object.keys(b.provenance.sizeSource).sort());
    expect(monstersSchema.properties.provenance.required).toContain('sizeSource');
  });

  it('rejects a bundle without provenance license, with an extra top-level key, or no monsters', () => {
    const noLicense = structuredClone(build()) as unknown as { provenance: { license?: string } };
    delete noLicense.provenance.license;
    expect(validateMonstersBundle(noLicense).valid).toBe(false);
    expect(validateMonstersBundle({ ...build(), extra: 1 }).valid).toBe(false);
    expect(validateMonstersBundle({ ...build(), monsters: [] }).valid).toBe(false);
  });

  it('rejects size provenance that is missing, incomplete, empty or has extra fields', () => {
    const withSizeSource = (patch: (s: Record<string, unknown> | undefined) => unknown) => {
      const b = structuredClone(build()) as unknown as {
        provenance: { sizeSource?: Record<string, unknown> };
      };
      const out = patch(b.provenance.sizeSource);
      if (out === 'delete') delete b.provenance.sizeSource;
      return validateMonstersBundle(b).valid;
    };
    expect(withSizeSource(() => 'delete')).toBe(false);
    expect(withSizeSource((s) => delete s!.copyright)).toBe(false);
    expect(withSizeSource((s) => (s!.license = ''))).toBe(false);
    expect(withSizeSource((s) => (s!.url = 'https://example.invalid'))).toBe(false);
    expect(withSizeSource(() => undefined)).toBe(true);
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

  it('flags a size that is missing, zero, negative or not finite', () => {
    for (const bad of [undefined, null, 0, -1, Number.NaN, Number.POSITIVE_INFINITY, '1704.22']) {
      const b = mutated((ms) =>
        ms.map((m) => (m.name === 'Rathalos' ? { ...m, sizeCm: bad as number } : m)),
      );
      expect(checkMonstersIntegrity(b).join('\n'), String(bad)).toMatch(/Rathalos.*size/);
    }
  });

  it('with the raw rows: flags a large monster silently dropped, or an excluded one present', () => {
    const dropped = mutated((ms) => ms.filter((m) => m.name !== 'Rathalos'));
    expect(checkMonstersIntegrity(dropped, fixture, EXCLUDE_SAFI).join('\n')).toMatch(/Rathalos/);
    expect(checkMonstersIntegrity(build(), fixture, NO_SUPPLEMENT).join('\n')).toMatch(
      /Safi'jiiva/,
    );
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
  const upstream = loadRaw(UPSTREAM, realSmartHunter);
  const supplement = supplementJson as unknown as MonstersSupplement;
  const large = upstream.base.filter((r) => r.size === 'large');

  // sha256 of the three files at the pinned commit, so the offline copies can't drift.
  const UPSTREAM_SHA256: Record<string, string> = {
    monster_base: '92e56bc81738e5998b4b67e89292e428562b41bec0e50c61c6f8665ca62d57e7',
    monster_weaknesses: '72601f1d02e153f916b368853caa67719a42e3ee7633446fb71b78868f9e381a',
    monster_ailments: 'a433cfd550f56c59987f37a54055964cbe2cf7a91114b716dafa799a6a549f41',
  };
  // dragonyue0417/SmartHunter@e8f5003: SmartHunter/Game/Config/MonsterDataConfig.cs and LICENSE.txt.
  const SMARTHUNTER_SHA256: Record<string, string> = {
    'MonsterDataConfig.cs': '67b6aed1386d48e350691aaa9e5228a656daaba103faf97b211f6cedcd762c7f',
    'LICENSE.txt': '88eb0face74a10c85310421bb5a5ff8ed36eec9d622111159325d488430b92b7',
  };

  // Sizes re-derived here: each roster name in LOC_MONSTER_ spelling (or its alias), looked up
  // in the entries read line by line above.
  const LOC_ALIAS: Record<string, string> = {
    'Fulgur Anjanath': 'ANJANATH_FULGUR',
    'Coral Pukei-Pukei': 'PUKEI_PUKEI_CORAL',
    'Nightshade Paolumu': 'PAOLUMU_NIGHTSHADE',
  };
  const locOf = (name: string) => LOC_ALIAS[name] ?? locName(name);
  const entryByLoc = new Map(REAL_ENTRIES.map((e) => [e.loc, e]));
  const sizeOf = (name: string) => entryByLoc.get(locOf(name))?.sizeCm;

  it('the committed upstream CSVs are the pinned-commit files, byte for byte', () => {
    for (const [file, sha] of Object.entries(UPSTREAM_SHA256)) {
      const bytes = readFileSync(join(UPSTREAM, `${file}.csv`));
      expect(createHash('sha256').update(bytes).digest('hex'), file).toBe(sha);
    }
  });

  it('the committed SmartHunter files are the pinned-commit files, byte for byte', () => {
    for (const [file, sha] of Object.entries(SMARTHUNTER_SHA256)) {
      const bytes = readFileSync(join(SMARTHUNTER, file));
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

  it("stamps the size source: SmartHunter's pinned commit, MIT, and its LICENSE's copyright", () => {
    const { sizeSource } = shipped.provenance;
    expect(sizeSource.sourceVersion).toBe(SH_COMMIT);
    expect(sizeSource.source).toBe(
      `https://github.com/dragonyue0417/SmartHunter/blob/${SH_COMMIT}/` +
        'SmartHunter/Game/Config/MonsterDataConfig.cs',
    );
    expect(sizeSource.license).toBe('MIT');
    const license = readFileSync(join(SMARTHUNTER, 'LICENSE.txt'), 'utf8').split(/\r?\n/);
    expect(license[0]).toBe('MIT License');
    expect(license).toContain(sizeSource.copyright);
    expect(sizeSource.copyright).toBe('Copyright (c) 2020 r00telement');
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

  it('known base sizes in cm (checked by hand against MonsterDataConfig.cs)', () => {
    const KNOWN: Record<string, number> = {
      Rathalos: 1704.22, // em002_00
      Kirin: 536.26, // em011_00
      'Zorah Magdaros': 25764.59, // em106_00, the "…, null, size, null, true)" layout
      'Ancient Leshen': 633.81, // em127_01 (549.70 in the original r00telement repo)
      Fatalis: 4137.17, // em013_00
      Alatreon: 2474.69, // em050_00
      'Frostfang Barioth': 2098.3, // em042_05
      'Coral Pukei-Pukei': 1102.45, // em102_01, LOC_MONSTER_PUKEI_PUKEI_CORAL
      'Nightshade Paolumu': 1143.36, // em110_01, LOC_MONSTER_PAOLUMU_NIGHTSHADE
      'Fulgur Anjanath': 1646.46, // em100_01, LOC_MONSTER_ANJANATH_FULGUR
    };
    for (const [name, size] of Object.entries(KNOWN)) {
      expect(named(shipped, name).sizeCm, name).toBe(size);
    }
  });

  it('every size equals its SmartHunter entry, re-read line by line (71 = 68 + the 3 excluded)', () => {
    expect(REAL_ENTRIES).toHaveLength(71);
    expect(entryByLoc.size).toBe(71);
    expect(new Set(REAL_ENTRIES.map((e) => e.gameId)).size).toBe(71);
    for (const m of shipped.monsters) {
      expect(sizeOf(m.name), m.name).toBeDefined();
      expect(m.sizeCm, m.name).toBe(sizeOf(m.name));
    }
    const used = new Set(shipped.monsters.map((m) => locOf(m.name)));
    expect(used.size).toBe(68);
    const leftOver = REAL_ENTRIES.filter((e) => !used.has(e.loc)).map((e) => e.loc);
    expect(leftOver.sort()).toEqual(supplement.excluded.map((x) => locOf(x.name)).sort());
    expect(leftOver).toEqual(['FURIOUS_RAJANG', 'RAGING_BRACHYDIOS', 'SAFI_JIIVA']);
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
        sizeCm: sizeOf(m.name) ?? Number.NaN,
      };
      expect(m, m.name).toEqual(expected);
    }
  });

  it('rebuilding from the committed upstream CSVs and SmartHunter file reproduces the shipped bundle exactly', () => {
    const rebuilt = buildMonstersBundle(upstream, shipped.provenance.importedAt, supplement);
    expect(rebuilt).toEqual(shipped);
  });
});
