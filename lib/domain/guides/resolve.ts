// Gear name → stable gamedata id resolver for the guides import (FR-014/FR-015).
// Pure, framework-free. Ported from the validated resolution spike (see
// specs/003-build-progression-guides/research.md, D7 + appendix). Resolves against
// GameData that is `gamedata.json ∪ gamedata-supplement.json` (D9). A ref that cannot
// be resolved returns null so the caller can flag it unresolved — never fabricated.

import type { GameData, ArmorSlot } from '../types';

const APOSTROPHES = ['"', '“', '”', '’', '‘', 'ʼ', 'ʻ', '`', "'"];
const TIER_RE = /(α\+?|β\+?|γ\+?)\s*$/u;

/** Normalize a name: lowercase, drop quotes/apostrophes, "β +"→"β+", collapse whitespace. */
export function norm(s: string): string {
  let out = (s ?? '').toLowerCase();
  for (const a of APOSTROPHES) out = out.split(a).join('');
  out = out.replace(/\s+\+/g, '+').replace(/\s+/g, ' ').trim();
  return out;
}
/** Decoration-friendly: also `+`/size-insensitive (Expert Jewel 4 ≡ Expert Jewel+ 4). */
function normNp(s: string): string {
  return norm(s).replace(/\+/g, '');
}

/** Strip transcription annotations the resolver shouldn't match on. */
export function clean(s: string): string {
  return (s ?? '')
    .replace(/\s*\[[^\]]*\]/g, '') // [Impact phial], [Agitator +2], …
    .replace(/\s*\(.*$/g, '') // trailing "( Raw 390 …"
    .replace(/\s*\*+\s*$/g, '')
    .replace(/\s*—.*$/g, '')
    .trim();
}

// Set-name abbreviation aliases (transcription shorthand → gamedata set/display root).
const ALIAS: Record<string, string> = {
  'raging brachy': 'brachydios',
  brachy: 'brachydios',
  'acid glav': 'acidic glavenus',
  glav: 'glavenus',
  narga: 'nargacuga',
  'yian garuga': 'garuga',
  beo: 'beotodus',
  goldthian: 'golden lune',
  'golden rathian': 'golden lune',
  silverlos: 'silver sol',
  'silver rathalos': 'silver sol',
  rima: 'rimeguard',
  velk: 'velkhana',
  teo: 'teostra',
  nerg: 'nergigante',
  kush: 'kushala',
  vaal: 'vaal hazak',
  zorah: 'zorah magdaros',
  horneteur: 'hornetaur', // typo
};
// Last-mile explicit maps (typos + a v12.0 rename).
const WEAPON_MAP: Record<string, string> = {
  'defender heavy bowgun': 'defender heavy bowgun v',
  'demonlord beastmaster': 'demonlord beastbuster',
  'shining wyvern blade': 'platinum dawn',
};
const DECO_MAP: Record<string, string> = {
  'hard dragon res jewel 3': 'hard dragon res jewel 4',
};

function dealias(n: string): string {
  let out = n;
  for (const [k, v] of Object.entries(ALIAS)) {
    out = out.replace(new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'g'), v);
  }
  return out;
}
function tierOf(n: string): { tier: string | null; setpart: string } {
  const m = TIER_RE.exec(n);
  return m ? { tier: m[1] ?? null, setpart: n.slice(0, m.index).trim() } : { tier: null, setpart: n };
}

export interface Resolver {
  armor(name: string, slot: ArmorSlot): string | null;
  weapon(name: string): string | null;
  charm(name: string): string | null;
  decoration(name: string): string | null;
}

/** Build a resolver over the given game data (pass gamedata ∪ supplement). */
export function buildResolver(data: GameData): Resolver {
  const armorByNorm = new Map<string, string>();
  const armorBySlot = new Map<ArmorSlot, { name: string; setName: string; id: string }[]>();
  for (const a of data.armor) {
    armorByNorm.set(norm(a.name), a.id);
    const list = armorBySlot.get(a.slot) ?? [];
    list.push({ name: norm(a.name), setName: norm(a.setName ?? ''), id: a.id });
    armorBySlot.set(a.slot, list);
  }
  const weaponByNorm = new Map(data.weapons.map((w) => [norm(w.name), w.id]));
  const charmByNorm = new Map(data.charms.map((c) => [norm(c.name), c.id]));
  const decoByNp = new Map(data.decorations.map((d) => [normNp(d.name), d.id]));

  const armor = (rawName: string, slot: ArmorSlot): string | null => {
    const n0 = norm(clean(rawName));
    const exact = armorByNorm.get(n0);
    if (exact) return exact;
    const bucket = armorBySlot.get(slot) ?? [];
    for (const cand of new Set([n0, dealias(n0)])) {
      const { tier, setpart } = tierOf(cand);
      if (!setpart) continue;
      for (const g of bucket) {
        const gName = tierOf(g.name);
        const gSet = tierOf(g.setName);
        const gtier = gName.tier ?? gSet.tier;
        if (tier && gtier && tier !== gtier) continue;
        for (const [a, b] of [
          [gName.setpart, setpart],
          [gSet.setpart, setpart],
          [setpart, gName.setpart],
          [setpart, gSet.setpart],
        ] as const) {
          if (a && b && (a === b || a.startsWith(b))) return g.id;
        }
      }
    }
    return null;
  };

  const weapon = (rawName: string): string | null => {
    const n0 = norm(clean(rawName));
    const hit = weaponByNorm.get(n0) ?? weaponByNorm.get(WEAPON_MAP[n0] ?? '');
    return hit ?? null;
  };

  const charm = (rawName: string): string | null => {
    const n0 = norm(clean(rawName));
    return (
      charmByNorm.get(n0) ??
      charmByNorm.get(n0.replace(/\s+(i|ii|iii|iv|v)$/u, '')) ??
      charmByNorm.get(`${n0} v`) ??
      null
    );
  };

  const decoration = (rawName: string): string | null => {
    const n0 = normNp(clean(rawName));
    if (decoByNp.has(n0)) return decoByNp.get(n0)!;
    const mapped = DECO_MAP[norm(clean(rawName))];
    return mapped ? decoByNp.get(normNp(mapped)) ?? null : null;
  };

  return { armor, weapon, charm, decoration };
}
