import { ARMOR_SLOTS, type GameIndex, type PieceSelection, type Selection } from '../domain/types';

/**
 * Stale-gear handling for loadouts saved against an older game-data version (T056).
 *
 * Game data is re-imported over time and entity ids can disappear. Opening such a
 * loadout must say so plainly rather than render a blank picker beside a build
 * that merely claims to be invalid.
 *
 * Pure: takes the game index, returns findings. No IO, no framework.
 */

export type MissingKind = 'weapon' | 'armor' | 'charm' | 'decoration';

export interface MissingEntity {
  /** Where it sat, e.g. `weapon`, `armor.head`, `armor.head.decorations[1]`. */
  location: string;
  /** The id that no longer resolves. */
  id: string;
  kind: MissingKind;
}

/** True when a loadout was saved against a different data version than the one loaded. */
export function isStaleVersion(savedVersion: string | null, currentVersion: string): boolean {
  return savedVersion !== null && savedVersion !== currentVersion;
}

function missingDecorations(
  piece: PieceSelection,
  where: string,
  idx: GameIndex,
  out: MissingEntity[],
): void {
  piece.decorations.forEach((decoId, i) => {
    if (decoId && !idx.decoration.has(decoId)) {
      out.push({ location: `${where}.decorations[${i}]`, id: decoId, kind: 'decoration' });
    }
  });
}

/** Every id in `selection` that the current game data no longer knows about. */
export function findMissingEntities(selection: Selection, idx: GameIndex): MissingEntity[] {
  const missing: MissingEntity[] = [];

  if (selection.weapon) {
    if (idx.weapon.has(selection.weapon.id)) {
      missingDecorations(selection.weapon, 'weapon', idx, missing);
    } else {
      missing.push({ location: 'weapon', id: selection.weapon.id, kind: 'weapon' });
    }
  }

  for (const slot of ARMOR_SLOTS) {
    const sel = selection.armor[slot];
    if (!sel) continue;
    if (idx.armor.has(sel.id)) {
      missingDecorations(sel, `armor.${slot}`, idx, missing);
    } else {
      missing.push({ location: `armor.${slot}`, id: sel.id, kind: 'armor' });
    }
  }

  if (selection.charm && !idx.charm.has(selection.charm.id)) {
    missing.push({ location: 'charm', id: selection.charm.id, kind: 'charm' });
  }

  return missing;
}

/** Drop a decoration that no longer exists, and re-fit the slot count to the piece. */
function pruneDecorations(piece: PieceSelection, slotCount: number, idx: GameIndex): PieceSelection {
  const decorations = Array.from({ length: slotCount }, (_, i) => {
    const decoId = piece.decorations[i] ?? null;
    return decoId && idx.decoration.has(decoId) ? decoId : null;
  });
  return { ...piece, decorations };
}

/**
 * Remove everything the current data no longer knows about, so the rest of the
 * build still computes. A piece whose slot count shrank also loses the decorations
 * that no longer fit.
 */
export function pruneMissing(selection: Selection, idx: GameIndex): Selection {
  const weaponDef = selection.weapon ? idx.weapon.get(selection.weapon.id) : undefined;
  const weapon =
    selection.weapon && weaponDef
      ? pruneDecorations(selection.weapon, weaponDef.slots.length, idx)
      : null;

  const armor: Selection['armor'] = {};
  for (const slot of ARMOR_SLOTS) {
    const sel = selection.armor[slot];
    if (!sel) continue;
    const piece = idx.armor.get(sel.id);
    armor[slot] = piece ? pruneDecorations(sel, piece.decorationSlots.length, idx) : null;
  }

  const charm = selection.charm && idx.charm.has(selection.charm.id) ? selection.charm : null;

  return { weapon, armor, charm };
}

/** Human-readable summary, e.g. `weapon, armor.head`. */
export function describeMissing(missing: MissingEntity[]): string {
  return missing.map((m) => m.location).join(', ');
}
