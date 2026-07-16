import { useMemo, useState } from 'react';
import { matchesQuery } from '../../lib/data/filter';

export interface Option {
  id: string;
  name: string;
  /** Small right-aligned tag, e.g. a set name or 'size 4'. */
  hint?: string;
  /** Extra searchable text (e.g. granted skill names) not shown in the label. */
  keywords?: string;
  /** Display label of the category this option belongs to (e.g. 'Great Sword'). */
  group?: string;
  /** Drives the rarity chip, the rarity sort, and the rarity filter. */
  rarity?: number;
  /** Decoration slot sizes provided; drives pips, slot sorts, and the slot filter. */
  slots?: number[];
  /** Secondary line for the rich list, e.g. the skills the gear grants. */
  detail?: string;
  /** Extra numeric metrics available to sorts, e.g. { attack, affinity, defense }. */
  metrics?: Record<string, number>;
  /** Skill ids the gear grants; drives the skill filter. */
  skillIds?: string[];
  /** Element, e.g. 'Fire'; drives the element filter. */
  element?: string;
}

/** A selectable sort. `key` is 'name', 'rarity', 'slots', 'slotLevels', or a metric key. */
export interface SortDef {
  key: string;
  label: string;
}

export interface FilterConfig {
  /** Enable a "grants skill" filter with these options. */
  skills?: { id: string; name: string }[];
  /** Enable a minimum-rarity filter. */
  rarity?: boolean;
  /** Enable a "has a slot of at least size N" filter. */
  slots?: boolean;
  /** Enable an element filter with these values. */
  elements?: string[];
}

export interface PickerModelOptions {
  searchable?: boolean;
  groupNoun?: string;
  groupOrder?: readonly string[];
  /** Sorts offered; defaults to rarity then name. First is the default. */
  sorts?: SortDef[];
  /** Advanced filters offered behind the "More filters" toggle. */
  filters?: FilterConfig;
}

const ALL = '__all__';
const NONE = '__none__';
const DEFAULT_SORTS: SortDef[] = [
  { key: 'rarity', label: 'Rarity (high → low)' },
  { key: 'name', label: 'Name (A–Z)' },
];

/** The value a sort key reads from an option. Missing → sorts last under desc. */
function sortValue(o: Option, key: string): number | string {
  switch (key) {
    case 'name':
      return o.name;
    case 'rarity':
      return o.rarity ?? -Infinity;
    case 'slots':
      return o.slots?.length ?? -Infinity;
    case 'slotLevels':
      return o.slots?.reduce((a, b) => a + b, 0) ?? -Infinity;
    default:
      return o.metrics?.[key] ?? -Infinity;
  }
}

/**
 * Shared filter / narrow / sort logic for the gear pickers, so the dropdown
 * (`GearPicker`, decoration slots) and the rich list (`GearListbox`, main gear
 * slots) can never drift apart. Behaviour is covered by the e2e suites for both.
 */
export function usePickerModel(
  options: Option[],
  value: string | null,
  { searchable = false, groupNoun, groupOrder, sorts = DEFAULT_SORTS, filters }: PickerModelOptions,
) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>(ALL);
  const [sort, setSort] = useState<string>(sorts[0]?.key ?? 'name');

  // Advanced-filter state. Rarity is a min/max pair: equal = one rarity, different
  // = a range, either at 0 = open on that end.
  const [skill, setSkill] = useState<string>(ALL);
  const [minRarity, setMinRarity] = useState(0);
  const [maxRarity, setMaxRarity] = useState(0);
  const [minSlot, setMinSlot] = useState(0);
  const [element, setElement] = useState<string>(ALL);

  // A title whose data carries no rarity (MH Rise) just sorts by name.
  const hasRarity = useMemo(() => options.some((o) => typeof o.rarity === 'number'), [options]);
  const activeSortKey = hasRarity ? sort : 'name';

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

  let pool =
    showCategories && activeCategory !== ALL
      ? options.filter((o) => o.group === activeCategory)
      : options;

  if (searchable && query.trim()) {
    pool = pool.filter((o) => matchesQuery(`${o.name} ${o.hint ?? ''} ${o.keywords ?? ''}`, query));
  }
  if (filters?.skills && skill !== ALL) {
    pool = pool.filter((o) => o.skillIds?.includes(skill));
  }
  if (filters?.rarity && minRarity > 0) {
    pool = pool.filter((o) => (o.rarity ?? 0) >= minRarity);
  }
  if (filters?.rarity && maxRarity > 0) {
    pool = pool.filter((o) => (o.rarity ?? 0) <= maxRarity);
  }
  if (filters?.slots && minSlot > 0) {
    pool = pool.filter((o) => (o.slots ?? []).some((s) => s >= minSlot));
  }
  if (filters?.elements && element !== ALL) {
    pool = element === NONE ? pool.filter((o) => !o.element) : pool.filter((o) => o.element === element);
  }

  // Keep the currently selected option available even if narrowed or filtered out.
  const available =
    value && !pool.some((o) => o.id === value)
      ? [...pool, ...options.filter((o) => o.id === value)]
      : pool;

  const shown = [...available].sort((a, b) => {
    if (activeSortKey === 'name') return a.name.localeCompare(b.name);
    const av = sortValue(a, activeSortKey);
    const bv = sortValue(b, activeSortKey);
    // Numeric sorts run high → low; ties fall back to name.
    return (Number(bv) - Number(av)) || a.name.localeCompare(b.name);
  });

  const activeFilterCount =
    (filters?.skills && skill !== ALL ? 1 : 0) +
    (filters?.rarity && (minRarity > 0 || maxRarity > 0) ? 1 : 0) +
    (filters?.slots && minSlot > 0 ? 1 : 0) +
    (filters?.elements && element !== ALL ? 1 : 0);

  function clearFilters() {
    setSkill(ALL);
    setMinRarity(0);
    setMaxRarity(0);
    setMinSlot(0);
    setElement(ALL);
  }

  return {
    query,
    setQuery,
    category: activeCategory,
    setCategory,
    sort: activeSortKey,
    setSort,
    sorts,
    groups,
    showCategories,
    hasRarity,
    shown,
    // advanced filters
    skill,
    setSkill,
    minRarity,
    setMinRarity,
    maxRarity,
    setMaxRarity,
    minSlot,
    setMinSlot,
    element,
    setElement,
    activeFilterCount,
    clearFilters,
  };
}

/** Coarse rarity band (1–5) for chip colouring; higher is rarer. */
export function rarityTier(rarity: number): number {
  if (rarity >= 11) return 5;
  if (rarity >= 9) return 4;
  if (rarity >= 7) return 3;
  if (rarity >= 4) return 2;
  return 1;
}

export const FILTER_ALL = ALL;
/** Element-filter value for "no element" (raw weapons). */
export const FILTER_NONE = NONE;
