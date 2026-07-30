import type { GameData, GameIndex, ArmorPiece, Weapon } from '../domain/types';
import { indexGameData } from '../domain/types';
import { mhWorld } from '../../data/mh-world/current';
import { sampleMHRise } from './rise';
import supplement from '../../data/mh-world/mhwd-be73622/gamedata-supplement.json';

/**
 * Feature 003 (D9): event/collab gear that MHWorldData omits at every commit but that
 * curated guide builds reference (e.g. Buff Chest α+, Adept Stormslinger). Merged
 * additively onto the MHWorldData-produced bundle — new stable ids only, so nothing
 * existing changes. The MHWorldData import (gamedata.json) stays reproducible; this
 * hand-sourced data is separate and provenance-stamped.
 */
const mhWorldWithSupplement: GameData = {
  ...mhWorld,
  armor: [...mhWorld.armor, ...((supplement.armor ?? []) as unknown as ArmorPiece[])],
  weapons: [...mhWorld.weapons, ...((supplement.weapons ?? []) as unknown as Weapon[])],
};

/**
 * The registry of supported titles. Each title is an isolated, self-contained data
 * set (FR-007/FR-009). Adding a title = add its data module + one entry here — no
 * changes to core logic (Principle V, SC-007).
 *
 * MH World is the imported, versioned bundle under `data/mh-world/` (regenerate
 * with `npm run import:mh-world`), plus the event/collab supplement. MH Rise is still
 * a hand-written sample.
 */
const TITLES: GameData[] = [mhWorldWithSupplement, sampleMHRise];

const BY_ID: Record<string, GameData> = Object.fromEntries(TITLES.map((t) => [t.title.id, t]));

export const DEFAULT_TITLE_ID = mhWorld.title.id;

export interface TitleSummary {
  id: string;
  name: string;
}

export function listTitles(): TitleSummary[] {
  return TITLES.map((t) => ({ id: t.title.id, name: t.title.name }));
}

export function hasTitle(id: string): boolean {
  return id in BY_ID;
}

export function getGameData(id: string): GameData | null {
  return BY_ID[id] ?? null;
}

export function getGameIndex(id: string): GameIndex | null {
  const data = BY_ID[id];
  return data ? indexGameData(data) : null;
}
