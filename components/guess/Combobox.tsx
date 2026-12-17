'use client';

import { useEffect, useId, useRef, useState } from 'react';

export interface ComboOption {
  id: string;
  label: string;
  /** Shown after the label, e.g. "asked: Yes". */
  note?: string;
  /** Listed but not pickable (already asked / already guessed). */
  disabled?: boolean;
}

interface ComboboxProps {
  label: string;
  placeholder: string;
  /** Options for the current text. Called on every keystroke, so keep it cheap. */
  optionsFor: (query: string) => ComboOption[];
  onPick: (id: string) => void;
  /** Show the list while the box is empty (e.g. starter questions). */
  showWhenEmpty?: boolean;
  /** Text when the query matches nothing. */
  emptyText: string;
  /** Button next to the box; picks the highlighted option. */
  buttonLabel: string;
}

/**
 * Editable combobox with a list of suggestions (WAI-ARIA 1.2 combobox pattern): focus stays in
 * the text box, arrows move the highlight (aria-activedescendant), Enter or the button picks it,
 * Escape clears. The first pickable option is highlighted by default, so "fir" + Enter works.
 */
export function Combobox({
  label,
  placeholder,
  optionsFor,
  onPick,
  showWhenEmpty = false,
  emptyText,
  buttonLabel,
}: ComboboxProps) {
  const baseId = useId();
  const inputId = `${baseId}-input`;
  const listId = `${baseId}-list`;
  const optionId = (i: number) => `${baseId}-opt-${i}`;
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const options = optionsFor(query);
  const open = query.trim() !== '' || showWhenEmpty;
  const firstPickable = options.findIndex((o) => !o.disabled);

  // New text → highlight the first option that can be picked.
  useEffect(() => {
    setActive(Math.max(0, firstPickable));
  }, [query, firstPickable]);

  // Keep the highlighted row in view.
  useEffect(() => {
    const el = document.getElementById(optionId(active));
    el?.scrollIntoView?.({ block: 'nearest' });
    // optionId is derived from baseId, which is stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  function pick(index: number) {
    const option = options[index];
    if (!option || option.disabled) return;
    onPick(option.id);
    setQuery('');
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => Math.min(options.length - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      pick(active);
    } else if (e.key === 'Escape') {
      setQuery('');
    }
  }

  const showList = open && options.length > 0;
  const activeOption = showList ? options[active] : undefined;

  return (
    <div className="combo">
      <label htmlFor={inputId} className="combo-label">
        {label}
      </label>
      <div className="combo-row">
        <input
          id={inputId}
          type="text"
          role="combobox"
          className="combo-input"
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={activeOption ? optionId(active) : undefined}
          autoComplete="off"
          spellCheck={false}
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
        />
        <button
          type="button"
          className="combo-button"
          onClick={() => pick(active)}
          disabled={!activeOption || activeOption.disabled}
        >
          {buttonLabel}
        </button>
      </div>
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        className="combo-list"
        ref={listRef}
        hidden={!showList}
      >
        {showList &&
          options.map((o, i) => (
            <li
              key={o.id}
              id={optionId(i)}
              role="option"
              aria-selected={i === active}
              aria-disabled={o.disabled || undefined}
              className={`combo-option${i === active ? ' active' : ''}${o.disabled ? ' disabled' : ''}`}
              // mousedown keeps focus in the input; click picks
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(i)}
            >
              <span>{o.label}</span>
              {o.note && <span className="combo-note">{o.note}</span>}
            </li>
          ))}
      </ul>
      {open && options.length === 0 && (
        <p className="muted small combo-empty" role="status">
          {emptyText}
        </p>
      )}
    </div>
  );
}
