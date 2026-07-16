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
  /** Drives the "Rarity" sort and the rarity chip. Options without it sort last. */
  rarity?: number;
  /** Decoration slot sizes the gear provides, rendered as pips in the rich list. */
  slots?: number[];
  /** Secondary line for the rich list, e.g. the skills the gear grants. */
  detail?: string;
}

export type SortKey = 'rarity' | 'name';

export interface PickerModelOptions {
  searchable?: boolean;
  groupNoun?: string;
  groupOrder?: readonly string[];
}

const ALL = '__all__';

/**
 * Shared filter / narrow / sort logic for the gear pickers, so the dropdown
 * (`GearPicker`, used by decoration slots) and the rich list (`GearListbox`, used
 * by the main gear slots) can never drift apart. Behaviour is covered by the e2e
 * suites for both.
 */
export function usePickerModel(
  options: Option[],
  value: string | null,
  { searchable = false, groupNoun, groupOrder }: PickerModelOptions,
) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>(ALL);
  const [sort, setSort] = useState<SortKey>('rarity');

  // A title whose data carries no rarity (MH Rise) just sorts by name.
  const hasRarity = useMemo(() => options.some((o) => typeof o.rarity === 'number'), [options]);
  const activeSort: SortKey = hasRarity ? sort : 'name';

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
  const available =
    value && !filtered.some((o) => o.id === value)
      ? [...filtered, ...options.filter((o) => o.id === value)]
      : filtered;

  // Endgame gear first by default; ties (and rarity-less data) fall back to name.
  const shown = [...available].sort((a, b) =>
    activeSort === 'name'
      ? a.name.localeCompare(b.name)
      : (b.rarity ?? -1) - (a.rarity ?? -1) || a.name.localeCompare(b.name),
  );

  return {
    query,
    setQuery,
    category: activeCategory,
    setCategory,
    sort: activeSort,
    setSort,
    groups,
    showCategories,
    hasRarity,
    shown,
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
