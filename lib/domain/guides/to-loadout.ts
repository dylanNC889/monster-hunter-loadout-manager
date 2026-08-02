// Map a guide build → a builder Selection for the "open in builder" / "set as goal"
// hand-offs (US3/US4, FR-011/012/013). Pure. Decorations are aligned to the resolved
// gamedata piece's actual slots; unresolved gear is left out (never invented, FR-015)
// and flags the result incomplete. Partial builds carry no decorations, so their slots
// come through empty — the builder fills them (FR-012).

import type { GameIndex, Selection, ArmorSlot, PieceSelection } from '../types';
import type { GuideBuild, DecoRef } from './types';

/** Place the build's decorations into a piece's slots by best fit (largest first),
 *  returning an array aligned to `slots` with null for empty slots. */
export function alignDecorations(slots: number[], decos: DecoRef[] | undefined): (string | null)[] {
  const out: (string | null)[] = slots.map(() => null);
  const pending = (decos ?? []).filter((d) => d.refId).slice().sort((a, b) => b.size - a.size);
  for (const d of pending) {
    let best = -1;
    for (let i = 0; i < slots.length; i++) {
      if (out[i] === null && slots[i]! >= d.size && (best === -1 || slots[i]! < slots[best]!)) best = i;
    }
    if (best >= 0) out[best] = d.refId!;
  }
  return out;
}

export interface ToLoadoutResult {
  selection: Selection;
  /** True when some referenced gear was unresolved and left out (FR-015). */
  incomplete: boolean;
}

export function guideBuildToSelection(build: GuideBuild, idx: GameIndex): ToLoadoutResult {
  let incomplete = false;

  let weapon: PieceSelection | null = null;
  if (build.weapon.refId) {
    weapon = {
      id: build.weapon.refId,
      decorations: alignDecorations(idx.weapon.get(build.weapon.refId)?.slots ?? [], build.weapon.decorations),
    };
  } else {
    incomplete = true;
  }

  const armor: Partial<Record<ArmorSlot, PieceSelection | null>> = {};
  for (const a of build.armor) {
    if (!a.refId) {
      incomplete = true;
      continue;
    }
    armor[a.slot] = {
      id: a.refId,
      decorations: alignDecorations(idx.armor.get(a.refId)?.decorationSlots ?? [], a.decorations),
    };
  }

  let charm: { id: string } | null = null;
  if (build.charm?.refId) charm = { id: build.charm.refId };
  else if (build.charm) incomplete = true;

  return { selection: { weapon, armor, charm }, incomplete };
}
