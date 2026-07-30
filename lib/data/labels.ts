/**
 * Display labels for grouping gear in the pickers. Presentation only — the domain
 * never reads these. Raw values stay title-specific and live in the data.
 */

/** Words kept lowercase inside a title-cased slug (never the first word). */
const MINOR_WORDS = new Set(['and', 'of', 'the', 'a', 'an']);

/** `great-sword` → `Great Sword`; `sword-and-shield` → `Sword and Shield`. */
export function titleCaseSlug(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((word, i) =>
      i > 0 && MINOR_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(' ');
}

/** `bow` → `Bow`; `light-bowgun` → `Light Bowgun`. */
export function weaponTypeLabel(type: string): string {
  return titleCaseSlug(type);
}

const RANK_LABELS: Record<string, string> = {
  low: 'Low Rank',
  high: 'High Rank',
  master: 'Master Rank',
};

/** `master` → `Master Rank`. Unknown ranks fall back to title case. */
export function armorRankLabel(rank: string): string {
  return RANK_LABELS[rank] ?? titleCaseSlug(rank);
}

/** Progression order, so ranks never sort alphabetically (High before Low). */
export const ARMOR_RANK_ORDER: readonly string[] = [
  RANK_LABELS.low,
  RANK_LABELS.high,
  RANK_LABELS.master,
].filter((r): r is string => Boolean(r));
