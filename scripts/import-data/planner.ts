import Ajv from 'ajv';
import type {
  Item,
  ItemSource,
  Monster,
  PlannerData,
  Quest,
  Recipe,
  RecipeStep,
} from '../../lib/domain/planner/types';
import { parseCsv, type CsvRow } from './csv';
import { slug } from './slug';
import schema from '../../data/schema/planner.schema.json';

/**
 * Offline import for the build-planner reference data (Feature 002, T004/T005).
 *
 * Fetches the recipe / item / source / quest CSVs from MHWorldData (same pinned
 * commit as the gear import) and transforms them into the normalized `PlannerData`
 * shape, scoped to gear-reachable data (research D1). Recipes join by English name;
 * weapon upgrade trees are aggregated across the `previous_en` chain (Create +
 * Upgrade rows). Validated against the JSON Schema plus a referential-integrity pass.
 *
 * `buildPlannerBundle` is pure (raw CSV rows + gear ids → bundle), so tests exercise
 * the transform without the network. Gear ids/names/ranks come from the already-built
 * `gamedata.json`, read in `main()`.
 */

const UPSTREAM_COMMIT = 'be7362213d7d1e30b794e3b58d3f87712035658d';
const RAW_BASE = `https://raw.githubusercontent.com/gatheringhallstudios/MHWorldData/${UPSTREAM_COMMIT}/source_data`;

// --- Source shapes --------------------------------------------------------------

export interface RawPlannerSource {
  weaponBase: CsvRow[];
  weaponCraft: CsvRow[];
  armorCraft: CsvRow[];
  charmCraft: CsvRow[];
  items: CsvRow[];
  monsterBase: CsvRow[];
  monsterRewards: CsvRow[];
  locationItems: CsvRow[];
  questBase: CsvRow[];
  questRewards: CsvRow[];
  questMonsters: CsvRow[];
}

export interface GearInput {
  weapons: { id: string; name: string; rank?: string }[];
  armor: { id: string; name: string; rank?: string }[];
  charms: { id: string; name: string }[];
}

const FILES: Record<keyof RawPlannerSource, string> = {
  weaponBase: 'weapons/weapon_base.csv',
  weaponCraft: 'weapons/weapon_craft.csv',
  armorCraft: 'armors/armor_craft_ext.csv',
  charmCraft: 'charms/charm_craft.csv',
  items: 'items/item_base.csv',
  monsterBase: 'monsters/monster_base.csv',
  monsterRewards: 'monsters/monster_rewards.csv',
  locationItems: 'locations/location_items.csv',
  questBase: 'quests/quest_base.csv',
  questRewards: 'quests/quest_rewards.csv',
  questMonsters: 'quests/quest_monsters.csv',
};

async function getCsv(base: string, path: string): Promise<CsvRow[]> {
  const res = await fetch(`${base}/${path}`);
  if (!res.ok) throw new Error(`GET ${base}/${path} → ${res.status} ${res.statusText}`);
  return parseCsv(await res.text(), path);
}

export async function fetchPlannerSource(base: string = RAW_BASE): Promise<RawPlannerSource> {
  const entries = Object.entries(FILES) as [keyof RawPlannerSource, string][];
  const loaded = await Promise.all(entries.map(([, p]) => getCsv(base, p)));
  return Object.fromEntries(entries.map(([k], i) => [k, loaded[i]])) as unknown as RawPlannerSource;
}

// --- Ids + helpers --------------------------------------------------------------

const itemId = (name: string) => `mhw-item-${slug(name)}`;
const questId = (baseId: string) => `mhw-quest-${baseId}`;
const monsterId = (baseId: string) => `mhw-monster-${baseId}`;

const RANK: Record<string, string> = { LR: 'low', HR: 'high', MR: 'master' };
const rankOf = (raw: string | undefined): string => RANK[raw ?? ''] ?? 'low';
const RANK_ORDER: Record<string, number> = { low: 0, high: 1, master: 2 };

