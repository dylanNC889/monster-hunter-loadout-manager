const GREEK: Record<string, string> = { α: 'alpha', β: 'beta', γ: 'gamma' };

/** `Dragon α+` → `dragon-alpha-plus`; `Razor Sharp/Spare Shot` → `razor-sharp-spare-shot`. */
export function slug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[αβγ]/g, (ch) => GREEK[ch] ?? ch)
    .replace(/\+/g, '-plus')
    .replace(/&/g, '-and-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-|-$/g, '');
}
