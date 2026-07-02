import type { GameData, GameIndex, Selection, BuildResult } from './types';
import { indexGameData } from './types';
import { aggregateBaseSkills, capSkills } from './skills';
import { evaluateBonuses, bonusSkillGrants } from './bonuses';
import { validateSelection } from './validate';

/**
 * Compute the full build result — capped skills (including set/group bonus
 * grants), the active bonuses, and validation — for a selection.
 *
 * Pure and synchronous: safe to run on the client for instant recalculation
 * and re-run on the server to authoritatively validate before persisting.
 * Accepts either raw GameData or a prebuilt GameIndex (reuse the index for
 * repeated recomputes to avoid re-indexing).
 */
export function computeBuild(selection: Selection, data: GameData | GameIndex): BuildResult {
  const idx: GameIndex = 'skill' in data ? data : indexGameData(data);

  const raw = aggregateBaseSkills(selection, idx);

  // Fold set/group bonus grants into the raw totals before capping.
  const bonuses = evaluateBonuses(selection, idx);
  for (const g of bonusSkillGrants(bonuses)) {
    raw.set(g.skillId, (raw.get(g.skillId) ?? 0) + g.level);
  }

  return {
    skills: capSkills(raw, idx),
    bonuses,
    validation: validateSelection(selection, idx),
  };
}
