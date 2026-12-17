import Ajv from 'ajv';
import {
  AILMENTS,
  ELEMENTS,
  MONSTER_TYPES,
  STATUSES,
  type Ailment,
  type MonsterFacts,
  type MonstersBundle,
  type MonsterType,
  type Stars,
  type Strength,
} from '../../lib/domain/guess/types';
import { parseCsv, type CsvRow } from './csv';
import { slug } from './slug';
import schema from '../../data/schema/monsters.schema.json';

/**
 * Offline import for Guess the Monster (Feature 004, T005/T006).
 *
 * Fetches the large-monster CSVs from MHWorldData (same pinned commit as the gear and planner
 * bundles) and turns each large monster into the `MonsterFacts` the game answers from. The data
 * contract is plan.md "Data contract: monsters.json". Parsing is strict: a cell the contract
 * cannot represent (an empty star count, an unknown roar strength, an unknown ailment column)
 * fails the import rather than being guessed at.
 *
 * Three large monsters have no monster_ailments.csv row upstream. Their ailment fields may come
 * only from `monsters-supplement.json` (each entry cited); otherwise the supplement must list them
 * as excluded, and the bundle's provenance notes say so.
 *
 * MHWorldData has no measurements, so `sizeCm` comes from a second pinned source: the base sizes
 * in SmartHunter's `MonsterDataConfig.cs` (plan.md "Sizes"), stamped in `provenance.sizeSource`.
 *
 * `buildMonstersBundle` is pure (raw CSV rows + SmartHunter text + supplement → bundle), so tests
 * run it against fixtures without the network; `fetchMonstersSource` holds the only network calls.
 */

const UPSTREAM_COMMIT = 'be7362213d7d1e30b794e3b58d3f87712035658d';
const RAW_BASE = `https://raw.githubusercontent.com/gatheringhallstudios/MHWorldData/${UPSTREAM_COMMIT}/source_data`;

const SIZE_COMMIT = 'e8f5003cb9a310b2dec3bc90f1b9073be50fa223';
const SIZE_FILE = 'SmartHunter/Game/Config/MonsterDataConfig.cs';
const SIZE_RAW_URL = `https://raw.githubusercontent.com/dragonyue0417/SmartHunter/${SIZE_COMMIT}/${SIZE_FILE}`;
const SIZE_SOURCE: MonstersBundle['provenance']['sizeSource'] = {
  source: `https://github.com/dragonyue0417/SmartHunter/blob/${SIZE_COMMIT}/${SIZE_FILE}`,
  sourceVersion: SIZE_COMMIT,
  license: 'MIT',
  // The copyright line of the repo's LICENSE.txt at the same commit (MIT asks to keep it).
  copyright: 'Copyright (c) 2020 r00telement',
};

// --- Source shapes --------------------------------------------------------------

export interface RawMonstersSource {
  base: CsvRow[];
  weaknesses: CsvRow[];
  ailments: CsvRow[];
  /** SmartHunter's MonsterDataConfig.cs at SIZE_COMMIT, as text: the monsters' base sizes. */
  smartHunter: string;
}

type CsvKey = Exclude<keyof RawMonstersSource, 'smartHunter'>;

const FILES: Record<CsvKey, string> = {
  base: 'monsters/monster_base.csv',
  weaknesses: 'monsters/monster_weaknesses.csv',
  ailments: 'monsters/monster_ailments.csv',
};

/** Hand-filled ailment fields for a monster with no monster_ailments.csv row. */
export interface MonsterSupplementEntry {
  name: string;
  inflicts: Ailment[];
  roar: Strength;
  wind: Strength;
  tremor: Strength;
  /** http(s) URLs the values were taken from; at least one. */
  sources: string[];
  note?: string;
}

export interface MonsterExclusion {
  name: string;
  reason: string;
}

/** `data/<title>/<version>/monsters-supplement.json` (other keys there are documentation). */
export interface MonstersSupplement {
  monsters: MonsterSupplementEntry[];
  excluded: MonsterExclusion[];
}

