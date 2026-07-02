'use client';

import type { Decoration } from '../../lib/domain/types';

interface DecorationSlotsProps {
  /** Slot sizes provided by the equipped piece. */
  slots: number[];
  /** Current decoration id (or null) per slot, aligned by index. */
  value: (string | null)[];
  /** All decorations available in the active title. */
  decorations: Decoration[];
  onChange: (slotIndex: number, decorationId: string | null) => void;
}

/** Renders one accessible dropdown per decoration slot; a slot only offers
 *  decorations of equal or smaller size (FR-005 slot-fit, enforced in the UI). */
export function DecorationSlots({ slots, value, decorations, onChange }: DecorationSlotsProps) {
  if (slots.length === 0) {
    return <p className="muted small">No decoration slots</p>;
  }
  return (
    <div className="deco-slots">
      {slots.map((size, i) => {
        const fitting = decorations.filter((d) => d.size <= size);
        return (
          <label key={i} className="deco-slot">
            <span className="small">Slot {i + 1} · size {size}</span>
            <select value={value[i] ?? ''} onChange={(e) => onChange(i, e.target.value || null)}>
              <option value="">— empty —</option>
              {fitting.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} (size {d.size})
                </option>
              ))}
            </select>
          </label>
        );
      })}
    </div>
  );
}
