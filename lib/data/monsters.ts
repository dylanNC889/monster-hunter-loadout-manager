import type { MonstersBundle } from '../domain/guess/types';
import { mhWorldMonsters } from '../../data/mh-world/monsters-current';

/**
 * Read-only monster facts for Guess the Monster, per title. This module statically imports
 * the monsters bundle, so it must be imported ONLY from the `/guess` route — Next then
 * code-splits it into that route's chunk and the other sections never load it (FR-001,
 * SC-004). A title with no monster data returns null (FR-013).
 */
const MONSTERS: Record<string, MonstersBundle> = {
  [mhWorldMonsters.title.id]: mhWorldMonsters,
};

export function hasMonsters(titleId: string): boolean {
  return titleId in MONSTERS;
}

export function getMonsters(titleId: string): MonstersBundle | null {
  return MONSTERS[titleId] ?? null;
}
