'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import {
  FILTER_ALL,
  FILTER_NONE,
  rarityTier,
  usePickerModel,
  type FilterConfig,
  type Option,
  type SortDef,
} from './picker-model';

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
  /** Sorts offered in the sort dropdown; defaults to rarity then name. */
  sorts?: SortDef[];
  /** Advanced filters revealed behind the "More filters" toggle. */
  filters?: FilterConfig;
  /** Label of the "clear selection" row. */
  emptyLabel?: string;
}

/** Fixed row height (px), so the list can virtualize without measuring each row. */
const ROW_H = 46;
const VIEW_H = 320; // matches the .gear-listbox max-height
const OVERSCAN = 4;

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
 * Rich, accessible single-select list for the main gear slots. Each row shows the
 * gear's rarity, decoration slots, and granted skills at a glance. The full list
 * is scrollable -- rows are virtualized (only those in view are in the DOM), so a
 * 3544-item weapon list stays light for the browser and assistive tech.
 *
 * Basic controls (category, sort, search) sit above the list; the advanced filters
 * (skill, rarity, slots, element) hide behind a "More filters" toggle. Keyboard: a
 * focusable listbox drives selection with aria-activedescendant.
 */
export function GearListbox({
  label,
  options,
  value,
  onChange,
  groupNoun,
  groupOrder,
  sorts,
  filters,
  emptyLabel = '— None —',
}: GearListboxProps) {
  const model = usePickerModel(options, value, { searchable: true, groupNoun, groupOrder, sorts, filters });
  const baseId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [scrollTop, setScrollTop] = useState(0);
  // Which rarity handle was touched last, so it sits on top when they overlap.
  const [activeHandle, setActiveHandle] = useState<'min' | 'max'>('max');

  const list = model.shown;
  const totalRows = list.length + 1; // index 0 is the None row
  const optionId = (i: number) => `${baseId}-opt-${i}`;
  // Full-list index of the current selection (0 = None).
  const selectedRow = value ? list.findIndex((o) => o.id === value) + 1 : 0;

  const [active, setActive] = useState(0);
  // Keep the highlight on the selection and in bounds as the list filters.
  useEffect(() => {
    setActive(selectedRow >= 0 ? selectedRow : 0);
    setScrollTop(0);
    if (listRef.current) listRef.current.scrollTop = 0;
  }, [selectedRow, totalRows]);

  // Virtualization window, always widened to include the active row so
  // aria-activedescendant references something that exists in the DOM.
  let start = Math.max(0, Math.floor(scrollTop / ROW_H) - OVERSCAN);
  let end = Math.min(totalRows, Math.ceil((scrollTop + VIEW_H) / ROW_H) + OVERSCAN);
  start = Math.min(start, active);
  end = Math.max(end, active + 1);

  // Reveal the active row after keyboard moves.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    const top = active * ROW_H;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + ROW_H > el.scrollTop + el.clientHeight) el.scrollTop = top + ROW_H - el.clientHeight;
  }, [active]);

  function commit(index: number) {
    onChange(index === 0 ? null : (list[index - 1]?.id ?? null));
  }

  function onKeyDown(e: React.KeyboardEvent) {
    let next = active;
    if (e.key === 'ArrowDown') next = Math.min(totalRows - 1, active + 1);
    else if (e.key === 'ArrowUp') next = Math.max(0, active - 1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = totalRows - 1;
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      commit(active);
      return;
    } else return;
    e.preventDefault();
    setActive(next);
  }

  // Rarity is a two-handle range slider. Model state keeps 0 = "no bound", so a
  // handle parked at the extreme means no filtering on that end.
  const rarities = options.map((o) => o.rarity).filter((r): r is number => typeof r === 'number');
  const rarityMin = rarities.length ? Math.min(...rarities) : 0;
  const rarityMax = rarities.length ? Math.max(...rarities) : 0;
  const rLow = model.minRarity || rarityMin;
  const rHigh = model.maxRarity || rarityMax;
  const rPct = (v: number) => (rarityMax > rarityMin ? ((v - rarityMin) / (rarityMax - rarityMin)) * 100 : 0);
  const setLow = (v: number) => {
    const nv = Math.min(v, rHigh);
    model.setMinRarity(nv <= rarityMin ? 0 : nv);
  };
  const setHigh = (v: number) => {
    const nv = Math.max(v, rLow);
    model.setMaxRarity(nv >= rarityMax ? 0 : nv);
  };
  // The last-touched handle is raised so it can be dragged off an overlap. When
  // both sit at the ceiling the max handle can't move up, so keep min on top there.
  const overlapping = rLow === rHigh;
  const minZ = overlapping ? (rHigh === rarityMax ? 4 : 3) : activeHandle === 'min' ? 4 : 3;
  const maxZ = overlapping ? (rHigh === rarityMax ? 3 : 4) : activeHandle === 'max' ? 4 : 3;

  const rows: React.ReactNode[] = [];
  for (let i = start; i < end; i++) {
    if (i === 0) {
      rows.push(
        <div
          key="none"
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
        </div>,
      );
      continue;
    }
    const o = list[i - 1];
    if (!o) continue;
    rows.push(
      <div
        key={o.id}
        id={optionId(i)}
        data-id={o.id}
        role="option"
        aria-selected={o.id === value}
        aria-label={typeof o.rarity === 'number' ? `${o.name}, rarity ${o.rarity}` : o.name}
        className={`gear-option${active === i ? ' active' : ''}${o.id === value ? ' selected' : ''}`}
        onClick={() => {
          setActive(i);
          commit(i);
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
      </div>,
    );
  }

  const panelId = `${baseId}-filters`;
  const hasAdvanced = Boolean(
    filters?.skills || filters?.rarity || filters?.slots || filters?.elements,
  );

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
            <option value={FILTER_ALL}>All {groupNoun}s</option>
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
        <input
          type="search"
          className="gear-search"
          placeholder={`Filter ${label.toLowerCase()}…`}
          value={model.query}
          onChange={(e) => model.setQuery(e.target.value)}
          aria-label={`Filter ${label} by name or skill`}
        />
        {hasAdvanced && (
          <button
            type="button"
            className={`more-filters${model.activeFilterCount > 0 ? ' has-active' : ''}`}
            aria-expanded={filtersOpen}
            aria-controls={panelId}
            onClick={() => setFiltersOpen((o) => !o)}
          >
            More filters{model.activeFilterCount > 0 ? ` (${model.activeFilterCount})` : ''}
          </button>
        )}
      </div>

      {hasAdvanced && filtersOpen && (
        <div id={panelId} className="filter-panel">
          {filters?.skills && (
            <label className="filter-field">
              <span className="small">Grants skill</span>
              <select
                value={model.skill}
                onChange={(e) => model.setSkill(e.target.value)}
                aria-label={`${label} skill filter`}
              >
                <option value={FILTER_ALL}>Any skill</option>
                {filters.skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {filters?.rarity && rarityMax > rarityMin && (
            <div className="filter-field rarity-range">
              <span className="small">
                Rarity {rLow === rHigh ? `R${rLow}` : `R${rLow}–R${rHigh}`}
              </span>
              <div className="range-track">
                <div className="range-rail" />
                <div className="range-fill" style={{ left: `${rPct(rLow)}%`, right: `${100 - rPct(rHigh)}%` }} />
                <input
                  type="range"
                  min={rarityMin}
                  max={rarityMax}
                  step={1}
                  value={rLow}
                  style={{ zIndex: minZ }}
                  onPointerDown={() => setActiveHandle('min')}
                  onFocus={() => setActiveHandle('min')}
                  onChange={(e) => setLow(Number(e.target.value))}
                  aria-label={`${label} minimum rarity`}
                />
                <input
                  type="range"
                  min={rarityMin}
                  max={rarityMax}
                  step={1}
                  value={rHigh}
                  style={{ zIndex: maxZ }}
                  onPointerDown={() => setActiveHandle('max')}
                  onFocus={() => setActiveHandle('max')}
                  onChange={(e) => setHigh(Number(e.target.value))}
                  aria-label={`${label} maximum rarity`}
                />
              </div>
            </div>
          )}
          {filters?.slots && (
            <label className="filter-field">
              <span className="small">Min slot</span>
              <select
                value={model.minSlot}
                onChange={(e) => model.setMinSlot(Number(e.target.value))}
                aria-label={`${label} minimum slot`}
              >
                <option value={0}>Any slot</option>
                {[1, 2, 3, 4].map((s) => (
                  <option key={s} value={s}>
                    Size {s}+
                  </option>
                ))}
              </select>
            </label>
          )}
          {filters?.elements && filters.elements.length > 0 && (
            <label className="filter-field">
              <span className="small">Element</span>
              <select
                value={model.element}
                onChange={(e) => model.setElement(e.target.value)}
                aria-label={`${label} element`}
              >
                <option value={FILTER_ALL}>Any element</option>
                <option value={FILTER_NONE}>None (raw)</option>
                {filters.elements.map((el) => (
                  <option key={el} value={el}>
                    {el}
                  </option>
                ))}
              </select>
            </label>
          )}
          {model.activeFilterCount > 0 && (
            <button type="button" className="clear-filters" onClick={model.clearFilters}>
              Clear filters
            </button>
          )}
        </div>
      )}

      <div
        ref={listRef}
        className="gear-listbox"
        role="listbox"
        tabIndex={0}
        aria-label={label}
        aria-activedescendant={optionId(active)}
        onKeyDown={onKeyDown}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      >
        <div style={{ height: totalRows * ROW_H, position: 'relative' }}>
          <div style={{ position: 'absolute', top: start * ROW_H, left: 0, right: 0 }}>{rows}</div>
        </div>
        {list.length === 0 && <p className="gear-listbox-empty muted small">No matches.</p>}
      </div>

      <span className="picker-count small muted">
        {list.length} {list.length === 1 ? 'option' : 'options'}
      </span>
    </div>
  );
}
