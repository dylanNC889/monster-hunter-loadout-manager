import Ajv from 'ajv';
import type {
  ArmorPiece,
  ArmorSlot,
  Bonus,
  BonusRank,
  Charm,
  Decoration,
  GameData,
  Skill,
  SkillGrant,
  Weapon,
} from '../../lib/domain/types';
import { parseCsv, type CsvRow } from './csv';
import schema from '../../data/schema/gamedata.schema.json';

/**
 * Offline import pipeline for Monster Hunter World game data (T013, FR-007/FR-008).
 *
 * Source: gatheringhallstudios/MHWorldData, pinned to a commit. It is the only
 * open dataset that covers Iceborne across every entity -- weapons included.
 * (mhw-db.com, the previous source, stops at base-game weapons: rarity <= 8.)
 *
 * Licensing: MHWorldData's build code is MIT, but that covers their code, not the
 * game data. The data itself is Capcom's. See NOTICE at the repo root.
 *
 * The network calls live in `fetchSource()` alone; `buildBundle()` is pure, so
 * tests exercise the transform against a fixture without touching the network.
 */

/** Upstream is a git snapshot, not a versioned API, so pin the commit. */
const UPSTREAM_COMMIT = 'be7362213d7d1e30b794e3b58d3f87712035658d';
const RAW_BASE = `https://raw.githubusercontent.com/gatheringhallstudios/MHWorldData/${UPSTREAM_COMMIT}/source_data`;

// --- Source ---------------------------------------------------------------------

export interface RawSource {
  skills: CsvRow[];
  skillLevels: CsvRow[];
  armor: CsvRow[];
  armorSkills: CsvRow[];
  sets: CsvRow[];
  setBonuses: CsvRow[];
  decorations: CsvRow[];
  charms: CsvRow[];
  weapons: CsvRow[];
}

const FILES: Record<keyof RawSource, string> = {
  skills: 'skills/skill_base.csv',
  skillLevels: 'skills/skill_levels.csv',
  armor: 'armors/armor_base.csv',
  armorSkills: 'armors/armor_skills_ext.csv',
  sets: 'armors/armorset_base.csv',
  setBonuses: 'armors/armorset_bonus_base.csv',
  decorations: 'decorations/decoration_base.csv',
  charms: 'charms/charm_base.csv',
  weapons: 'weapons/weapon_base.csv',
};

async function getCsv(base: string, path: string): Promise<CsvRow[]> {
  const res = await fetch(`${base}/${path}`);
  if (!res.ok) throw new Error(`GET ${base}/${path} → ${res.status} ${res.statusText}`);
  return parseCsv(await res.text(), path);
}

export async function fetchSource(base: string = RAW_BASE): Promise<RawSource> {
  const entries = Object.entries(FILES) as [keyof RawSource, string][];
  const loaded = await Promise.all(entries.map(([, path]) => getCsv(base, path)));
  return Object.fromEntries(entries.map(([key], i) => [key, loaded[i]])) as unknown as RawSource;
}

// --- Ids ------------------------------------------------------------------------

const GREEK: Record<string, string> = { α: 'alpha', β: 'beta', γ: 'gamma' };

/** `Dragon α+` → `dragon-alpha-plus`; `Razor Sharp/Spare Shot` → `razor-sharp-spare-shot`. */
export function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[αβγ]/g, (ch) => GREEK[ch] ?? ch)
    .replace(/\+/g, '-plus')
    .replace(/&/g, '-and-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}

const skillId = (name: string) => `mhw-skill-${slug(name)}`;
const setId = (name: string) => `mhw-set-${slug(name)}`;
const bonusId = (name: string) => `mhw-bonus-${slug(name)}`;

// --- Bundle ---------------------------------------------------------------------

export interface Provenance {
  source: string;
  sourceVersion?: string;
  importedAt: string;
  license?: string;
}

export interface Bundle extends GameData {
  provenance: Provenance;
}

// --- Transform ------------------------------------------------------------------

const ARMOR_SLOT_KEYS: readonly ArmorSlot[] = ['head', 'chest', 'arms', 'waist', 'legs'];
const RANKS: Record<string, string> = { LR: 'low', HR: 'high', MR: 'master' };

const num = (v: string | undefined, fallback = 0): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};

