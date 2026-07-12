'use client';

import type { Decoration, GameIndex } from '../../lib/domain/types';
import { GearPicker } from './GearPicker';

interface DecorationSlotsProps {
  /** Which piece these slots belong to, e.g. `Weapon` or `Head`. Keeps each slot's
   *  controls uniquely labelled when several pieces are equipped at once. */
  owner: string;
  /** Slot sizes provided by the equipped piece. */
  slots: number[];
  /** Current decoration id (or null) per slot, aligned by index. */
  value: (string | null)[];
  /** All decorations available in the active title. */
  decorations: Decoration[];
  /** Resolves skill names so a slot can be filtered by the skill it grants. */
  idx: GameIndex;
  onChange: (slotIndex: number, decorationId: string | null) => void;
}

/** Biggest jewels first: in a size-4 slot the size-4 combo decorations are the point. */
const SIZE_ORDER = ['Size 4', 'Size 3', 'Size 2', 'Size 1'] as const;

/** Renders one picker per decoration slot. A slot only offers decorations of equal
 *  or smaller size (FR-005 slot-fit, enforced in the UI), narrowed by size, sorted
 *  by rarity, and searchable by name or granted skill — the same controls as the
 *  gear pickers, because a size-4 slot otherwise offers all 404 decorations. */
export function DecorationSlots({
  owner,
  slots,
  value,
  decorations,
  idx,
  onChange,
}: DecorationSlotsProps) {
  if (slots.length === 0) {
    return <p className="muted small">No decoration slots</p>;
  }

  const skillNames = (d: Decoration): string =>
    d.skills.map((g) => idx.skill.get(g.skillId)?.name ?? g.skillId).join(' ');

  return (
    <div className="deco-slots">
      {slots.map((size, i) => {
        const fitting = decorations.filter((d) => d.size <= size);
        return (
          <div key={i} className="deco-slot">
            <GearPicker
              // `Weapon slot 1`, `Head slot 2`, … — unique across the page.
              label={`${owner} slot ${i + 1}`}
              searchable
              // Only a size-2-or-bigger slot spans more than one size, and the
              // picker hides the category dropdown when there is nothing to choose.
              groupNoun="size"
              groupOrder={SIZE_ORDER}
              emptyLabel="— empty —"
              value={value[i] ?? null}
              onChange={(decorationId) => onChange(i, decorationId)}
              options={fitting.map((d) => ({
                id: d.id,
                name: d.name,
                hint: `size ${d.size}`,
                group: `Size ${d.size}`,
                rarity: d.rarity,
                keywords: skillNames(d),
              }))}
            />
            <span className="muted small">Slot {i + 1} · size {size}</span>
          </div>
        );
      })}
    </div>
  );
}
