import type { GameData, GameIndex } from '../domain/types';
import { indexGameData } from '../domain/types';
import { sampleMHWorld } from './sample';
import { sampleMHRise } from './rise';

/**
 * The registry of supported titles. Each title is an isolated, self-contained data
 * set (FR-007/FR-009). Adding a title = add its data module + one entry here — no
 * changes to core logic (Principle V, SC-007).
 */
const TITLES: GameData[] = [sampleMHWorld, sampleMHRise];

const BY_ID: Record<string, GameData> = Object.fromEntries(TITLES.map((t) => [t.title.id, t]));

export const DEFAULT_TITLE_ID = sampleMHWorld.title.id;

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
