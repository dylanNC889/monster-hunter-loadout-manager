import type { GameIndex, Selection, ValidationError, ValidationResult } from './types';
import { ARMOR_SLOTS } from './types';

/**
 * Validate a selection against the game data: decoration slot-fit, slot counts,
 * and referential integrity. Partial builds (missing pieces / empty slots) are
 * allowed — they produce no errors.
 */
export function validateSelection(selection: Selection, idx: GameIndex): ValidationResult {
  const errors: ValidationError[] = [];

  const checkDecorations = (slots: number[], decoIds: (string | null)[], location: string): void => {
    if (decoIds.length > slots.length) {
      errors.push({
        code: 'TOO_MANY_DECORATIONS',
        message: `${decoIds.length} decorations placed but only ${slots.length} slot(s) available`,
        location,
      });
    }
    decoIds.forEach((id, i) => {
      if (!id) return;
      const deco = idx.decoration.get(id);
      if (!deco) {
        errors.push({
          code: 'UNKNOWN_ENTITY',
          message: `Unknown decoration "${id}"`,
          location: `${location}.decorations[${i}]`,
        });
        return;
      }
      const slotSize = slots[i];
      if (slotSize === undefined) return; // excess entries already flagged above
      if (deco.size > slotSize) {
        errors.push({
          code: 'DECORATION_TOO_LARGE',
          message: `Decoration "${deco.name}" (size ${deco.size}) does not fit a size-${slotSize} slot`,
          location: `${location}.decorations[${i}]`,
        });
      }
    });
  };

  if (selection.weapon) {
    const w = idx.weapon.get(selection.weapon.id);
    if (!w) {
      errors.push({ code: 'UNKNOWN_ENTITY', message: `Unknown weapon "${selection.weapon.id}"`, location: 'weapon' });
    } else {
      checkDecorations(w.slots, selection.weapon.decorations, 'weapon');
    }
  }

  for (const slot of ARMOR_SLOTS) {
    const sel = selection.armor[slot];
    if (!sel) continue;
    const piece = idx.armor.get(sel.id);
    if (!piece) {
      errors.push({ code: 'UNKNOWN_ENTITY', message: `Unknown armor "${sel.id}"`, location: `armor.${slot}` });
      continue;
    }
    checkDecorations(piece.decorationSlots, sel.decorations, `armor.${slot}`);
  }

  if (selection.charm && !idx.charm.get(selection.charm.id)) {
    errors.push({ code: 'UNKNOWN_ENTITY', message: `Unknown charm "${selection.charm.id}"`, location: 'charm' });
  }

  return { valid: errors.length === 0, errors };
}
