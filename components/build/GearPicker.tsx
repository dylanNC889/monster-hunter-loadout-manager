'use client';

import { usePickerModel, type Option } from './picker-model';

export type { Option };

interface GearPickerProps {
  label: string;
  options: Option[];
  value: string | null;
  onChange: (id: string | null) => void;
  /** Show a text filter above the dropdown (FR-010). */
  searchable?: boolean;
  /**
   * Noun for the category dropdown, e.g. 'type' or 'rank'. Supplying it turns the
   * picker into a two-step one: choose a category, then an item within it. The
   * category dropdown is hidden unless the options span more than one group, so a
   * title whose data lacks the field (MH Rise) degrades to a single dropdown.
   */
  groupNoun?: string;
  /** Categories to list first, in this order. The rest sort alphabetically. */
  groupOrder?: readonly string[];
  /** Text of the "nothing selected" option. */
  emptyLabel?: string;
}

const ALL = '__all__';

/** Accessible labeled dropdown for choosing a single gear piece (or none), with an
 *  optional category narrower and a search box that filters by name, hint, or
 *  granted skill. Plain <select>s, so keyboard nav and screen-reader support come
 *  from the platform. Used where space is tight (decoration slots); the main gear
 *  slots use the richer GearListbox. */
export function GearPicker({
  label,
  options,
  value,
  onChange,
  searchable = false,
  groupNoun,
  groupOrder,
  emptyLabel = '— none —',
}: GearPickerProps) {
  const model = usePickerModel(options, value, { searchable, groupNoun, groupOrder });

  return (
    <div className="picker">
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
            onChange={(e) => model.setSort(e.target.value)}
            aria-label={`Sort ${label}`}
          >
            {model.sorts.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        )}
        {searchable && (
          <input
            type="search"
            className="gear-search"
            placeholder={`Filter ${label.toLowerCase()}…`}
            value={model.query}
            onChange={(e) => model.setQuery(e.target.value)}
            aria-label={`Filter ${label} by name or skill`}
          />
        )}
      </div>

      <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} aria-label={label}>
        <option value="">{emptyLabel}</option>
        {model.shown.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
            {o.hint ? ` — ${o.hint}` : ''}
          </option>
        ))}
      </select>

      <span className="picker-count small muted">
        {model.shown.length} {model.shown.length === 1 ? 'option' : 'options'}
      </span>
    </div>
  );
}
