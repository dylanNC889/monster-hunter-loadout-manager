'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { rarityTier, usePickerModel, type Option, type SortKey } from './picker-model';

interface GearListboxProps {
  label: string;
  options: Option[];
  value: string | null;
  onChange: (id: string | null) => void;
  /** Noun for the category narrower, e.g. 'type' or 'rank'. Hidden when the options
   *  span only one group (a title whose data lacks the field degrades gracefully). */
  groupNoun?: string;
  /** Categories to list first, in this order. The rest sort alphabetically. */
  groupOrder?: readonly string[];
  /** Label of the "clear selection" row. */
  emptyLabel?: string;
}

const ALL = '__all__';
/** Max rows drawn at once; the rest are reached by narrowing or searching. Kept
 *  modest because seven of these render at once and each row is real DOM. */
const RENDER_CAP = 50;

/** One rich row: name, rarity chip, slot pips, and a skills line. */
function RarityChip({ rarity }: { rarity: number }) {
  return (
    <span className={`rarity-chip tier-${rarityTier(rarity)}`} aria-hidden="true">
      R{rarity}
    </span>
  );
}

function SlotPips({ slots }: { slots: number[] }) {
  if (slots.length === 0) return null;
  return (
    <span className="slot-pips" aria-hidden="true">
      {slots.map((size, i) => (
        <span key={i} className="slot-pip">
          {size}
        </span>
      ))}
    </span>
  );
}

/**
 * Rich, accessible single-select list for the main gear slots. The dropdown could
 * only ever show a line of text; here each row shows the gear's rarity, decoration
 * slots, and granted skills at a glance -- so a 90-item list is scannable rather
 * than a wall.
 *
 * Accessibility: a focusable listbox (role="listbox") drives selection with
 * aria-activedescendant, so arrow keys move a visible highlight and Enter/Space
 * selects, while a separate search box filters. Clicking a row selects it.
 */
export function GearListbox({
  label,
  options,
  value,
  onChange,
  groupNoun,
  groupOrder,
  emptyLabel = '— None —',
}: GearListboxProps) {
  const model = usePickerModel(options, value, { searchable: true, groupNoun, groupOrder });
  const baseId = useId();
  const listRef = useRef<HTMLDivElement>(null);

  // Cap the rendered rows: a full weapon list is 3544 items, and drawing every one
  // as a rich row bloats the DOM and stalls assistive tech. The category/search
  // controls are how you reach the rest; the count line says how many are hidden.
  const total = model.shown.length;
  const capped = model.shown.slice(0, RENDER_CAP);
  const selectedGear = value ? model.shown.find((o) => o.id === value) : undefined;
  // Keep the current selection visible even when it falls past the cap.
  const rows =
    selectedGear && !capped.some((o) => o.id === value) ? [...capped, selectedGear] : capped;
  const hidden = total - rows.length;

  // The "clear" row sits at index 0; real options follow.
  const optionId = (i: number) => `${baseId}-opt-${i}`;
  const selectedRow = value ? rows.findIndex((o) => o.id === value) + 1 : 0;

  const [active, setActive] = useState(0);
  // Keep the highlight on the selection when it exists, and in bounds as the list
  // filters. Depends on the filtered length + selected row, not on every keystroke.
  useEffect(() => {
    setActive(selectedRow >= 0 ? selectedRow : 0);
  }, [selectedRow, rows.length]);

  function move(to: number) {
    const max = rows.length; // index 0..rows.length (0 = clear row)
    const next = Math.max(0, Math.min(max, to));
    setActive(next);
    listRef.current?.querySelector(`#${CSS.escape(optionId(next))}`)?.scrollIntoView({ block: 'nearest' });
  }

  function commit(index: number) {
    onChange(index === 0 ? null : (rows[index - 1]?.id ?? null));
  }

  function onKeyDown(e: React.KeyboardEvent) {
    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        move(active + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        move(active - 1);
        break;
      case 'Home':
        e.preventDefault();
        move(0);
        break;
      case 'End':
        e.preventDefault();
        move(rows.length);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        commit(active);
        break;
    }
  }

  return (
    <div className="picker listbox-picker">
      <span className="picker-label">{label}</span>

      <div className="picker-controls">
        {model.showCategories && (
          <select
            className="picker-category"
            value={model.category}
            onChange={(e) => model.setCategory(e.target.value)}
            aria-label={`${label} ${groupNoun}`}
          >
            <option value={ALL}>All {groupNoun}s</option>
            {model.groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        )}
        {model.hasRarity && (
          <select
            className="picker-sort"
            value={model.sort}
            onChange={(e) => model.setSort(e.target.value as SortKey)}
            aria-label={`Sort ${label}`}
          >
            <option value="rarity">Rarity (high → low)</option>
            <option value="name">Name (A–Z)</option>
          </select>
        )}
        <input
          type="search"
          className="gear-search"
          placeholder={`Filter ${label.toLowerCase()}…`}
          value={model.query}
          onChange={(e) => model.setQuery(e.target.value)}
          aria-label={`Filter ${label} by name or skill`}
        />
      </div>

      <div
        ref={listRef}
        className="gear-listbox"
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={optionId(active)}
        onKeyDown={onKeyDown}
      >
        <div
          id={optionId(0)}
          role="option"
          aria-selected={value === null}
          className={`gear-option none-option${active === 0 ? ' active' : ''}${value === null ? ' selected' : ''}`}
          onClick={() => {
            setActive(0);
            commit(0);
          }}
        >
          {emptyLabel}
        </div>

        {rows.map((o, i) => {
          const index = i + 1;
          return (
            <div
              key={o.id}
              id={optionId(index)}
              data-id={o.id}
              role="option"
              aria-selected={o.id === value}
              aria-label={typeof o.rarity === 'number' ? `${o.name}, rarity ${o.rarity}` : o.name}
              className={`gear-option${active === index ? ' active' : ''}${o.id === value ? ' selected' : ''}`}
              onClick={() => {
                setActive(index);
                commit(index);
              }}
            >
              <span className="gear-option-head">
                <span className="gear-option-name">{o.name}</span>
                <span className="gear-option-tags">
                  {o.hint && <span className="gear-option-hint">{o.hint}</span>}
                  {o.slots && <SlotPips slots={o.slots} />}
                  {typeof o.rarity === 'number' && <RarityChip rarity={o.rarity} />}
                </span>
              </span>
              {o.detail && <span className="gear-option-detail">{o.detail}</span>}
            </div>
          );
        })}

        {total === 0 && <p className="gear-listbox-empty muted small">No matches.</p>}
      </div>

      <span className="picker-count small muted">
        {hidden > 0
          ? `Showing ${rows.length} of ${total} — filter to narrow`
          : `${total} ${total === 1 ? 'option' : 'options'}`}
      </span>
    </div>
  );
}
