import Ajv from 'ajv';
import type {
  ArmorPiece,
  ArmorSlot,
  Bonus,
  Charm,
  Decoration,
  GameData,
  Skill,
  SkillGrant,
  Weapon,
} from '../../lib/domain/types';
import schema from '../../data/schema/gamedata.schema.json';

/**
 * Offline import pipeline for Monster Hunter World game data (T013, FR-007/FR-008).
 *
 * Fetches the open community dataset at mhw-db.com, transforms it into our
 * normalized `GameData` shape, validates it against the published JSON Schema
 * plus a referential-integrity pass, and writes a versioned, provenance-stamped
 * bundle to `data/mh-world/<version>/`.
 *
 * Licensing: the mhw-db.com server code is AGPL-3.0 (LartTyler/MHWDB-API), but
 * that covers their code, not the game data. The underlying Monster Hunter: World
 * data is Capcom's. See NOTICE at the repo root.
 *
 * The network call lives in `fetchSource()` alone; `buildBundle()` is pure, so
 * tests exercise the transform against a fixture without touching the network.
 */

const API_BASE = 'https://mhw-db.com';

// --- Upstream shapes (only the fields we consume) -------------------------------

/** Upstream grants carry BOTH a rank id (`id`) and the skill-tree id (`skill`). */
interface RawGrant {
  skill: number;
  level: number;
}
interface RawSkill {
  id: number;
  name: string;
  ranks: { level: number }[];
}
interface RawSlot {
  rank: number;
}
interface RawArmor {
  id: number;
  name: string;
  type: string;
  /** Progression tier: 'low' | 'high' | 'master'. */
  rank: string;
  slots: RawSlot[];
  skills: RawGrant[];
  /** The /armor response embeds the owning set, name included. */
  armorSet: { id: number; name: string } | null;
}
interface RawSet {
  id: number;
  bonus: {
    name: string;
    ranks: { pieces: number; skill: RawGrant }[];
  } | null;
}
interface RawDecoration {
  id: number;
  name: string;
  slot: number;
  skills: RawGrant[];
}
interface RawCharm {
  id: number;
  ranks: { level: number; name: string; skills: RawGrant[] }[];
}
interface RawWeapon {
  id: number;
  name: string;
  type: string;
  slots: RawSlot[];
  skills?: RawGrant[];
}

export interface RawSource {
  skills: RawSkill[];
  armor: RawArmor[];
  sets: RawSet[];
  decorations: RawDecoration[];
  charms: RawCharm[];
  weapons: RawWeapon[];
}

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

// --- Fetch ----------------------------------------------------------------------

async function getJson<T>(baseUrl: string, path: string): Promise<T> {
  const res = await fetch(`${baseUrl}/${path}`);
  if (!res.ok) throw new Error(`GET ${baseUrl}/${path} → ${res.status} ${res.statusText}`);
  return (await res.json()) as T;
}

export async function fetchSource(baseUrl: string = API_BASE): Promise<RawSource> {
  const [skills, armor, sets, decorations, charms, weapons] = await Promise.all([
    getJson<RawSkill[]>(baseUrl, 'skills'),
    getJson<RawArmor[]>(baseUrl, 'armor'),
    getJson<RawSet[]>(baseUrl, 'armor/sets'),
    getJson<RawDecoration[]>(baseUrl, 'decorations'),
    getJson<RawCharm[]>(baseUrl, 'charms'),
    getJson<RawWeapon[]>(baseUrl, 'weapons'),
  ]);
  return { skills, armor, sets, decorations, charms, weapons };
}

// --- Transform ------------------------------------------------------------------

/** Upstream calls the hands slot `gloves`; the domain calls it `arms`. */
const ARMOR_SLOT_BY_TYPE: Record<string, ArmorSlot> = {
  head: 'head',
  chest: 'chest',
  gloves: 'arms',
  waist: 'waist',
  legs: 'legs',
};

const skillId = (id: number) => `mhw-skill-${id}`;
const setId = (id: number) => `mhw-set-${id}`;

/** Map upstream grants onto SkillGrant, keying on the skill-TREE id (`skill`). */
function toGrants(raw: readonly RawGrant[] | undefined): SkillGrant[] {
  return (raw ?? [])
    .filter((g) => g.level >= 1)
    .map((g) => ({ skillId: skillId(g.skill), level: g.level }));
}

const byId = <T extends { id: string }>(xs: T[]): T[] =>
  [...xs].sort((a, b) => a.id.localeCompare(b.id));

