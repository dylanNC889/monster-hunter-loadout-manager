import { type Selection } from '../domain/types';
import { getGameIndex } from '../data/registry';
import { validateSelection } from '../domain/validate';

// Server-side validation reuses the SAME pure domain logic as the client, so a
// build that fails slot-fit/validation can never be persisted (FR-005, FR-015).
// The index is resolved per title, so a build is never validated against another
// title's data (FR-009, T055).

export interface LoadoutInput {
  name: string;
  titleId: string;
  dataVersion: string | null;
  notes: string | null;
  selection: Selection;
}

export type ParseResult = { ok: true; value: LoadoutInput } | { ok: false; errors: string[] };

export function parseLoadoutInput(body: unknown): ParseResult {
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
      dataVersion: typeof b.dataVersion === 'string' ? b.dataVersion : null,
      notes: typeof b.notes === 'string' ? b.notes : null,
      selection,
    },
  };
}