/** Slot columns hold 0 for "no slot"; the domain wants only real sizes. */
const slotsOf = (row: CsvRow): number[] =>
  [row.slot_1, row.slot_2, row.slot_3].map((v) => num(v)).filter((n) => n >= 1);

/** Upstream stores up to two (skill, level) pairs per row. */
function grantsOf(row: CsvRow, pairs: readonly (readonly [string, string])[]): SkillGrant[] {
  const out: SkillGrant[] = [];
  for (const [nameKey, levelKey] of pairs) {
    const name = row[nameKey]?.trim();
    if (!name) continue;
    out.push({ skillId: skillId(name), level: Math.max(1, num(row[levelKey], 1)) });
  }
  return out;
}

const SKILL_PAIRS = [
  ['skill1_name', 'skill1_level'],
  ['skill2_name', 'skill2_level'],
] as const;

const byId = <T extends { id: string }>(xs: T[]): T[] =>
  [...xs].sort((a, b) => a.id.localeCompare(b.id));

interface SetInfo {
  setName: string;
  rank: string;
  monster: string;
  bonus: string;
}

function transform(raw: RawSource): Omit<GameData, 'title'> {
  // skills ---------------------------------------------------------------------
  const maxLevel = new Map<string, number>();
  for (const row of raw.skillLevels) {
    const name = row.base_name_en ?? '';
    maxLevel.set(name, Math.max(maxLevel.get(name) ?? 0, num(row.level, 1)));
  }
  const skills: Skill[] = raw.skills.map((row) => {
    const name = row.name_en ?? '';
    const max = maxLevel.get(name);
    if (!max) throw new Error(`skill "${name}" has no levels in skill_levels.csv`);
    return { id: skillId(name), name, maxLevel: max };
  });

  // sets: piece name → owning set. Every armor piece belongs to exactly one set.
  const setOfPiece = new Map<string, SetInfo>();
  for (const row of raw.sets) {
    const info: SetInfo = {
      setName: row.name_en ?? '',
      rank: RANKS[row.rank ?? ''] ?? row.rank ?? '',
      monster: row.monster ?? '',
      bonus: row.bonus ?? '',
    };
    for (const slot of ARMOR_SLOT_KEYS) {
      const pieceName = row[slot];
      if (pieceName) setOfPiece.set(pieceName, info);
    }
  }

  // armor ----------------------------------------------------------------------
  const skillsOfPiece = new Map<string, SkillGrant[]>();
  for (const row of raw.armorSkills) {
    skillsOfPiece.set(row.base_name_en ?? '', grantsOf(row, SKILL_PAIRS));
  }

  const armor: ArmorPiece[] = raw.armor.map((row) => {
    const name = row.name_en ?? '';
    const slot = row.type as ArmorSlot;
    if (!ARMOR_SLOT_KEYS.includes(slot)) throw new Error(`armor "${name}": bad slot "${row.type}"`);
    const info = setOfPiece.get(name);
    if (!info) throw new Error(`armor "${name}" belongs to no set`);

    const piece: ArmorPiece = {
      id: `mhw-armor-${row.id}`,
      name,
      slot,
      decorationSlots: slotsOf(row),
      skills: skillsOfPiece.get(name) ?? [],
      setId: setId(info.setName),
      setName: info.setName,
      rarity: num(row.rarity),
      defense: num(row.defense_base),
    };
    if (info.rank) piece.rank = info.rank;
    if (info.monster) piece.monster = info.monster;
    // A bonus spans several sets (Dragon α+ and Dragon β+ both feed Fatalis
    // Legend), so pieces tag the BONUS, not the set. See lib/domain/bonuses.ts.
    if (info.bonus) piece.bonusId = bonusId(info.bonus);
    return piece;
  });

  // set bonuses ----------------------------------------------------------------
  const bonuses: Bonus[] = raw.setBonuses.map((row) => {
    const name = row.name_en ?? '';
    const ranks: BonusRank[] = [];
    for (const [nameKey, reqKey] of [
      ['skill1_name', 'skill1_required'],
      ['skill2_name', 'skill2_required'],
    ] as const) {
      const skillName = row[nameKey]?.trim();
      if (!skillName) continue;
      // Upstream records the threshold but not a level: a set bonus grants one
      // level of its (usually secret) skill.
      ranks.push({ piecesRequired: num(row[reqKey], 1), skill: { skillId: skillId(skillName), level: 1 } });
    }
    ranks.sort((a, b) => a.piecesRequired - b.piecesRequired);
    return { id: bonusId(name), name, kind: 'set' as const, memberId: bonusId(name), ranks };
  });

  // weapons --------------------------------------------------------------------
  const skillNames = new Set(raw.skills.map((r) => r.name_en));
  const bonusNames = new Set(raw.setBonuses.map((r) => r.name_en));

  const weapons: Weapon[] = raw.weapons.map((row) => {
    const name = row.name_en ?? '';
    const weapon: Weapon = {
      id: `mhw-weapon-${row.id}`,
      name,
      type: row.weapon_type ?? '',
      slots: slotsOf(row),
      skills: [],
      rarity: num(row.rarity),
      attack: num(row.attack),
      affinity: num(row.affinity),
      element: row.element1?.trim() || undefined,
    };
    const grant = row.skill?.trim();
    if (grant) {
      if (skillNames.has(grant)) {
        weapon.skills = [{ skillId: skillId(grant), level: 1 }];
      } else if (bonusNames.has(grant)) {
        // Kjarr weapons carry a SET BONUS, not a skill: they count as one piece.
        weapon.bonusId = bonusId(grant);
      } else {
        throw new Error(`weapon "${name}": "${grant}" is neither a skill nor a set bonus`);
      }
    }
    return weapon;
  });

  // decorations / charms -------------------------------------------------------
  const decorations: Decoration[] = raw.decorations.map((row) => ({
    id: `mhw-deco-${row.id}`,
    name: row.name_en ?? '',
    size: num(row.slot, 1),
    skills: grantsOf(row, SKILL_PAIRS),
    rarity: num(row.rarity),
  }));

  const charms: Charm[] = raw.charms.map((row) => ({
    id: `mhw-charm-${row.id}`,
    name: row.name_en ?? '',
    skills: grantsOf(row, SKILL_PAIRS),
    rarity: num(row.rarity),
  }));

  return {
    skills: byId(skills),
    weapons: byId(weapons),
    armor: byId(armor),
    decorations: byId(decorations),
    charms: byId(charms),
    bonuses: byId(bonuses),
  };
}

