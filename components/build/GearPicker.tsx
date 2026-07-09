'use client';

import { useMemo, useState } from 'react';
import { matchesQuery } from '../../lib/data/filter';

export interface Option {
  id: string;
  name: string;
  hint?: string;
  /** Extra searchable text (e.g. granted skill names) not shown in the label. */
  keywords?: string;
  /** Display label of the category this option belongs to (e.g. 'Great Sword'). */
  group?: string;
}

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
}

const ALL = '__all__';

/** Accessible labeled dropdown for choosing a single gear piece (or none), with an
 *  optional category narrower and a search box that filters by name, hint, or
 *  granted skill. Both are plain <select>s, so keyboard nav and screen-reader
 *  support come from the platform. */
export function GearPicker({
  label,
  options,
  value,
  onChange,
  searchable = false,
  groupNoun,
  groupOrder,
}: GearPickerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>(ALL);

  const groups = useMemo(() => {
    const present = new Set<string>();
    for (const o of options) if (o.group) present.add(o.group);
    const alphabetical = [...present].sort((a, b) => a.localeCompare(b));
    if (!groupOrder) return alphabetical;
    const first = groupOrder.filter((g) => present.has(g));
    return [...first, ...alphabetical.filter((g) => !first.includes(g))];
  }, [options, groupOrder]);

  const showCategories = Boolean(groupNoun) && groups.length > 1;

  // Derived, not stored: switching game title swaps the option set, and a category
  // from the old title must not silently empty the list.
  const activeCategory = category !== ALL && groups.includes(category) ? category : ALL;

  const inCategory =
    showCategories && activeCategory !== ALL
      ? options.filter((o) => o.group === activeCategory)
      : options;

  const filtered =
    searchable && query.trim()
      ? inCategory.filter((o) => matchesQuery(`${o.name} ${o.hint ?? ''} ${o.keywords ?? ''}`, query))
      : inCategory;

  // Keep the currently selected option available even if narrowed or filtered out.
  const shown =
    value && !filtered.some((o) => o.id === value)
      ? [...filtered, ...options.filter((o) => o.id === value)]
      : filtered;

  return (
    <div className="picker">
      <span className="picker-label">{label}</span>

      <div className="picker-controls">
        {showCategories && (
          <select
            className="picker-category"
            value={activeCategory}
            onChange={(e) => setCategory(e.target.value)}
            aria-label={`${label} ${groupNoun}`}
          >
            <option value={ALL}>All {groupNoun}s</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        )}
        {searchable && (
          <input
            type="search"
            className="gear-search"
            placeholder={`Filter ${label.toLowerCase()}…`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={`Filter ${label} by name or skill`}
          />
        )}
      </div>

      <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} aria-label={label}>
        <option value="">— none —</option>
        {shown.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
            {o.hint ? ` — ${o.hint}` : ''}
          </option>
        ))}
      </select>

      <span className="picker-count small muted">
        {shown.length} {shown.length === 1 ? 'option' : 'options'}
      </span>
    </div>
  );
}