function transform(raw: RawSource): Omit<GameData, 'title'> {
  const skills: Skill[] = raw.skills.map((s) => ({
    id: skillId(s.id),
    name: s.name,
    maxLevel: Math.max(...s.ranks.map((r) => r.level)),
  }));

  const armor: ArmorPiece[] = raw.armor.flatMap((a) => {
    const slot = ARMOR_SLOT_BY_TYPE[a.type];
    if (!slot) return []; // unknown slot type: skip rather than emit invalid data
    const piece: ArmorPiece = {
      id: `mhw-armor-${a.id}`,
      name: a.name,
      slot,
      decorationSlots: a.slots.map((s) => s.rank),
      skills: toGrants(a.skills),
    };
    if (a.armorSet) {
      piece.setId = setId(a.armorSet.id);
      piece.setName = a.armorSet.name;
    }
    if (a.rank) piece.rank = a.rank;
    return [piece];
  });

  // Upstream reuses one bonus id across several sets (id 7 covers Anja Alpha,
  // Anja Beta, Aloy Alpha, Aloy Gamma), so key the bonus on its set instead --
  // a set has exactly one bonus, and memberId must point at that set.
  const bonuses: Bonus[] = raw.sets.flatMap((s) =>
    s.bonus
      ? [
          {
            id: `mhw-bonus-${s.id}`,
            name: s.bonus.name,
            kind: 'set' as const,
            memberId: setId(s.id),
            ranks: [...s.bonus.ranks]
              .sort((a, b) => a.pieces - b.pieces)
              .map((r) => ({
                piecesRequired: r.pieces,
                skill: { skillId: skillId(r.skill.skill), level: r.skill.level },
              })),
          },
        ]
      : [],
  );

  const decorations: Decoration[] = raw.decorations.map((d) => ({
    id: `mhw-deco-${d.id}`,
    name: d.name,
    size: d.slot,
    skills: toGrants(d.skills),
  }));

  // Each upstream charm is a tree; every rank is a distinct equippable charm.
  const charms: Charm[] = raw.charms.flatMap((c) =>
    c.ranks.map((r) => ({
      id: `mhw-charm-${c.id}-${r.level}`,
      name: r.name,
      skills: toGrants(r.skills),
    })),
  );

  // mhw-db carries no innate weapon skills; slots are what the domain needs.
  const weapons: Weapon[] = raw.weapons.map((w) => ({
    id: `mhw-weapon-${w.id}`,
    name: w.name,
    type: w.type,
    slots: w.slots.map((s) => s.rank),
    skills: toGrants(w.skills),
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

/** `2026-07-09T…` → `mhw-db-2026-07-09`. */
export function dataVersionFor(importedAt: string): string {
  return `mhw-db-${importedAt.slice(0, 10)}`;
}

export function buildBundle(raw: RawSource, importedAt: string): Bundle {
  const dataVersion = dataVersionFor(importedAt);
  return {
    title: { id: 'mh-world', name: 'Monster Hunter: World', dataVersion },
    provenance: {
      source: 'https://mhw-db.com (LartTyler/MHWDB-API)',
      sourceVersion: dataVersion,
      importedAt,
      license:
        'API server code: AGPL-3.0. Game data: © Capcom, not covered by that ' +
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
 * Schema-valid is not the same as coherent: every referenced skill must exist,
 * every bonus must point at a set some armor piece belongs to, and ids must be
 * unique within each collection (loadouts reference entities by id).
 */
export function checkIntegrity(bundle: Bundle): string[] {
  const errors: string[] = [];
  const skillIds = new Set(bundle.skills.map((s) => s.id));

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

  const armorSetIds = new Set(bundle.armor.flatMap((a) => (a.setId ? [a.setId] : [])));
  for (const b of bundle.bonuses) {
    if (!armorSetIds.has(b.memberId)) {
      errors.push(`bonus ${b.id} references set ${b.memberId} with no armor pieces`);
    }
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
  console.log(`Fetching ${API_BASE} …`);
  const raw = await fetchSource();
  const bundle = buildBundle(raw, new Date().toISOString());

  const { valid, errors } = validateBundle(bundle);
  if (!valid) {
    console.error('❌ Game-data schema validation failed:\n' + errors.join('\n'));
    process.exit(1);
  }

  const integrity = checkIntegrity(bundle);
  if (integrity.length) {
    console.error('❌ Referential integrity check failed:\n' + integrity.slice(0, 20).join('\n'));
    process.exit(1);
  }

  const dir = await writeBundle(bundle, 'data');
  const counts = [
    `${bundle.skills.length} skills`,
    `${bundle.weapons.length} weapons`,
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