/** The bundle as written: the contract plus provenance notes (allowed by the schema). */
export interface ImportedMonstersBundle extends MonstersBundle {
  provenance: MonstersBundle['provenance'] & { notes: string[] };
}

async function getText(url: string): Promise<string> {
  // A generic User-Agent: no personal or project details.
  const res = await fetch(url, { headers: { 'User-Agent': 'data-import' } });
  if (!res.ok) throw new Error(`GET ${url} → ${res.status} ${res.statusText}`);
  return res.text();
}

async function getCsv(base: string, path: string): Promise<CsvRow[]> {
  return parseCsv(await getText(`${base}/${path}`), path);
}

export async function fetchMonstersSource(
  base: string = RAW_BASE,
  sizeUrl: string = SIZE_RAW_URL,
): Promise<RawMonstersSource> {
  const entries = Object.entries(FILES) as [CsvKey, string][];
  const [loaded, smartHunter] = await Promise.all([
    Promise.all(entries.map(([, p]) => getCsv(base, p))),
    getText(sizeUrl),
  ]);
  const csvs = Object.fromEntries(entries.map(([k], i) => [k, loaded[i]])) as Record<
    CsvKey,
    CsvRow[]
  >;
  return { ...csvs, smartHunter };
}

// --- Strict cell parsing --------------------------------------------------------

const monsterId = (baseId: string) => `mhw-monster-${baseId}`;

const STRENGTH_CELLS: Record<string, Strength> = {
  '': 'none',
  small: 'small',
  large: 'large',
  extreme: 'extreme',
};
const STRENGTHS = new Set<string>(['none', 'small', 'large', 'extreme']);

function strengthCell(cell: string | undefined, where: string): Strength {
  const s = cell === undefined ? undefined : STRENGTH_CELLS[cell];
  if (!s) throw new Error(`${where}: "${cell}" is not small/large/extreme/empty`);
  return s;
}

/** Upstream booleans are `TRUE` or an empty cell; anything else is not understood. */
function flagCell(cell: string | undefined, where: string): boolean {
  if (cell === 'TRUE') return true;
  if (cell === '') return false;
  throw new Error(`${where}: "${cell}" is not TRUE/empty`);
}

function starsCell(cell: string | undefined, where: string): Stars {
  if (cell === undefined || !/^[0-3]$/.test(cell)) {
    throw new Error(`${where}: "${cell}" is not a 0-3 star count`);
  }
  return Number(cell) as Stars;
}

/** CSV column → Ailment (`defense_down` → `defense-down`; the rest are spelled the same). */
const AILMENT_COLUMN = new Map<string, Ailment>(AILMENTS.map((a) => [a.replace('-', '_'), a]));
/** Columns that are not ailments; `regional` is skipped because its meaning is undocumented. */
const NON_AILMENT_COLUMNS = new Set(['base_name_en', 'roar', 'wind', 'tremor', 'regional']);

interface AilmentFacts {
  inflicts: Ailment[];
  roar: Strength;
  wind: Strength;
  tremor: Strength;
}

function ailmentsFromRow(row: CsvRow, name: string): AilmentFacts {
  const where = `monster_ailments.csv "${name}"`;
  for (const col of Object.keys(row)) {
    if (!NON_AILMENT_COLUMNS.has(col) && !AILMENT_COLUMN.has(col)) {
      throw new Error(`${where}: unknown column "${col}"`);
    }
  }
  return {
    inflicts: AILMENTS.filter((a) => flagCell(row[a.replace('-', '_')], `${where} ${a}`)),
    roar: strengthCell(row.roar, `${where} roar`),
    wind: strengthCell(row.wind, `${where} wind`),
    tremor: strengthCell(row.tremor, `${where} tremor`),
  };
}

