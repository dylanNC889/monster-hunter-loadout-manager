'use client';

import { useState } from 'react';
import { matchesQuery } from '../../lib/data/filter';

interface Option {
  id: string;
  name: string;
  hint?: string;
  /** Extra searchable text (e.g. granted skill names) not shown in the label. */
  keywords?: string;
}

interface GearPickerProps {
  label: string;
  options: Option[];
  value: string | null;
  onChange: (id: string | null) => void;
  /** Show a text filter above the dropdown (FR-010). */
  searchable?: boolean;
}

/** Accessible labeled dropdown for choosing a single gear piece (or none),
 *  with an optional search box that filters by name, hint, or granted skill. */
export function GearPicker({ label, options, value, onChange, searchable = false }: GearPickerProps) {
  const [query, setQuery] = useState('');

  const filtered =
    searchable && query.trim()
      ? options.filter((o) => matchesQuery(`${o.name} ${o.hint ?? ''} ${o.keywords ?? ''}`, query))
      : options;

  // Keep the currently selected option available even if it's filtered out.
  const shown =
    value && !filtered.some((o) => o.id === value)
      ? [...filtered, ...options.filter((o) => o.id === value)]
      : filtered;

  return (
    <div className="picker">
      <span className="picker-label">{label}</span>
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
      <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} aria-label={label}>
        <option value="">— none —</option>
        {shown.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
            {o.hint ? ` — ${o.hint}` : ''}
          </option>
        ))}
      </select>
    </div>
  );
}
