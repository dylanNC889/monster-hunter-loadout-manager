// Fidelity handling + builder-seed shaping (FR-006/010/012).
// Pure, framework-free. Used by the build-detail view (full vs partial) and by the
// open-in-builder hand-off (US3): a partial build seeds known gear with EMPTY
// decoration slots — nothing is invented (FR-012).

import type { ArmorSlot } from '../types';
import type { GuideBuild } from './types';

export function isFull(build: GuideBuild): boolean {
  return build.fidelity === 'full';
}

/** Armor slots on this build that carry no per-slot decorations (partial rendering). */
export function slotsWithoutDecorations(build: GuideBuild): ArmorSlot[] {
  return build.armor.filter((a) => !a.decorations || a.decorations.length === 0).map((a) => a.slot);
}

export interface SeedPiece {
  id: string;
  /** Aligned to the resolved gamedata piece's slots; null = empty slot (partial/unknown). */
  decorations: (string | null)[];
}
export interface BuilderSeed {
  weapon: SeedPiece | null;
  armor: Partial<Record<ArmorSlot, SeedPiece | null>>;
  charm: { id: string } | null;
  /** Chosen element for a swappable-element build (FR-010); hint for the builder. */
  element?: string;
  /** True when some referenced gear was unresolved and left out (FR-015). */
  incomplete: boolean;
}

/**
 * Shape a builder draft from a guide build (FR-011/012). Full → gear + per-slot decos;
 * partial → known gear with empty deco slots. Unresolved gear is omitted (not invented)
 * and flags `incomplete`. Never mutates the build (operates on a copy).
 */
export function toBuilderSeed(build: GuideBuild, opts?: { element?: string }): BuilderSeed {
  let incomplete = false;
  const full = isFull(build);

  const weapon: SeedPiece | null = build.weapon.refId
    ? { id: build.weapon.refId, decorations: [] }
    : ((incomplete = incomplete || build.weapon.unresolved === true), null);

  const armor: Partial<Record<ArmorSlot, SeedPiece | null>> = {};
  for (const a of build.armor) {
    if (!a.refId) {
      incomplete = true;
      continue;
    }
    const decoIds =
      full && a.decorations
        ? a.decorations.map((d) => {
            if (!d.refId) incomplete = true;
            return d.refId ?? null;
          })
        : []; // partial → empty; builder fills slots itself
    armor[a.slot] = { id: a.refId, decorations: decoIds };
  }

  const charm = build.charm?.refId ? { id: build.charm.refId } : null;
  if (build.charm && !build.charm.refId) incomplete = true;

  const element = opts?.element ?? undefined;
  return { weapon, armor, charm, element, incomplete };
}