export function dataVersionFor(commit: string = UPSTREAM_COMMIT): string {
  return `mhwd-${commit.slice(0, 7)}`;
}

export function buildBundle(raw: RawSource, importedAt: string): Bundle {
  return {
    title: { id: 'mh-world', name: 'Monster Hunter: World', dataVersion: dataVersionFor() },
    provenance: {
      source: 'https://github.com/gatheringhallstudios/MHWorldData',
      sourceVersion: UPSTREAM_COMMIT,
      importedAt,
      license:
        'MHWorldData build code: MIT. Game data: © Capcom, not covered by that ' +
        'license; bundled for a non-commercial personal tool. See NOTICE.',
    },
    ...transform(raw),
  };
}

// --- Validate -------------------------------------------------------------------

export function validateBundle(bundle: unknown): { valid: boolean; errors: string[] } {
  const ajv = new Ajv({ allErrors: true });
  const validate = ajv.compile(schema);
  const valid = validate(bundle) === true;
  const errors = (validate.errors ?? []).map((e) =>
    `${e.instancePath || '/'} ${e.message ?? ''}`.trim(),
  );
  return { valid, errors };
}

/**
 * Schema-valid is not the same as coherent: every referenced skill and bonus must
 * exist, every bonus must have at least one piece that feeds it, and ids must be
 * unique within each collection (loadouts reference entities by id).
 */