const num = (v: string | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** The (name, qty) material pairs in a recipe row's item1..item4 columns. */
function craftMaterials(row: CsvRow): { name: string; qty: number }[] {
  const out: { name: string; qty: number }[] = [];
  for (let i = 1; i <= 4; i++) {
    const name = row[`item${i}_name`]?.trim();
    if (name) out.push({ name, qty: Math.max(1, num(row[`item${i}_qty`])) });
  }
  return out;
}

const toMaterials = (row: CsvRow) =>
  craftMaterials(row).map((m) => ({ itemId: itemId(m.name), qty: m.qty }));

/** Acquisition for a non-craftable weapon (research D2). */
function acquisitionFor(name: string): string {
  if (/kjárr|kjarr/i.test(name)) return 'Kulve Taroth (Kjárr weapon)';
  if (/safi|awakened/i.test(name)) return "Safi'jiiva Awakening";
  return 'Event or special acquisition (no forge recipe)';
}

// --- Transform ------------------------------------------------------------------

const byId = <T extends { id: string }>(xs: T[]): T[] =>
  [...xs].sort((a, b) => a.id.localeCompare(b.id));

function transform(raw: RawPlannerSource, gear: GearInput): Omit<PlannerData, 'title' | 'provenance'> {
  // --- recipes ---------------------------------------------------------------
  const armorCraftByName = new Map(raw.armorCraft.map((r) => [r.base_name_en, r]));
  const charmCraftByName = new Map(raw.charmCraft.map((r) => [r.base_name_en, r]));
  const weaponCraftByName = new Map(raw.weaponCraft.map((r) => [r.base_name_en, r]));
  const previousByName = new Map(raw.weaponBase.map((r) => [r.name_en, r.previous_en]));
  const weaponRank = new Map(gear.weapons.map((w) => [w.name, w.rank]));

  const recipes: Recipe[] = [];

  for (const a of gear.armor) {
    const row = armorCraftByName.get(a.name);
    if (row) {
      const step: RecipeStep = { materials: toMaterials(row) };
      if (a.rank) step.rank = a.rank;
      recipes.push({ gearId: a.id, craftable: true, steps: [step] });
    } else {
      recipes.push({ gearId: a.id, craftable: false, acquisition: 'Event armor (no forge recipe)', steps: [] });
    }
  }

  for (const c of gear.charms) {
    const row = charmCraftByName.get(c.name);
    if (row) {
      recipes.push({ gearId: c.id, craftable: true, steps: [{ materials: toMaterials(row) }] });
    } else {
      recipes.push({ gearId: c.id, craftable: false, acquisition: 'Event charm (no forge recipe)', steps: [] });
    }
  }

  for (const w of gear.weapons) {
    // Walk the previous_en chain root→final; each rung contributes a step.
    const chain: string[] = [];
    let cursor: string | undefined = w.name;
    const seen = new Set<string>();
    while (cursor && !seen.has(cursor)) {
      seen.add(cursor);
      chain.unshift(cursor);
      cursor = previousByName.get(cursor) || undefined;
    }
    const steps: RecipeStep[] = [];
    for (const name of chain) {
      const row = weaponCraftByName.get(name);
      if (!row) continue;
      const step: RecipeStep = { label: name, materials: toMaterials(row) };
      const r = weaponRank.get(name);
      if (r) step.rank = r;
      steps.push(step);
    }
    if (steps.length > 0) {
      recipes.push({ gearId: w.id, craftable: true, steps });
    } else {
      recipes.push({ gearId: w.id, craftable: false, acquisition: acquisitionFor(w.name), steps });
    }
  }

  // --- items (scoped to referenced materials) --------------------------------
  const referenced = new Set(
    recipes.flatMap((r) => r.steps.flatMap((s) => s.materials.map((m) => m.itemId))),
  );
  const items: Item[] = raw.items
    .filter((row) => referenced.has(itemId(row.name_en ?? '')))
    .map((row) => ({ id: itemId(row.name_en ?? ''), name: row.name_en ?? '', rarity: num(row.rarity) }));
  const referencedItemNames = new Set(items.map((i) => i.name));

  // --- sources (for referenced items) ----------------------------------------
  const monsterByName = new Map(raw.monsterBase.map((m) => [m.name_en, m]));
  const questById = new Map(raw.questBase.map((q) => [q.id, q]));
  const usedMonsters = new Set<string>();
  const sources: ItemSource[] = [];

  for (const row of raw.monsterRewards) {
    if (!referencedItemNames.has(row.item_en ?? '')) continue;
    const mon = monsterByName.get(row.base_name_en ?? '');
    if (!mon?.id) continue;
    usedMonsters.add(mon.id);
    sources.push({
      itemId: itemId(row.item_en ?? ''),
      via: 'monster',
      ref: monsterId(mon.id),
      refName: mon.name_en ?? '',
      method: row.condition_en || undefined,
      rank: rankOf(row.rank),
      chance: num(row.percentage),
    });
  }
  for (const row of raw.locationItems) {
    if (!referencedItemNames.has(row.item ?? '')) continue;
    sources.push({
      itemId: itemId(row.item ?? ''),
      via: 'gather',
      ref: row.base_name_en ?? '',
      refName: row.base_name_en ?? '',
      method: 'Gather',
      rank: rankOf(row.rank),
      chance: num(row.percentage),
    });
  }
  for (const row of raw.questRewards) {
    if (!referencedItemNames.has(row.item_en ?? '')) continue;
    const q = questById.get(row.base_id ?? '');
    if (!q?.id) continue;
    sources.push({
      itemId: itemId(row.item_en ?? ''),
      via: 'quest',
      ref: questId(q.id),
      refName: q.name_en ?? '',
      method: 'Quest reward',
      rank: rankOf(q.rank),
      chance: num(row.percentage),
    });
  }

  // Most accessible first: lower rank, then higher chance (FR-008).
  sources.sort(
    (a, b) =>
      a.itemId.localeCompare(b.itemId) ||
      (RANK_ORDER[a.rank] ?? 0) - (RANK_ORDER[b.rank] ?? 0) ||
      (b.chance ?? 0) - (a.chance ?? 0),
  );

  // --- quests + monsters (scoped) --------------------------------------------
  const usedQuestIds = new Set(
    sources.flatMap((s) => (s.via === 'quest' ? [s.ref.replace('mhw-quest-', '')] : [])),
  );
  // Also include quests that feature a source monster (for gating/progression later).
  for (const row of raw.questMonsters) {
    const mon = monsterByName.get(row.monster_en ?? '');
    if (mon?.id && usedMonsters.has(mon.id) && row.base_id) usedQuestIds.add(row.base_id);
  }
  const quests: Quest[] = raw.questBase
    .filter((q) => q.id !== undefined && usedQuestIds.has(q.id))
    .map((q) => {
      const quest: Quest = { id: questId(q.id ?? ''), name: q.name_en ?? '', rank: rankOf(q.rank) };
      if (q.stars) quest.stars = num(q.stars);
      if (q.quest_type) quest.type = q.quest_type;
      return quest;
    });

  const monsters: Monster[] = raw.monsterBase
    .filter((m) => m.id !== undefined && usedMonsters.has(m.id))
    .map((m) => ({ id: monsterId(m.id ?? ''), name: m.name_en ?? '' }));

  return {
    items: byId(items),
    recipes: [...recipes].sort((a, b) => a.gearId.localeCompare(b.gearId)),
    sources,
    quests: byId(quests),
    monsters: byId(monsters),
  };
}

export function buildPlannerBundle(
  raw: RawPlannerSource,
  gear: GearInput,
  importedAt: string,
): PlannerData {
  return {
    title: { id: 'mh-world', name: 'Monster Hunter: World', dataVersion: `mhwd-${UPSTREAM_COMMIT.slice(0, 7)}` },
    provenance: {
      source: 'https://github.com/gatheringhallstudios/MHWorldData',
      sourceVersion: UPSTREAM_COMMIT,
      importedAt,
      license:
        'MHWorldData build code: MIT. Game data: © Capcom, not covered by that ' +
        'license; bundled for a non-commercial personal tool. See NOTICE.',
    },
    ...transform(raw, gear),
  };
}

// --- Validate -------------------------------------------------------------------

export function validatePlanner(bundle: unknown): { valid: boolean; errors: string[] } {
  const ajv = new Ajv({ allErrors: true });
  const validate = ajv.compile(schema);
  const valid = validate(bundle) === true;
  const errors = (validate.errors ?? []).map((e) =>
    `${e.instancePath || '/'} ${e.message ?? ''}`.trim(),
  );
  return { valid, errors };
}

/** Every referenced id resolves; ids are unique; recipes are coherent. */
export function checkPlannerIntegrity(bundle: PlannerData): string[] {
  const errors: string[] = [];
  const itemIds = new Set(bundle.items.map((i) => i.id));
  const questIds = new Set(bundle.quests.map((q) => q.id));
  const monsterIds = new Set(bundle.monsters.map((m) => m.id));

  for (const r of bundle.recipes) {
    for (const step of r.steps) {
      for (const m of step.materials) {
        if (!itemIds.has(m.itemId)) errors.push(`recipe ${r.gearId} references unknown item ${m.itemId}`);
      }
    }
    if (r.craftable && r.steps.every((s) => s.materials.length === 0)) {
      errors.push(`craftable recipe ${r.gearId} has no materials`);
    }
    if (!r.craftable && !r.acquisition) {
      errors.push(`non-craftable recipe ${r.gearId} has no acquisition (FR-015)`);
    }
  }
  for (const s of bundle.sources) {
    if (!itemIds.has(s.itemId)) errors.push(`source references unknown item ${s.itemId}`);
    if (s.via === 'quest' && !questIds.has(s.ref)) errors.push(`source references unknown quest ${s.ref}`);
    if (s.via === 'monster' && !monsterIds.has(s.ref)) errors.push(`source references unknown monster ${s.ref}`);
  }

  const collections: [string, { id: string }[]][] = [
    ['items', bundle.items],
    ['quests', bundle.quests],
    ['monsters', bundle.monsters],
  ];
  for (const [name, xs] of collections) {
    const seen = new Set<string>();
    for (const x of xs) {
      if (seen.has(x.id)) errors.push(`duplicate id in ${name}: ${x.id}`);
      seen.add(x.id);
    }
  }
  const seenGear = new Set<string>();
  for (const r of bundle.recipes) {
    if (seenGear.has(r.gearId)) errors.push(`duplicate recipe for ${r.gearId}`);
    seenGear.add(r.gearId);
  }
  return errors;
}

// --- Write ----------------------------------------------------------------------

function currentModule(version: string): string {
  return `// GENERATED by \`npm run import:mh-world\` -- do not edit by hand.
import type { PlannerData } from '../../lib/domain/planner/types';
import planner from './${version}/planner.json';

export const PLANNER_DATA_VERSION = '${version}';
export const mhWorldPlanner = planner as unknown as PlannerData;
`;
}

export async function writePlannerBundle(bundle: PlannerData, baseDir: string): Promise<string> {
  const { writeFile } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const version = bundle.title.dataVersion;
  const dir = join(baseDir, bundle.title.id, version);
  await writeFile(join(dir, 'planner.json'), JSON.stringify(bundle, null, 2) + '\n');
  await writeFile(join(baseDir, bundle.title.id, 'planner-current.ts'), currentModule(version));
  return dir;
}

export interface GameDataGear {
  weapons: { id: string; name: string }[];
  armor: { id: string; name: string; rank?: string }[];
  charms: { id: string; name: string }[];
}

/** Gear ids/names/ranks come from the already-built gamedata bundle. */
export function gearFromGameData(g: GameDataGear): GearInput {
  return {
    weapons: g.weapons.map((w) => ({ id: w.id, name: w.name })),
    armor: g.armor.map((a) => ({ id: a.id, name: a.name, rank: a.rank })),
    charms: g.charms.map((c) => ({ id: c.id, name: c.name })),
  };
}

/**
 * Fetch → transform → validate → write the planner bundle. Called by the gear
 * import (mh-world.ts) after gamedata.json is written, so both bundles share the
 * same run and version. Exits the process on validation/integrity failure.
 */
export async function runPlannerImport(
  gear: GearInput,
  baseDir: string,
  importedAt: string,
): Promise<void> {
  console.log(`Fetching planner data for MHWorldData @ ${UPSTREAM_COMMIT.slice(0, 7)} …`);
  const raw = await fetchPlannerSource();
  const bundle = buildPlannerBundle(raw, gear, importedAt);

  const { valid, errors } = validatePlanner(bundle);
  if (!valid) {
    console.error('❌ Planner schema validation failed:\n' + errors.slice(0, 20).join('\n'));
    process.exit(1);
  }
  const integrity = checkPlannerIntegrity(bundle);
  if (integrity.length) {
    console.error('❌ Planner integrity check failed:\n' + integrity.slice(0, 20).join('\n'));
    process.exit(1);
  }

  const dir = await writePlannerBundle(bundle, baseDir);
  const craftable = bundle.recipes.filter((r) => r.craftable).length;
  console.log(
    `✅ ${dir}/planner.json — ${bundle.recipes.length} recipes (${craftable} craftable), ` +
      `${bundle.items.length} items, ${bundle.sources.length} sources, ${bundle.quests.length} quests, ${bundle.monsters.length} monsters`,
  );
}