function ailmentsFromSupplement(e: MonsterSupplementEntry): AilmentFacts {
  const where = `monsters-supplement.json "${e.name}"`;
  if (!Array.isArray(e.sources) || e.sources.length === 0) {
    throw new Error(`${where}: needs at least one source URL`);
  }
  for (const s of e.sources) {
    if (typeof s !== 'string' || !/^https?:\/\/\S+$/.test(s)) {
      throw new Error(`${where}: source "${s}" is not an http(s) URL`);
    }
  }
  if (!Array.isArray(e.inflicts)) throw new Error(`${where}: inflicts must be a list`);
  for (const a of e.inflicts) {
    if (!AILMENTS.includes(a)) throw new Error(`${where}: unknown ailment "${a}"`);
  }
  for (const k of ['roar', 'wind', 'tremor'] as const) {
    if (!STRENGTHS.has(e[k])) throw new Error(`${where}: ${k} "${e[k]}" is not a strength`);
  }
  return {
    // Canonical order, like rows from the CSV.
    inflicts: AILMENTS.filter((a) => e.inflicts.includes(a)),
    roar: e.roar,
    wind: e.wind,
    tremor: e.tremor,
  };
}

/** Index rows by a name column, refusing duplicates and names that are not large monsters. */
function indexByName(
  rows: CsvRow[],
  column: string,
  file: string,
  roster: Set<string>,
): Map<string, CsvRow> {
  const out = new Map<string, CsvRow>();
  for (const row of rows) {
    const name = row[column] ?? '';
    if (!roster.has(name)) throw new Error(`${file}: row for "${name}", which is no large monster`);
    if (out.has(name)) throw new Error(`${file}: more than one row for "${name}"`);
    out.set(name, row);
  }
  return out;
}

/** The longest OTHER roster name that ends this one after a space (Pink Rathian → Rathian). */
function variantOf(name: string, roster: { id: string; name: string }[]): string | null {
  let best: { id: string; name: string } | null = null;
  for (const other of roster) {
    if (other.name === name || !name.endsWith(` ${other.name}`)) continue;
    if (!best || other.name.length > best.name.length) best = other;
  }
  return best?.id ?? null;
}

// --- Sizes: SmartHunter's MonsterDataConfig.cs -----------------------------------

/** One entry of SmartHunter's `Monsters` dictionary. */
export interface SmartHunterSize {
  /** The game's id, e.g. `em002_00`. */
  gameId: string;
  /** The `LOC_MONSTER_` name without that prefix, e.g. `RATHALOS`. */
  name: string;
  /** Base size in cm (the `<number>f` argument). */
  sizeCm: number;
}

const SIZE_FILE_NAME = 'MonsterDataConfig.cs';
const STRING_LITERAL = /"(?:[^"\\\n]|\\.)*"/y;
const CLOSER: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
const MONSTERS_DICT =
  /\bMonsters\s*=\s*new\s+Dictionary\s*<\s*string\s*,\s*MonsterConfig\s*>\s*\(\s*\)\s*\{/g;
/** A C# float literal standing on its own (not part of a name or a longer number). */
const FLOAT_LITERAL = /(?<![\w.])-?\d+(?:\.\d+)?f(?![\w.])/g;
const SIZE_ARGUMENT = /^-?\d+(?:\.\d+)?f$/;

/** Comments → a space; string literals are kept whole, so `//` inside one is not a comment. */
const stripComments = (src: string) =>
  src.replace(/"(?:[^"\\\n]|\\.)*"|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m) =>
    m.startsWith('"') ? m : ' ',
  );

/** Index of the last character of the string literal starting at `at`. */
function stringEnd(src: string, at: number, where: string): number {
  STRING_LITERAL.lastIndex = at;
  if (!STRING_LITERAL.test(src)) throw new Error(`${where}: unterminated string`);
  return STRING_LITERAL.lastIndex - 1;
}

