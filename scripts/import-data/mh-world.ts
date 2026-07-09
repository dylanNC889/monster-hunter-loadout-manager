import Ajv from 'ajv';
import type { GameData } from '../../lib/domain/types';
import { sampleMHWorld } from '../../lib/data/sample';
import schema from '../../data/schema/gamedata.schema.json';

/**
 * Offline import pipeline for Monster Hunter World game data (T013, FR-007/FR-008).
 *
 * `buildBundle` transforms a source dataset into our versioned, provenance-stamped
 * bundle; `validateBundle` checks it against the published JSON Schema (Game-Data
 * Integrity); `writeBundle` persists it under data/<title>/<version>/.
 *
 * NOTE: the source is currently the curated sample dataset (a stand-in). Replace
 * `readSource()` with a fetch + transform of an open community dataset/API (e.g.
 * mhw-db.com or gatheringhallstudios/MHWorldData) — the schema + provenance
 * contract below stays the same.
 */

export interface Provenance {
  source: string;
  sourceVersion?: string;
  importedAt: string;
  license?: string;
}

export interface Bundle extends GameData {
  provenance: Provenance;
}

function readSource(): GameData {
  return sampleMHWorld;
}

export function buildBundle(importedAt: string): Bundle {
  const src = readSource();
  return {
    title: src.title,
    provenance: {
      source: 'bundled-sample (placeholder for mhw-db.com / MHWorldData import)',
      sourceVersion: src.title.dataVersion,
      importedAt,
      license: 'TBD — verify upstream license before shipping real data',
    },
    skills: src.skills,
    weapons: src.weapons,
    armor: src.armor,
    decorations: src.decorations,
    charms: src.charms,
    bonuses: src.bonuses,
  };
}

export function validateBundle(bundle: unknown): { valid: boolean; errors: string[] } {
  const ajv = new Ajv({ allErrors: true });
  const validate = ajv.compile(schema);
  const valid = validate(bundle) === true;
  const errors = (validate.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message ?? ''}`.trim());
  return { valid, errors };
}

export async function writeBundle(bundle: Bundle, baseDir: string): Promise<string> {
  const { writeFile, mkdir } = await import('node:fs/promises');
  const { join } = await import('node:path');
  const dir = join(baseDir, bundle.title.id, bundle.title.dataVersion);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'gamedata.json'), JSON.stringify(bundle, null, 2) + '\n');
  await writeFile(join(dir, 'provenance.json'), JSON.stringify(bundle.provenance, null, 2) + '\n');
  return dir;
}

async function main(): Promise<void> {
  const bundle = buildBundle(new Date().toISOString());
  const { valid, errors } = validateBundle(bundle);
  if (!valid) {
    console.error('❌ Game-data schema validation failed:\n' + errors.join('\n'));
    process.exit(1);
  }
  const dir = await writeBundle(bundle, 'data');
  console.log(`✅ Wrote schema-valid bundle + provenance to ${dir}/`);
}

// Run only when executed as a script (not when imported by tests).
if (process.argv[1]?.includes('import-data')) {
  void main();
}
