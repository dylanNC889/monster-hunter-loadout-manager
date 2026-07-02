import type { GameIndex, SkillGrant } from '../domain/types';

/** Case-insensitive substring match; a blank query matches everything. */
export function matchesQuery(text: string, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return text.toLowerCase().includes(q);
}

export interface NamedWithSkills {
  name: string;
  skills?: SkillGrant[];
}

/**
 * Filter gear by item name OR by the name of a skill it grants (FR-010).
 * Pure; skill names are resolved via the game index. Blank query returns all.
 */
export function filterGear<T extends NamedWithSkills>(items: T[], query: string, idx: GameIndex): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => {
    if (item.name.toLowerCase().includes(q)) return true;
    return (item.skills ?? []).some((g) =>
      (idx.skill.get(g.skillId)?.name ?? '').toLowerCase().includes(q),
    );
  });
}