/** Index of the bracket closing the one at `open` (strings skipped; bracket kinds must pair). */
function closing(src: string, open: number, where: string): number {
  const stack: string[] = [];
  for (let i = open; i < src.length; i++) {
    const c = src[i]!;
    const close = CLOSER[c];
    if (c === '"') i = stringEnd(src, i, where);
    else if (close) stack.push(close);
    else if (c === ')' || c === ']' || c === '}') {
      if (stack.pop() !== c) throw new Error(`${where}: unbalanced "${c}"`);
      if (stack.length === 0) return i;
    }
  }
  throw new Error(`${where}: "${src[open]}" is never closed`);
}

/** Split at the commas that are outside every bracket and string. */
function splitTopLevel(src: string, where: string): string[] {
  const parts: string[] = [];
  let start = 0;
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (c === '"') i = stringEnd(src, i, where);
    else if (CLOSER[c]) i = closing(src, i, where);
    else if (c === ')' || c === ']' || c === '}') throw new Error(`${where}: unbalanced "${c}"`);
    else if (c === ',') {
      parts.push(src.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(src.slice(start).trim());
  return parts;
}

/**
 * The base size of every entry in SmartHunter's `Monsters` dictionary. Comments are removed, the
 * dictionary is split into its `{ "emNNN_NN", new MonsterConfig("LOC_MONSTER_…", …) }` entries
 * first (so one entry cannot run into the next), and each entry must hold exactly one float
 * literal, standing as a MonsterConfig argument of its own: its base size, e.g. `1704.22f` (after
 * the parts arrays, before the crown config; Zorah Magdaros: `null, 25764.59f, null, true`).
 * Anything else fails the import.
 */
export function parseSmartHunterSizes(text: string): SmartHunterSize[] {
  const file = SIZE_FILE_NAME;
  const src = stripComments(text);
  const heads = [...src.matchAll(MONSTERS_DICT)];
  const head = heads[0];
  if (heads.length !== 1 || !head) {
    throw new Error(
      `${file}: expected one "Monsters = new Dictionary<string, MonsterConfig>() {", ` +
        `found ${heads.length}`,
    );
  }
  const open = head.index + head[0].length - 1;
  const items = splitTopLevel(src.slice(open + 1, closing(src, open, file)), file);
  if (items.at(-1) === '') items.pop(); // C# allows a trailing comma

  const seen = new Set<string>();
  return items.map((item, n): SmartHunterSize => {
    const at = `${file} entry ${n + 1}`;
    if (!item.startsWith('{') || closing(item, 0, at) !== item.length - 1) {
      throw new Error(`${at}: not a { key, value } pair: "${item.slice(0, 60)}"`);
    }
    const [key = '', value = '', ...rest] = splitTopLevel(item.slice(1, -1), at);
    const gameId = /^"(em\d{3}_\d{2})"$/.exec(key)?.[1];
    if (!gameId) throw new Error(`${at}: key ${key} is not an "emNNN_NN" game id`);
    const where = `${file} ${gameId}`;
    if (seen.has(gameId)) throw new Error(`${where}: listed twice`);
    seen.add(gameId);

    const ctor = /^new\s+MonsterConfig\s*\(/.exec(value);
    if (rest.length || !ctor || closing(value, ctor[0].length - 1, where) !== value.length - 1) {
      throw new Error(`${where}: the value is not one "new MonsterConfig(…)"`);
    }
    const args = splitTopLevel(value.slice(ctor[0].length, -1), where);
    const name = /^"LOC_MONSTER_(\w+)"$/.exec(args[0] ?? '')?.[1];
    if (!name) {
      throw new Error(`${where}: first argument ${args[0]} is not a "LOC_MONSTER_…" name`);
    }

    const label = `${where} (LOC_MONSTER_${name})`;
    const floats = value.replace(/"(?:[^"\\\n]|\\.)*"/g, '""').match(FLOAT_LITERAL) ?? [];
    const sizes = args.filter((a) => SIZE_ARGUMENT.test(a));
    if (floats.length !== 1 || sizes.length !== 1) {
      throw new Error(
        `${label}: expected exactly one standalone <number>f base size, found ` +
          (floats.length ? floats.join(', ') : 'none') +
          (floats.length === 1 ? ' (not a MonsterConfig argument of its own)' : ''),
      );
    }
    const sizeCm = Number(sizes[0]!.slice(0, -1));
    if (!Number.isFinite(sizeCm) || sizeCm <= 0) {
      throw new Error(`${label}: base size ${sizes[0]} is not a positive number`);
    }
    return { gameId, name, sizeCm };
  });
}

/** LOC_MONSTER_ names whose letters differ from the MHWorldData name (plan.md "Sizes"). */
const SIZE_ALIASES: Record<string, string> = {
  ANJANATH_FULGUR: 'Fulgur Anjanath',
  PUKEI_PUKEI_CORAL: 'Coral Pukei-Pukei',
  PAOLUMU_NIGHTSHADE: 'Nightshade Paolumu',
};

const letters = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');

/**
 * Base size by roster name. An entry matches a monster when their letters are equal
 * (case-insensitive; an alias stands in for the LOC name). Every entry must match exactly one
 * roster or excluded monster (so a renamed monster can't silently lose its size), and no roster
 * monster may match two entries. Roster monsters with no entry are refused by the caller.
 */
function sizesByName(text: string, roster: string[], excluded: string[]): Map<string, number> {
  const sizes = new Map<string, SmartHunterSize>();
  for (const e of parseSmartHunterSizes(text)) {
    const key = letters(SIZE_ALIASES[e.name] ?? e.name);
    const inRoster = roster.filter((n) => letters(n) === key);
    const matches = [...inRoster, ...excluded.filter((n) => letters(n) === key)];
    const entry = `${SIZE_FILE_NAME} ${e.gameId} LOC_MONSTER_${e.name}`;
    if (matches.length !== 1) {
      throw new Error(
        matches.length === 0
          ? `${entry} matches no roster or excluded monster (renamed? add it to SIZE_ALIASES)`
          : `${entry} matches more than one monster: ${matches.join(', ')}`,
      );
    }
    const name = inRoster[0];
    if (name === undefined) continue; // an excluded monster: its size is not needed
    const prev = sizes.get(name);
    if (prev) {
      throw new Error(
        `"${name}" matches two ${SIZE_FILE_NAME} entries: ${prev.gameId} LOC_MONSTER_${prev.name} ` +
          `and ${e.gameId} LOC_MONSTER_${e.name}`,
      );
    }
    sizes.set(name, e);
  }
  return new Map([...sizes].map(([name, e]) => [name, e.sizeCm]));
}

// --- Transform ------------------------------------------------------------------

function transform(
  raw: RawMonstersSource,
  supplement: MonstersSupplement,
): { monsters: MonsterFacts[]; notes: string[] } {
  const large = raw.base.filter((r) => r.size === 'large');
  const largeNames = new Set(large.map((r) => r.name_en ?? ''));

  for (const r of raw.weaknesses) {
    if (!largeNames.has(r.name_en ?? '')) {
      throw new Error(`monster_weaknesses.csv: row for "${r.name_en}", which is no large monster`);
    }
    if (r.form !== 'normal' && r.form !== 'alt') {
      throw new Error(`monster_weaknesses.csv "${r.name_en}": unknown form "${r.form}"`);
    }
  }
  const normal = indexByName(
    raw.weaknesses.filter((r) => r.form === 'normal'),
    'name_en',
    'monster_weaknesses.csv (form=normal)',
    largeNames,
  );
  const ailmentRows = indexByName(raw.ailments, 'base_name_en', 'monster_ailments.csv', largeNames);

  // Supplement: every name must be a large monster with no ailment row, listed once.
  const supplied = new Map<string, MonsterSupplementEntry>();
  const excluded = new Map<string, MonsterExclusion>();
  for (const e of supplement.monsters) {
    if (!largeNames.has(e.name)) {
      throw new Error(`monsters-supplement.json: "${e.name}" is no large monster`);
    }
    if (ailmentRows.has(e.name)) {
      throw new Error(
        `monsters-supplement.json: "${e.name}" already has a monster_ailments.csv row`,
      );
    }
    if (supplied.has(e.name)) throw new Error(`monsters-supplement.json: "${e.name}" listed twice`);
    supplied.set(e.name, e);
  }
  for (const x of supplement.excluded) {
    if (!largeNames.has(x.name)) {
      throw new Error(`monsters-supplement.json: excluded "${x.name}" is no large monster`);
    }
    if (supplied.has(x.name) || excluded.has(x.name)) {
      throw new Error(`monsters-supplement.json: "${x.name}" is listed more than once`);
    }
    if (typeof x.reason !== 'string' || !x.reason.trim()) {
      throw new Error(`monsters-supplement.json: excluded "${x.name}" needs a reason`);
    }
    excluded.set(x.name, x);
  }

  const sorted = [...large].sort((a, b) => Number(a.id) - Number(b.id));
  const kept = sorted.filter((r) => !excluded.has(r.name_en ?? ''));
  const roster = kept.map((r) => ({ id: monsterId(r.id ?? ''), name: r.name_en ?? '' }));
  const sizes = sizesByName(
    raw.smartHunter,
    roster.map((r) => r.name),
    [...excluded.keys()],
  );

  const monsters = kept.map((row): MonsterFacts => {
    const name = row.name_en ?? '';
    const where = `monster_base.csv "${name}"`;
    if (!name) throw new Error(`monster_base.csv: large monster id ${row.id} has no name`);
    const sizeCm = sizes.get(name);
    if (sizeCm === undefined) {
      throw new Error(`"${name}" has no ${SIZE_FILE_NAME} entry, so no base size`);
    }
    if (!/^[0-9]+$/.test(row.id ?? '')) throw new Error(`${where}: id "${row.id}" is not numeric`);
    const type = slug(row.ecology_en ?? '') as MonsterType;
    if (!MONSTER_TYPES.includes(type)) {
      throw new Error(`${where}: ecology "${row.ecology_en}" is not a known monster type`);
    }

    const w = normal.get(name);
    if (!w) throw new Error(`monster_weaknesses.csv: no normal-form row for "${name}"`);
    const ww = `monster_weaknesses.csv "${name}"`;
    const weakness = Object.fromEntries(
      ELEMENTS.map((e) => [e, starsCell(w[e], `${ww} ${e}`)]),
    ) as MonsterFacts['weakness'];
    const statusWeakness = Object.fromEntries(
      STATUSES.map((s) => [s, starsCell(w[s], `${ww} ${s}`)]),
    ) as MonsterFacts['statusWeakness'];

    const ailRow = ailmentRows.get(name);
    const entry = supplied.get(name);
    let ailments: AilmentFacts;
    if (ailRow) ailments = ailmentsFromRow(ailRow, name);
    else if (entry) ailments = ailmentsFromSupplement(entry);
    else {
      throw new Error(
        `"${name}" has no monster_ailments.csv row: add a cited entry to, or exclude it in, ` +
          'monsters-supplement.json',
      );
    }

    return {
      id: monsterId(row.id ?? ''),
      name,
      type,
      expansion: Number(row.id) >= 100 ? 'iceborne' : 'base',
      weakness,
      statusWeakness,
      inflicts: ailments.inflicts,
      roar: ailments.roar,
      wind: ailments.wind,
      tremor: ailments.tremor,
      traps: {
        pitfall: flagCell(row.pitfall_trap, `${where} pitfall_trap`),
        shock: flagCell(row.shock_trap, `${where} shock_trap`),
      },
      variantOf: variantOf(name, roster),
      sizeCm,
    };
  });

  const notes = [
    "Element and status weaknesses use each monster's form=normal row of " +
      'monster_weaknesses.csv; alternate-form rows are ignored.',
    "monster_ailments.csv's `regional` column is not imported (its meaning is undocumented upstream).",
    'variantOf is derived from names, not from the source: the longest other roster name that ' +
      "ends this monster's name after a space.",
    `sizeCm is the game's base size (scale 1.0) from SmartHunter's ${SIZE_FILE_NAME} ` +
      '(see sizeSource), matched on the LOC_MONSTER_ name by letters only, case-insensitive, ' +
      'with the aliases ' +
      Object.entries(SIZE_ALIASES)
        .map(([loc, name]) => `${loc} → ${name}`)
        .join(', ') +
      '.',
    ...sorted.flatMap((r) => {
      const e = supplied.get(r.name_en ?? '');
      return e
        ? [
            `Supplemented from monsters-supplement.json: ${e.name} (${monsterId(r.id ?? '')}) ` +
              `inflicts/roar/wind/tremor, from ${e.sources.join(', ')}.`,
          ]
        : [];
    }),
    ...sorted.flatMap((r) => {
      const x = excluded.get(r.name_en ?? '');
      return x
        ? [`Excluded from the roster: ${x.name} (${monsterId(r.id ?? '')}). ${x.reason}`]
        : [];
    }),
  ];

  return { monsters, notes };
}

export function dataVersionFor(commit: string = UPSTREAM_COMMIT): string {
  return `mhwd-${commit.slice(0, 7)}`;
}

export function buildMonstersBundle(
  raw: RawMonstersSource,
  importedAt: string,
  supplement: MonstersSupplement,
): ImportedMonstersBundle {
  const { monsters, notes } = transform(raw, supplement);
  return {
    title: { id: 'mh-world', name: 'Monster Hunter: World', dataVersion: dataVersionFor() },
    provenance: {
      source: 'https://github.com/gatheringhallstudios/MHWorldData',
      sourceVersion: UPSTREAM_COMMIT,
      importedAt,
      license:
        'MHWorldData build code: MIT. Game data: © Capcom, not covered by that ' +
        'license; bundled for a non-commercial personal tool. See NOTICE.',
      notes,
      sizeSource: { ...SIZE_SOURCE },
    },
    monsters,
  };
}

// --- Validate -------------------------------------------------------------------

export function validateMonstersBundle(bundle: unknown): { valid: boolean; errors: string[] } {
  const ajv = new Ajv({ allErrors: true });
  const validate = ajv.compile(schema);
  const valid = validate(bundle) === true;
  const errors = (validate.errors ?? []).map((e) =>
    `${e.instancePath || '/'} ${e.message ?? ''}`.trim(),
  );
  return { valid, errors };
}

/**
 * Ids and names are unique, every variantOf resolves to another monster, every monster has a
 * finite positive size, and — given the raw rows and supplement — every roster monster has a
 * normal weakness row and ailment data (a CSV row or a cited supplement entry), and no large
 * monster is missing unless the supplement excludes it.
 */
export function checkMonstersIntegrity(
  bundle: MonstersBundle,
  raw?: RawMonstersSource,
  supplement?: MonstersSupplement,
): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  const names = new Set<string>();
  for (const m of bundle.monsters) {
    if (ids.has(m.id)) errors.push(`duplicate id ${m.id}`);
    if (names.has(m.name)) errors.push(`duplicate name ${m.name}`);
    ids.add(m.id);
    names.add(m.name);
    const size: unknown = m.sizeCm;
    if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) {
      errors.push(`${m.name} has no finite positive size (sizeCm ${String(size)})`);
    }
  }
  for (const m of bundle.monsters) {
    if (m.variantOf === null) continue;
    if (m.variantOf === m.id) errors.push(`${m.id} is a variant of itself`);
    else if (!ids.has(m.variantOf))
      errors.push(`${m.id} variantOf ${m.variantOf} does not resolve`);
  }

  if (raw) {
    const supplied = new Set((supplement?.monsters ?? []).map((e) => e.name));
    const excluded = new Set((supplement?.excluded ?? []).map((e) => e.name));
    for (const m of bundle.monsters) {
      if (!raw.weaknesses.some((r) => r.name_en === m.name && r.form === 'normal')) {
        errors.push(`${m.name} has no normal-form weakness row`);
      }
      if (!raw.ailments.some((r) => r.base_name_en === m.name) && !supplied.has(m.name)) {
        errors.push(`${m.name} has no ailment row and no supplement entry`);
      }
      if (excluded.has(m.name)) errors.push(`${m.name} is excluded but in the roster`);
    }
    for (const r of raw.base) {
      if (r.size !== 'large') continue;
      const name = r.name_en ?? '';
      if (!names.has(name) && !excluded.has(name)) {
        errors.push(`large monster ${name} is missing from the roster and not excluded`);
      }
    }
  }
  return errors;
}

