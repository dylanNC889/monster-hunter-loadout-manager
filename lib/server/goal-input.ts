import { type Selection } from '../domain/types';
import { getGameIndex } from '../data/registry';
import { validateSelection } from '../domain/validate';

/**
 * Validate a goal's target build before persisting (FR-001, FR-002). A goal captures
 * a real, valid build for its title — same slot-fit/validity rules as a loadout — so
 * it reuses the pure domain validation, resolved against the goal's own title.
 */

export interface GoalInput {
  name: string;
  titleId: string;
  dataVersion: string | null;
  selection: Selection;
}

export type GoalParseResult = { ok: true; value: GoalInput } | { ok: false; errors: string[] };

export function parseGoalInput(body: unknown): GoalParseResult {
  if (!body || typeof body !== 'object') return { ok: false, errors: ['Body must be a JSON object'] };
  const b = body as Record<string, unknown>;

  const errors: string[] = [];
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  if (!name) errors.push('name is required');
  const titleId = typeof b.titleId === 'string' ? b.titleId : '';
  if (!titleId) errors.push('titleId is required');
  if (!b.selection || typeof b.selection !== 'object') errors.push('selection is required');
  if (errors.length) return { ok: false, errors };

  const idx = getGameIndex(titleId);
  if (!idx) return { ok: false, errors: [`Unknown titleId: ${titleId}`] };

  const selection = b.selection as Selection;
  const validation = validateSelection(selection, idx);
  if (!validation.valid) {
    return { ok: false, errors: validation.errors.map((e) => `${e.location}: ${e.message}`) };
  }

  return {
    ok: true,
    value: {
      name,
      titleId,
      dataVersion: typeof b.dataVersion === 'string' ? b.dataVersion : idx.data.title.dataVersion,
      selection,
    },
  };
}