export function checkIntegrity(bundle: Bundle): string[] {
  const errors: string[] = [];
  const skillIds = new Set(bundle.skills.map((s) => s.id));
  const bonusIds = new Set(bundle.bonuses.map((b) => b.id));

  const checkGrants = (where: string, grants: SkillGrant[]) => {
    for (const g of grants) {
      if (!skillIds.has(g.skillId)) errors.push(`${where} references unknown skill ${g.skillId}`);
    }
  };

  for (const a of bundle.armor) checkGrants(`armor ${a.id}`, a.skills);
  for (const w of bundle.weapons) checkGrants(`weapon ${w.id}`, w.skills);
  for (const d of bundle.decorations) checkGrants(`decoration ${d.id}`, d.skills);
  for (const c of bundle.charms) checkGrants(`charm ${c.id}`, c.skills);
  for (const b of bundle.bonuses) checkGrants(`bonus ${b.id}`, b.ranks.map((r) => r.skill));

  for (const a of bundle.armor) {
    if (a.bonusId && !bonusIds.has(a.bonusId)) {
      errors.push(`armor ${a.id} references unknown bonus ${a.bonusId}`);
    }
  }
  for (const w of bundle.weapons) {
    if (w.bonusId && !bonusIds.has(w.bonusId)) {
      errors.push(`weapon ${w.id} references unknown bonus ${w.bonusId}`);
    }
  }

  const contributors = new Set([
    ...bundle.armor.flatMap((a) => (a.bonusId ? [a.bonusId] : [])),
    ...bundle.weapons.flatMap((w) => (w.bonusId ? [w.bonusId] : [])),
  ]);
  for (const b of bundle.bonuses) {
    if (!contributors.has(b.memberId)) errors.push(`bonus ${b.id} has no gear that feeds it`);
    if (b.ranks.length === 0) errors.push(`bonus ${b.id} has no ranks`);
  }

  const collections: [string, { id: string }[]][] = [
    ['skills', bundle.skills],
    ['weapons', bundle.weapons],
    ['armor', bundle.armor],
    ['decorations', bundle.decorations],
    ['charms', bundle.charms],
    ['bonuses', bundle.bonuses],
  ];
  for (const [name, items] of collections) {
    const seen = new Set<string>();
    for (const item of items) {
      if (seen.has(item.id)) errors.push(`duplicate id in ${name}: ${item.id}`);
      seen.add(item.id);
    }
  }

  return errors;
}

// --- Write ----------------------------------------------------------------------

/** A generated pointer keeps the import path stable while data stays versioned. */
function currentModule(version: string): string {
  return `// GENERATED by \`npm run import:mh-world\` -- do not edit by hand.
// Keeps a stable import path while the data itself stays versioned on disk.
import type { GameData } from '../../lib/domain/types';
import gamedata from './${version}/gamedata.json';

export const MH_WORLD_DATA_VERSION = '${version}';
export const mhWorld = gamedata as unknown as GameData;
`;
}

export async function writeBundle(bundle: Bundle, baseDir: string): Promise<string> {
  const { writeFile, mkdir } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const version = bundle.title.dataVersion;
  const dir = join(baseDir, bundle.title.id, version);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'gamedata.json'), JSON.stringify(bundle, null, 2) + '\n');
  await writeFile(join(dir, 'provenance.json'), JSON.stringify(bundle.provenance, null, 2) + '\n');
  await writeFile(join(baseDir, bundle.title.id, 'current.ts'), currentModule(version));
  return dir;
}

async function main(): Promise<void> {
  console.log(`Fetching MHWorldData @ ${UPSTREAM_COMMIT.slice(0, 7)} …`);
  const raw = await fetchSource();
  const bundle = buildBundle(raw, new Date().toISOString());

  const { valid, errors } = validateBundle(bundle);
  if (!valid) {
    console.error('❌ Game-data schema validation failed:\n' + errors.slice(0, 20).join('\n'));
    process.exit(1);
  }

  const integrity = checkIntegrity(bundle);
  if (integrity.length) {
    console.error('❌ Referential integrity check failed:\n' + integrity.slice(0, 20).join('\n'));
    process.exit(1);
  }

  const dir = await writeBundle(bundle, 'data');
  const iceborne = bundle.weapons.filter((w) => (w.rarity ?? 0) >= 9).length;
  const counts = [
    `${bundle.skills.length} skills`,
    `${bundle.weapons.length} weapons (${iceborne} Iceborne)`,
    `${bundle.armor.length} armor`,
    `${bundle.decorations.length} decorations`,
    `${bundle.charms.length} charms`,
    `${bundle.bonuses.length} set bonuses`,
  ].join(', ');
  console.log(`✅ ${dir}/ — ${counts}`);
}

// Run only when executed as a script (not when imported by tests).
if (process.argv[1]?.includes('import-data')) {
  void main();
}