// --- Write ----------------------------------------------------------------------

function currentModule(version: string): string {
  return `// GENERATED by \`npm run import:monsters\` -- do not edit by hand.
// Import only from the /guess route (code-split; see lib/data/monsters.ts).
import type { MonstersBundle } from '../../lib/domain/guess/types';
import monsters from './${version}/monsters.json';

export const MONSTERS_DATA_VERSION = '${version}';
export const mhWorldMonsters = monsters as unknown as MonstersBundle;
`;
}

export async function writeMonstersBundle(
  bundle: ImportedMonstersBundle,
  baseDir: string,
): Promise<string> {
  const { writeFile, mkdir } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const version = bundle.title.dataVersion;
  const dir = join(baseDir, bundle.title.id, version);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'monsters.json'), JSON.stringify(bundle, null, 2) + '\n');
  await writeFile(join(baseDir, bundle.title.id, 'monsters-current.ts'), currentModule(version));
  return dir;
}

export async function readMonstersSupplement(
  baseDir: string,
  titleId = 'mh-world',
  version = dataVersionFor(),
): Promise<MonstersSupplement> {
  const { readFile } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const path = join(baseDir, titleId, version, 'monsters-supplement.json');
  const parsed = JSON.parse(await readFile(path, 'utf8')) as Partial<MonstersSupplement>;
  if (!Array.isArray(parsed.monsters) || !Array.isArray(parsed.excluded)) {
    throw new Error(`${path}: needs "monsters" and "excluded" lists`);
  }
  return { monsters: parsed.monsters, excluded: parsed.excluded };
}

async function main(): Promise<void> {
  console.log(
    `Fetching MHWorldData monsters @ ${UPSTREAM_COMMIT.slice(0, 7)} and SmartHunter sizes @ ` +
      `${SIZE_COMMIT.slice(0, 7)} …`,
  );
  const raw = await fetchMonstersSource();
  const supplement = await readMonstersSupplement('data');
  const bundle = buildMonstersBundle(raw, new Date().toISOString(), supplement);

  const { valid, errors } = validateMonstersBundle(bundle);
  if (!valid) {
    console.error('❌ Monsters schema validation failed:\n' + errors.slice(0, 20).join('\n'));
    process.exit(1);
  }
  const integrity = checkMonstersIntegrity(bundle, raw, supplement);
  if (integrity.length) {
    console.error('❌ Monsters integrity check failed:\n' + integrity.slice(0, 20).join('\n'));
    process.exit(1);
  }

  const dir = await writeMonstersBundle(bundle, 'data');
  const variants = bundle.monsters.filter((m) => m.variantOf !== null).length;
  const iceborne = bundle.monsters.filter((m) => m.expansion === 'iceborne').length;
  const left = supplement.excluded.map((x) => x.name);
  console.log(
    `✅ ${dir}/monsters.json — ${bundle.monsters.length} monsters (${iceborne} Iceborne, ` +
      `${variants} variants), ${supplement.monsters.length} supplemented` +
      (left.length ? `, excluded: ${left.join(', ')}` : ''),
  );
}

// Run only when executed as a script (not when imported by tests).
if (process.argv[1]?.includes('import-data')) {
  void main();
}
