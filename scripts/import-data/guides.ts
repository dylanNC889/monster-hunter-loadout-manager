/**
 * Build Progression Guides import transform (Feature 003, T013).
 *
 * Reads the curated markdown in `docs/curated-builds/` and emits the read-only,
 * versioned per-title `guides.json` bundle, resolving gear names → stable gamedata
 * ids via the D7 resolver over `gamedata.json ∪ gamedata-supplement.json` (D9).
 * Unresolved gear is flagged (never fabricated, FR-015) and reported in a gap report.
 *
 * Run: `npm run import:guides`.
 *
 * Coverage (v1): the structured build-card files (per-weapon Fatalis endgame,
 * base-game HR, Safi'jiiva, Steam-launch, MR progression, transitional) → rank axis;
 * plus CounterGuidance parsed from hard-hunt-builds.md. Story-axis (dual-blades) and
 * the Charge-Blade anti-monster matrix are left for a follow-up (logged in the report).
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import type { GameData, ArmorSlot } from '../../lib/domain/types';
import { buildResolver, type Resolver } from '../../lib/domain/guides/resolve';
import type {
  GuidesBundle,
  GuideBuild,
  ArmorRef,
  DecoRef,
  SkillLine,
  Checkpoint,
  CounterGuidance,
} from '../../lib/domain/guides/types';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const CURATED = join(ROOT, 'docs', 'curated-builds');
const GAMEDATA_VERSION = 'mhwd-be73622';

// --- load game data (gamedata ∪ supplement) ------------------------------------
function loadGameData(): GameData {
  const base = JSON.parse(
    readFileSync(join(ROOT, 'data/mh-world', GAMEDATA_VERSION, 'gamedata.json'), 'utf8'),
  ) as GameData;
  const supp = JSON.parse(
    readFileSync(join(ROOT, 'data/mh-world', GAMEDATA_VERSION, 'gamedata-supplement.json'), 'utf8'),
  ) as { armor?: GameData['armor']; weapons?: GameData['weapons'] };
  return {
    ...base,
    armor: [...base.armor, ...(supp.armor ?? [])],
    weapons: [...base.weapons, ...(supp.weapons ?? [])],
  };
}

// --- weapon ids -----------------------------------------------------------------
const WEAPONS: { id: string; name: string }[] = [
  { id: 'great-sword', name: 'Great Sword' },
  { id: 'long-sword', name: 'Long Sword' },
  { id: 'sword-and-shield', name: 'Sword and Shield' },
  { id: 'dual-blades', name: 'Dual Blades' },
  { id: 'hammer', name: 'Hammer' },
  { id: 'hunting-horn', name: 'Hunting Horn' },
  { id: 'lance', name: 'Lance' },
  { id: 'gunlance', name: 'Gunlance' },
  { id: 'switch-axe', name: 'Switch Axe' },
  { id: 'charge-blade', name: 'Charge Blade' },
  { id: 'insect-glaive', name: 'Insect Glaive' },
  { id: 'bow', name: 'Bow' },
  { id: 'light-bowgun', name: 'Light Bowgun' },
  { id: 'heavy-bowgun', name: 'Heavy Bowgun' },
];
const WEAPON_BY_NAME = new Map<string, string>();
for (const w of WEAPONS) {
  WEAPON_BY_NAME.set(w.name.toLowerCase(), w.id);
  WEAPON_BY_NAME.set(w.name.toLowerCase().replace(/\s+/g, ''), w.id);
}
WEAPON_BY_NAME.set('sword & shield', 'sword-and-shield');
WEAPON_BY_NAME.set('swordandshield', 'sword-and-shield');
// Match whole words only, longest name first. A plain substring scan mislabels weapons
// whose names nest inside others: "Gunlance" contains "Lance", and "Bow"/"Bowgun" collide
// ("Blackwing Bowgun II" would match "Bow"). `\bbow\b` matches "Blackwing Bow" but not
// "Bowgun"; `\blance\b` matches "Lance" but not "Gunlance".
const WEAPON_NAME_RES: { re: RegExp; id: string }[] = [...WEAPON_BY_NAME.entries()]
  .sort((a, b) => b[0].length - a[0].length)
  .map(([name, id]) => ({ re: new RegExp(`\\b${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`), id }));
function weaponIdFromText(text: string): string | null {
  const t = text.toLowerCase();
  for (const { re, id } of WEAPON_NAME_RES) if (re.test(t)) return id;
  return null;
}

// --- checkpoint catalog (rank axis, full granularity) ---------------------------
const CHECKPOINTS: Checkpoint[] = [
  { id: 'rank-hr-endgame', axis: 'rank', order: 25, label: 'High Rank endgame', rankTier: 'HR' },
  { id: 'rank-mr-transitional', axis: 'rank', order: 55, label: 'Early/Mid MR (transitional)', rankTier: 'MR' },
  { id: 'rank-mr-1', axis: 'rank', order: 60, label: 'MR★ 1', rankTier: 'MR', starLevel: 1 },
  { id: 'rank-mr-2', axis: 'rank', order: 62, label: 'MR★ 2', rankTier: 'MR', starLevel: 2 },
  { id: 'rank-mr-3', axis: 'rank', order: 64, label: 'MR★ 3', rankTier: 'MR', starLevel: 3 },
  { id: 'rank-mr-4', axis: 'rank', order: 66, label: 'MR★ 4', rankTier: 'MR', starLevel: 4 },
  { id: 'rank-mr-5', axis: 'rank', order: 68, label: 'MR★ 5', rankTier: 'MR', starLevel: 5 },
  { id: 'rank-mr-6', axis: 'rank', order: 70, label: 'MR★ 6', rankTier: 'MR', starLevel: 6 },
  { id: 'rank-mr-50', axis: 'rank', order: 72, label: 'MR50', rankTier: 'MR', mr50: true },
  { id: 'rank-endgame-steam', axis: 'rank', order: 110, label: 'Steam-launch endgame', rankTier: 'MR', endgameTier: 'steam' },
  { id: 'rank-endgame-safi', axis: 'rank', order: 120, label: "Safi'jiiva endgame", rankTier: 'MR', endgameTier: 'safi' },
  { id: 'rank-endgame-fatalis', axis: 'rank', order: 130, label: 'Fatalis endgame', rankTier: 'MR', endgameTier: 'fatalis' },
];
// Story-milestone axis: each curated tier maps to a story beat, so a build is reachable
// by "where am I in the story" as well as by rank.
const STORY_CHECKPOINTS: Checkpoint[] = [
  { id: 'story-hr-clear', axis: 'story', order: 20, label: 'Cleared High Rank (Xeno’jiiva)', milestone: 'xenojiiva' },
  { id: 'story-mr-early', axis: 'story', order: 40, label: 'Early Master Rank', milestone: 'mr-early' },
  { id: 'story-mr-story', axis: 'story', order: 50, label: 'Master Rank story', milestone: 'mr-story' },
  { id: 'story-ib-endgame', axis: 'story', order: 80, label: 'Iceborne endgame (Steam-launch)', milestone: 'ib-endgame' },
  { id: 'story-post-alatreon', axis: 'story', order: 90, label: 'Post-Alatreon (Safi era)', milestone: 'alatreon' },
  { id: 'story-post-fatalis', axis: 'story', order: 100, label: 'Post-Fatalis (final)', milestone: 'fatalis' },
];
const STORY_BY_TIER: Record<string, string> = {
  'base-game': 'story-hr-clear',
  transitional: 'story-mr-early',
  progression: 'story-mr-story',
  steam: 'story-ib-endgame',
  safi: 'story-post-alatreon',
  fatalis: 'story-post-fatalis',
};

// --- markdown build-card parsing ------------------------------------------------
interface RawCard {
  heading: string;
  imageId: string | null;
  fields: Map<string, string>;
}

/** Split a file into build-card blocks: a `##`/`###`/`####` heading + its `- **X**:` lines. */
function parseCards(md: string): RawCard[] {
  const lines = md.split('\n');
  const cards: RawCard[] = [];
  let cur: RawCard | null = null;
  for (const line of lines) {
    const h = /^#{2,4}\s+(.*)$/.exec(line);
    if (h) {
      if (cur && cur.fields.has('Weapon')) cards.push(cur);
      const headingText = h[1]!.trim();
      const img = /\(`([^`]+)`\)/.exec(headingText);
      cur = { heading: headingText.replace(/\s*\(`[^`]+`\).*$/, '').trim(), imageId: img ? img[1]! : null, fields: new Map() };
      continue;
    }
    const f = /^\s*-\s*\*\*([A-Za-z /]+?)\*\*:\s*(.*)$/.exec(line);
    if (f && cur) {
      const key = f[1]!.trim();
      cur.fields.set(key, (cur.fields.get(key) ? cur.fields.get(key) + ' ' : '') + f[2]!.trim());
    }
  }
  if (cur && cur.fields.has('Weapon')) cards.push(cur);
  return cards;
}

// The trailing size digit is OPTIONAL: transcribers often wrote combo decos without it
// (e.g. "Critical/Protection Jewel"), which are always 4-slot. "No Jewel" marks an empty slot.
const DECO_RE = /([A-Z][\w'’/+.\- ]*? Jewel\+?(?:\s+(\d))?)/g;
function parseDecos(segment: string): { name: string; size: number }[] {
  const out: { name: string; size: number }[] = [];
  for (const m of segment.matchAll(DECO_RE)) {
    const raw = m[1]!.trim();
    if (/^no\s+jewel$/i.test(raw)) continue; // empty slot, not a decoration
    const digit = m[2];
    if (digit) {
      out.push({ name: raw, size: Number(digit) });
    } else {
      // Size-less: combo ("X/Y Jewel") and "+" decos are 4-slot; otherwise level-1.
      const size = raw.includes('/') || /Jewel\+$/.test(raw) ? 4 : 1;
      out.push({ name: `${raw} ${size}`, size }); // canonicalise to "<name> <size>"
    }
  }
  return out;
}
function firstSegment(value: string): string {
  return value.split(' — ')[0]!.replace(/\*\(.*?\)\*/g, '').trim();
}
/** Weapon line: `<name> — <stats?> — <decos?> — <augments?>` (segments vary by file). */
function parseWeaponLine(value: string): {
  name: string;
  element?: string;
  attack?: number;
  affinity?: number;
  augments?: string;
  decos: { name: string; size: number }[];
} {
  const segs = value.split(' — ').map((s) => s.trim());
  const name = firstSegment(value);
  let element: string | undefined;
  let attack: number | undefined;
  let affinity: number | undefined;
  let augments: string | undefined;
  const decos: { name: string; size: number }[] = [];
  for (const seg of segs.slice(1)) {
    if (/Jewel/.test(seg)) {
      decos.push(...parseDecos(seg));
    } else if (/augment|awaken/i.test(seg)) {
      augments = (augments ? augments + '; ' : '') + seg.trim();
    } else {
      const el = /(Fire|Water|Thunder|Ice|Dragon|Blast|Poison|Paralysis|Para|Sleep)\s+\d+/i.exec(seg);
      if (el) element = el[0];
      const aff = /Affinity\s+(-?\d+)%/i.exec(seg);
      if (aff) affinity = Number(aff[1]);
      const raw = /(?:Raw|Attack)\s+(\d+)/i.exec(seg);
      if (raw) attack = Number(raw[1]);
    }
  }
  return { name, element, attack, affinity, augments, decos };
}
/** Armor line: `<name> (<piece skills>)? — <piece skills>? — <decos>?`. */
function parseArmorLine(value: string): { name: string; pieceSkills?: string; decoSeg: string } {
  const segs = value.split(' — ').map((s) => s.trim());
  let name = segs[0]!;
  const skillBits: string[] = [];
  const paren = /\(([^)]*)\)\s*$/.exec(name);
  if (paren) {
    skillBits.push(paren[1]!.trim());
    name = name.slice(0, paren.index).trim();
  }
  for (const s of segs.slice(1)) if (!/Jewel/.test(s)) skillBits.push(s);
  const decoSeg = segs.slice(1).filter((s) => /Jewel/.test(s)).join(' — ');
  return { name: firstSegment(name), pieceSkills: skillBits.filter(Boolean).join('; ') || undefined, decoSeg };
}
function parseSkills(value: string): SkillLine[] {
  if (!value) return [];
  return value
    .split(/,\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s) => !/\(active\)/i.test(s)) // "(Active)" entries are set bonuses, captured separately
    .map((s) => {
      const m = /^(.*?)[\s]+(\d+)$/.exec(s.replace(/\(.*?\)/g, '').trim());
      return m ? { name: m[1]!.trim(), level: Number(m[2]) } : { name: s.replace(/\(active\)/i, '').trim(), level: 1 };
    })
    .filter((s) => s.name && !/^active$/i.test(s.name));
}

const SLOTS: ArmorSlot[] = ['head', 'chest', 'arms', 'waist', 'legs'];

// --- build a GuideBuild from a card ---------------------------------------------
interface Gap {
  build: string;
  kind: string;
  label: string;
}
function makeBuild(
  card: RawCard,
  ctx: { idPrefix: string; weaponId: string; checkpointIds: string[]; fidelity: 'full' | 'partial'; source: string; sourceUrl?: string; tier: string },
  resolver: Resolver,
  gaps: Gap[],
): GuideBuild | null {
  const id = `${ctx.idPrefix}-${card.imageId ?? slug(card.heading)}`;
  const resolveDecos = (seg: string): DecoRef[] =>
    ctx.fidelity === 'full'
      ? parseDecos(seg).map((d) => {
          const dref = resolver.decoration(d.name) ?? undefined;
          if (!dref) gaps.push({ build: id, kind: 'deco', label: d.name });
          return { refId: dref, name: d.name, size: d.size, unresolved: dref ? undefined : true };
        })
      : [];

  const w = parseWeaponLine(card.fields.get('Weapon')!);
  const wRef = resolver.weapon(w.name);
  if (!wRef && !/placeholder|any melee/i.test(w.name)) gaps.push({ build: id, kind: 'weapon', label: w.name });
  const weaponDecos = resolveDecos(w.decos.map((d) => d.name).join(', '));

  const armor: ArmorRef[] = [];
  for (const slot of SLOTS) {
    const capped = slot[0]!.toUpperCase() + slot.slice(1);
    const val = card.fields.get(capped);
    if (!val) continue;
    const parsed = parseArmorLine(val);
    const refId = resolver.armor(parsed.name, slot) ?? undefined;
    if (!refId) gaps.push({ build: id, kind: `armor:${slot}`, label: parsed.name });
    armor.push({
      slot,
      refId,
      label: parsed.name,
      unresolved: refId ? undefined : true,
      pieceSkills: parsed.pieceSkills,
      ...(ctx.fidelity === 'full' ? { decorations: resolveDecos(parsed.decoSeg) } : {}),
    });
  }

  const charmVal = card.fields.get('Charm');
  let charmName = charmVal ? firstSegment(charmVal) : undefined;
  if (charmName && /^(none|no charm|n\/?a|-+)$/i.test(charmName)) charmName = undefined;
  const charmRef = charmName ? resolver.charm(charmName) ?? undefined : undefined;
  if (charmName && !charmRef) gaps.push({ build: id, kind: 'charm', label: charmName });

  // Set bonuses: the "Set bonus(es)" field plus any "X (Active)" entries in the Skills line.
  const skillsRaw = card.fields.get('Skills') ?? '';
  const setBonusVal = card.fields.get('Set bonus') ?? card.fields.get('Set bonuses') ?? '';
  const bonusMap = new Map<string, boolean>();
  for (const s of [...setBonusVal.split(/,\s*/), ...skillsRaw.split(/,\s*/)]) {
    if (setBonusVal.includes(s) || /\(active\)/i.test(s)) {
      const name = s.replace(/\(active\)/i, '').trim();
      if (name) bonusMap.set(name, /\(active\)/i.test(s) || bonusMap.get(name) || false);
    }
  }

  const story = STORY_BY_TIER[ctx.tier];
  return {
    id,
    name: card.heading,
    weaponId: ctx.weaponId,
    checkpointIds: story ? [...ctx.checkpointIds, story] : ctx.checkpointIds,
    fidelity: ctx.fidelity,
    weapon: {
      refId: wRef ?? undefined,
      label: w.name,
      unresolved: wRef ? undefined : true,
      element: w.element,
      attack: w.attack,
      affinity: w.affinity,
      augments: w.augments,
      ...(weaponDecos.length ? { decorations: weaponDecos } : {}),
    },
    armor,
    charm: charmName ? { refId: charmRef, label: charmName, unresolved: charmRef ? undefined : true } : undefined,
    skills: parseSkills(skillsRaw),
    setBonuses: bonusMap.size ? [...bonusMap].map(([name, active]) => ({ name, active })) : undefined,
    notes: card.fields.get('Notes') || undefined,
    attribution: { source: ctx.source, url: ctx.sourceUrl },
    provenanceTier: ctx.tier,
  };
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
}
function monsterLabel(s: string): string {
  return s
    .split('-')
    .map((w) => (w === 'at' ? 'AT' : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}
function read(file: string): string {
  return readFileSync(join(CURATED, file), 'utf8');
}
function sourceLine(md: string): { source: string; url?: string } {
  const m = /^Source:\s*\[([^\]]+)\]\(([^)]+)\)/m.exec(md) || /\[([^\]]+)\]\(([^)]+)\)/.exec(md);
  return m ? { source: m[1]!.replace(/\s+/g, ' ').trim().slice(0, 80), url: m[2] } : { source: 'curated-builds' };
}

// --- per-weapon Fatalis endgame files -------------------------------------------
const FATALIS_FILES: Record<string, string> = {
  'great-sword': 'greatsword.md',
  'long-sword': 'longsword.md',
  'sword-and-shield': 'sword-and-shield.md',
  hammer: 'hammer.md',
  'hunting-horn': 'hunting-horn.md',
  lance: 'lance.md',
  gunlance: 'gunlance.md',
  'switch-axe': 'switch-axe.md',
  'insect-glaive': 'insect-glaive.md',
  bow: 'bow.md',
  'light-bowgun': 'light-bowgun.md',
  'heavy-bowgun': 'heavy-bowgun.md',
};

function buildGuides(): { bundle: GuidesBundle; gaps: Gap[] } {
  const data = loadGameData();
  const resolver = buildResolver(data);
  const gaps: Gap[] = [];
  const builds: GuideBuild[] = [];

  // 1. per-weapon Fatalis endgame
  for (const [weaponId, file] of Object.entries(FATALIS_FILES)) {
    const md = read(file);
    const src = sourceLine(md);
    for (const card of parseCards(md)) {
      const b = makeBuild(card, { idPrefix: `fat-${weaponId}`, weaponId, checkpointIds: ['rank-endgame-fatalis'], fidelity: 'full', source: src.source, sourceUrl: src.url, tier: 'fatalis' }, resolver, gaps);
      if (b) builds.push(b);
    }
  }

  // 2. tier files with per-section weapon (base-game / safi / steam)
  const TIER_FILES: { file: string; tier: string; checkpoint: string }[] = [
    { file: 'base-game.md', tier: 'base-game', checkpoint: 'rank-hr-endgame' },
    { file: 'safi-endgame.md', tier: 'safi', checkpoint: 'rank-endgame-safi' },
    { file: 'steam-launch-endgame.md', tier: 'steam', checkpoint: 'rank-endgame-steam' },
  ];
  for (const tf of TIER_FILES) {
    const md = read(tf.file);
    const src = sourceLine(md);
    let sectionWeapon: string | null = null;
    // walk sections: `## …Weapon…` sets the current weapon; cards inherit it (or parse from `## Weapon — name`)
    for (const block of md.split(/\n(?=## )/)) {
      const head = /^##\s+(.*)$/m.exec(block)?.[1] ?? '';
      const w = weaponIdFromText(head);
      if (w) sectionWeapon = w;
      for (const card of parseCards(block)) {
        const weaponId = weaponIdFromText(card.heading) ?? sectionWeapon;
        if (!weaponId) continue;
        const b = makeBuild(card, { idPrefix: `${tf.tier}-${weaponId}`, weaponId, checkpointIds: [tf.checkpoint], fidelity: 'full', source: src.source, sourceUrl: src.url, tier: tf.tier }, resolver, gaps);
        if (b) builds.push(b);
      }
    }
  }

  // 3. progression.md — per `## Weapon` section, `### <star> — name`
  {
    const md = read('progression.md');
    const src = sourceLine(md);
    for (const block of md.split(/\n(?=## )/)) {
      const head = /^##\s+(.*)$/m.exec(block)?.[1] ?? '';
      const weaponId = weaponIdFromText(head);
      if (!weaponId) continue;
      for (const card of parseCards(block)) {
        const cp = starCheckpoint(card.heading);
        const b = makeBuild(card, { idPrefix: `prog-${weaponId}`, weaponId, checkpointIds: [cp], fidelity: 'full', source: src.source, sourceUrl: src.url, tier: 'progression' }, resolver, gaps);
        if (b) builds.push(b);
      }
    }
  }

  // 4. transitional.md — early/mid MR meta sets (weapon parsed from card heading)
  {
    const md = read('transitional.md');
    const src = sourceLine(md);
    for (const card of parseCards(md)) {
      const weaponId = weaponIdFromText(card.heading);
      if (!weaponId) continue;
      const b = makeBuild(card, { idPrefix: 'trans', weaponId, checkpointIds: ['rank-mr-transitional'], fidelity: 'full', source: src.source, sourceUrl: src.url, tier: 'transitional' }, resolver, gaps);
      if (b) builds.push(b);
    }
  }

  // 4b. charge-blade.md — CB's own guide (same card format). Progression section →
  //     MR-star rank checkpoints; Impact/Elemental/Focusless → endgame tiers; "(Alatreon)"
  //     element sets also tag the Alatreon counter. The Anti-monster section supplies the
  //     dedicated counter sets (fully transcribed, so full fidelity) — their target monster
  //     is picked up from the "Anti-<Monster>" heading by the back-tagging in block 5.
  //     Meme builds are skipped.
  {
    const md = read('charge-blade.md');
    const src = sourceLine(md);
    for (const block of md.split(/\n(?=## )/)) {
      const section = /^##\s+(.*)$/m.exec(block)?.[1] ?? '';
      if (/\bmeme\b/i.test(section)) continue;
      for (const card of parseCards(block)) {
        const cps = cbCheckpoints(section, card.heading);
        if (!cps.length) continue;
        const wv = card.fields.get('Weapon');
        if (wv) card.fields.set('Weapon', wv.replace(/\s*\[[^\]]*\]/g, '')); // drop "[… phial]" note
        const b = makeBuild(card, { idPrefix: 'cb', weaponId: 'charge-blade', checkpointIds: cps, fidelity: 'full', source: src.source, sourceUrl: src.url, tier: 'charge-blade' }, resolver, gaps);
        if (b) builds.push(b);
      }
    }
  }

  // 4c. dual-blades.md — DB's Iceborne progression guide, organised by story ACTS. DB is
  //     absent from progression.md's MR-star backbone (only base-game HR + Safi today), so
  //     this is its rank-axis source for early/mid MR AND the primary source for the STORY
  //     axis. Two format quirks vs other files: fields are `**Key:**` (colon inside the bold)
  //     and decorations are a single flat list, not slotted per piece — so builds are PARTIAL
  //     fidelity and the deco list + damage readout are preserved in `notes`.
  {
    const md = read('dual-blades.md').replace(/\*\*([A-Za-z /]+?):\*\*/g, '**$1**:');
    const src = sourceLine(md);
    for (const block of md.split(/\n(?=## )/)) {
      const section = /^##\s+(.*)$/m.exec(block)?.[1] ?? '';
      for (const card of parseCards(block)) {
        // Compute checkpoints from the ORIGINAL heading (its stage number distinguishes the
        // two Act IV variants) before stripping the number for display.
        const cps = dbCheckpoints(section, card.heading);
        if (!cps.length) continue; // philosophy / postgame prose / Frostcraft graphs: no cards
        card.heading = card.heading.replace(/^\d[\d.]*\s*[—-]\s*/, ''); // drop guide stage number
        const notes = [
          card.fields.get('Decorations') ? `Decorations: ${card.fields.get('Decorations')}` : '',
          card.fields.get('Damage') ?? '',
        ].filter(Boolean).join(' · ');
        if (notes && !card.fields.get('Notes')) card.fields.set('Notes', notes);
        const b = makeBuild(card, { idPrefix: 'db', weaponId: 'dual-blades', checkpointIds: cps, fidelity: 'partial', source: src.source, sourceUrl: src.url, tier: 'dual-blades' }, resolver, gaps);
        if (b) builds.push(b);
      }
    }
  }

  // 4d. Dual Blades Iceborne endgame — dual-blades.md §6 "archetype × element tiers" (full matrix
  //     from the source Google Doc §6.1–6.4). Four playstyle archetypes, each with a shared armour
  //     SET and one weapon per element = 24 endgame sets. The per-piece gear cards are image-only
  //     in the guide (not transcribed), so these are PARTIAL builds: weapon resolved, armour kept
  //     as the named set (→ set bonuses), archetype skills + the per-element pick in notes. All sit
  //     at the Fatalis endgame checkpoint (the guide's final section).
  {
    const url = 'https://docs.google.com/document/d/1QTFX600LTo9Cipaz_473O2yl4EvAhyW1kfwX5uGDohk';
    const ELEMENTS: [string, string][] = [
      ['Fire', 'fire'], ['Water', 'water'], ['Thunder', 'thunder'],
      ['Ice', 'ice'], ['Dragon I', 'dragon-1'], ['Dragon II', 'dragon-2'],
    ];
    interface DbArchetype {
      key: string; label: string; armorSet: string;
      setBonuses: string[]; skills: SkillLine[]; weapons: string[];
    }
    const ARCHETYPES: DbArchetype[] = [
      { key: 'standard', label: 'Standard', armorSet: 'Velkhana Divinity & Fatalis Legend',
        setBonuses: ['Velkhana Divinity', 'Fatalis Legend'],
        skills: [{ name: 'Critical Element', level: 1 }, { name: 'Evade Window', level: 1 }, { name: 'Quick Sheath', level: 2 }, { name: 'Resuscitate', level: 1 }],
        weapons: ["Safi's Hellclaws", 'Taroth Daggers "Water"', 'Kjárr Daggers "Spark"', 'Taroth Daggers "Ice"', 'Alatreon Madness', 'Fatalis Dual Skies'] },
      { key: 'frostcraft', label: 'Frostcraft', armorSet: 'Arch-tempered Velkhana (Frostcraft)',
        setBonuses: ['Frostcraft', 'Velkhana Divinity'],
        skills: [{ name: 'Quick Sheath', level: 2 }, { name: 'Recovery Up', level: 3 }, { name: 'Resuscitate', level: 1 }],
        weapons: ["Safi's Hellclaws", 'Kjárr Daggers "Water"', 'Kjárr Daggers "Spark"', 'Taroth Daggers "Ice"', 'Alatreon Madness', 'Fatalis Dual Skies'] },
      { key: 'dragonvein-awakening', label: 'Dragonvein Awakening', armorSet: "Safi'jiiva Seal & Fatalis Legend",
        setBonuses: ["Safi'jiiva Seal", 'Fatalis Legend'],
        skills: [{ name: 'Critical Element', level: 1 }, { name: 'Dragonvein Awakening', level: 1 }, { name: 'Evade Window', level: 2 }, { name: 'Blight Resistance', level: 1 }],
        weapons: ['Kjárr Daggers "Rage"', 'Kjárr Daggers "Water"', 'Kjárr Daggers "Spark"', 'Kjárr Daggers "Ice"', 'Alatreon Madness', 'Fatalis Dual Skies'] },
      { key: 'transcendence', label: 'Transcendence', armorSet: 'Fatalis 4-piece (Transcendence)',
        setBonuses: ['Fatalis Legend', 'Transcendence'],
        skills: [{ name: 'Evade Window', level: 1 }, { name: 'Tool Specialist', level: 1 }],
        weapons: ['Kjárr Daggers "Rage"', 'Kjárr Daggers "Water"', 'Kjárr Daggers "Spark"', 'Kjárr Daggers "Ice"', 'Kjárr Daggers "Dragon"', 'Fatalis Dual Skies'] },
    ];
    for (const a of ARCHETYPES) {
      a.weapons.forEach((wName, i) => {
        const [elLabel, elSlug] = ELEMENTS[i]!;
        const id = `db-endgame-${a.key}-${elSlug}`;
        const wRef = resolver.weapon(wName) ?? undefined;
        if (!wRef) gaps.push({ build: id, kind: 'weapon', label: wName });
        builds.push({
          id,
          name: `${a.label} endgame — ${elLabel} (${wName})`,
          weaponId: 'dual-blades',
          checkpointIds: ['rank-endgame-fatalis', 'story-post-fatalis'],
          fidelity: 'partial',
          weapon: { refId: wRef, label: wName, unresolved: wRef ? undefined : true },
          armor: [], // §6 names the armour SET, not per-piece gear — never fabricated
          skills: a.skills,
          setBonuses: a.setBonuses.map((name) => ({ name, active: true })),
          notes: `Iceborne endgame (dual-blades.md §6, ${a.label} archetype). Armour = ${a.armorSet}; the per-piece gear card is image-only in the guide (not transcribed), so this is a partial set. ${elLabel} element pick: ${wName}.`,
          attribution: { source: 'dual-blades.md §6 (curated)', url },
          provenanceTier: 'dual-blades',
        });
      });
    }
  }

  // 4e. Postgame weapons the guide recommends (dual-blades.md §5 / source doc §5) whose gear
  //     cards are image-only: the Guiding-Lands element weapons and the elemental Safi claws not
  //     already covered by safi-endgame.md, plus the Act II Water weapon skipped as "no card".
  //     PARTIAL builds — weapon resolved, armour unspecified (never fabricated), the guide-wide
  //     baseline skills + stage context in notes. Guiding Lands fills the mr-6 rung.
  {
    const url = 'https://docs.google.com/document/d/1QTFX600LTo9Cipaz_473O2yl4EvAhyW1kfwX5uGDohk';
    // The guide's stated "applies to all stages" baseline (Weakness Exploit, Critical Element,
    // Health Boost Lv3) — not fabricated per-piece gear.
    const BASE: SkillLine[] = [
      { name: 'Weakness Exploit', level: 3 },
      { name: 'Critical Element', level: 1 },
      { name: 'Health Boost', level: 3 },
    ];
    const POSTGAME: { id: string; name: string; weapon: string; cps: string[]; notes: string }[] = [
      { id: 'db-gl-bergel-vetra', name: 'Bergel Vetra — Guiding Lands (Ice)', weapon: 'Bergel Vetra', cps: ['rank-mr-6', 'story-post-alatreon'], notes: 'Guiding Lands Ice set — Frostfang Barioth weapon (Event-quest only, from MR24). Strong Ice pick carried into Act V. Per-piece gear card is image-only in the guide.' },
      { id: 'db-gl-demonlord-hellfists', name: 'Demonlord Hellfists — Guiding Lands', weapon: 'Demonlord Hellfists', cps: ['rank-mr-6', 'story-post-alatreon'], notes: 'Guiding Lands set — Furious Rajang weapon. Better for Alatreon’s Ice form than Anja Twinrippers II. Per-piece gear card is image-only.' },
      { id: 'db-gl-lightbreak-twins', name: 'Lightbreak Twins — Guiding Lands', weapon: 'Lightbreak Twins', cps: ['rank-mr-6', 'story-post-alatreon'], notes: 'Guiding Lands raw set — Raging Brachydios weapon, the "Defender Chainsaw of Master Rank"; also runs a Dragonvein Awakening variant. Per-piece gear card is image-only.' },
      { id: 'db-safi-aquaclaws', name: 'Safi’s Aquaclaws — Safi (Water)', weapon: 'Safi’s Aquaclaws', cps: ['rank-endgame-safi', 'story-post-alatreon'], notes: 'Safi’jiiva Water Dual Blades — element-maxed with the matching Safi armour. Per-piece gear card is image-only.' },
      { id: 'db-safi-boltclaws', name: 'Safi’s Boltclaws — Safi (Thunder)', weapon: 'Safi’s Boltclaws', cps: ['rank-endgame-safi', 'story-post-alatreon'], notes: 'Safi’jiiva Thunder Dual Blades. Per-piece gear card is image-only.' },
      { id: 'db-safi-frostclaws', name: 'Safi’s Frostclaws — Safi (Ice)', weapon: 'Safi’s Frostclaws', cps: ['rank-endgame-safi', 'story-post-alatreon'], notes: 'Safi’jiiva Ice Dual Blades. Per-piece gear card is image-only.' },
      { id: 'db-act2-asefar-al-nasr', name: 'Asefar al-Nasr II — Act II (Water)', weapon: 'Asefar al-Nasr II', cps: ['rank-mr-2', 'story-mr-story'], notes: 'Act II Water Dual Blades (Jyuratodus line) — a step build listed without a transcribed gear card.' },
    ];
    for (const p of POSTGAME) {
      const wRef = resolver.weapon(p.weapon) ?? undefined;
      if (!wRef) gaps.push({ build: p.id, kind: 'weapon', label: p.weapon });
      builds.push({
        id: p.id,
        name: p.name,
        weaponId: 'dual-blades',
        checkpointIds: p.cps,
        fidelity: 'partial',
        weapon: { refId: wRef, label: p.weapon, unresolved: wRef ? undefined : true },
        armor: [],
        skills: BASE,
        notes: p.notes,
        attribution: { source: 'dual-blades.md §5 (curated)', url },
        provenanceTier: 'dual-blades',
      });
    }
  }

  // 4f. anti-alatreon-builds.md — 7 weapon-AGNOSTIC melee armour sets for Alatreon's elemental
  //     DPS check. This source is shaped unlike every other file: its cards carry NO **Weapon**
  //     field (so parseCards() skips them outright — which is why they were never imported) and
  //     no per-slot decorations. The guide states it records "armour + skills + affinity
  //     faithfully" and links HoneyHunter for deco layouts. Consequences, all deliberate:
  //       * fidelity 'partial' — decorations are never invented.
  //       * The weapon is an element-swap PLACEHOLDER, flagged + tagged swappableElement. The
  //         entire premise of the guide is to bring the element OPPOSITE Alatreon's active
  //         state (Ice vs its Fire phase, Fire vs its Ice phase), so no single weapon is
  //         correct. "Hector Glacia" appears in the source only as a deliberately weak
  //         baseline for comparison — never a recommendation — so it is not used here.
  //       * Armour is named by SET with no α/β/γ tier ("Velkhana / Teostra / …"). β+ is used
  //         because the guide reasons throughout about level-4 decoration slots ("relies on
  //         lvl-4 slots for Health Boost", "Brachy helm preferred (extra lvl-4 slot)"), which
  //         only the β+ pieces provide. That inference is recorded in each build's notes.
  //     The source covers melee only ("the author doesn't cover guns/bows"), so each set is
  //     emitted once per melee weapon rather than pinned to an arbitrary one.
  {
    const md = read('anti-alatreon-builds.md');
    const src = sourceLine(md);
    const RANGED = new Set(['bow', 'light-bowgun', 'heavy-bowgun']);
    const MELEE = WEAPONS.filter((w) => !RANGED.has(w.id));
    // Set bonuses the prose names explicitly. Longest first so "True Critical Element" wins
    // over the "Critical Element" substring.
    const BONUSES = ['True Critical Element', 'Element Conversion', 'Master’s Touch', "Master's Touch", 'Critical Element'];
    for (const section of md.split(/\n(?=## )/)) {
      const sh = (/^##\s+(.*)$/m.exec(section)?.[1] ?? '').trim();
      const tier = /^tier\s*(\d)/i.exec(sh);
      if (!tier) continue; // "How to read these" / "Skill priority" / "Notes" carry no sets
      // Tier 1 is fully craftable MR-endgame gear; tiers 2-4 require Safi / Kjárr weapons.
      const rank = tier[1] === '1' ? 'rank-mr-6' : 'rank-endgame-safi';
      for (const block of section.split(/\n(?=### )/)) {
        const heading = /^###\s+(.*)$/m.exec(block)?.[1]?.trim();
        if (!heading) continue;
        const lines = block.split('\n');
        const ai = lines.findIndex((l) => /^\s*-\s*\*\*Armour\*\*:/.test(l));
        if (ai < 0) continue; // the Tier-2 "Essence" bullets modify other sets; not sets themselves
        const armourVal = /^\s*-\s*\*\*Armour\*\*:\s*(.*)$/.exec(lines[ai]!)![1]!;
        const [piecesRaw, ...tail] = armourVal.split(/\s+—\s+/);
        const affinity = /(\d+)%\s*affinity/.exec(tail.join(' '))?.[1];
        // "A / B / C / D / E" in Head/Chest/Arms/Waist/Legs order, with "X ×N" shorthand for a
        // piece repeated across consecutive slots.
        const pieces: string[] = [];
        for (const seg of piecesRaw!.split(/\s*\/\s*/)) {
          const m = /^(.*?)\s*×\s*(\d+)$/.exec(seg.trim());
          const name = (m ? m[1]! : seg).trim().replace(/\s*\([^)]*\)\s*$/, ''); // drop ("Goldthian") / (Escadora)
          for (let i = 0; i < (m ? Number(m[2]) : 1); i++) pieces.push(name);
        }
        if (pieces.length !== SLOTS.length) continue; // shorthand we don't understand — skip, never guess
        const prose = lines
          .slice(ai + 1)
          .join(' ')
          .replace(/^\s*-\s*/, '')
          .replace(/\*\*/g, '')
          .replace(/\s+/g, ' ')
          .trim();
        const setName = heading.split(/\s+—\s+/)[0]!.trim();

        // The guide's file-wide "Skill priority (all sets)" chain. Blight Resistance 3 is in it
        // except for the one set the source says has enough dragon resistance to skip it.
        const skills: SkillLine[] = [{ name: 'Critical Element', level: 1 }];
        if (!/skip Blight Resistance/i.test(prose)) skills.push({ name: 'Blight Resistance', level: 3 });
        skills.push({ name: 'Weakness Exploit', level: 3 }, { name: 'Health Boost', level: 3 });

        const bonuses: string[] = [];
        for (const b of BONUSES) {
          if (!prose.includes(b)) continue;
          if (bonuses.some((f) => f.includes(b))) continue; // "Critical Element" ⊂ "True Critical Element"
          bonuses.push(b);
        }

        const notes = [
          heading,
          affinity ? `Target affinity ${affinity}%.` : '',
          prose,
          'Armour is named by set in the source with no α/β/γ tier; β+ is used here because the guide reasons throughout about level-4 decoration slots, which only β+ provides.',
          'Per-slot decorations are deliberately not recorded — the source links HoneyHunter builds rather than listing deco layouts.',
        ]
          .filter(Boolean)
          .join(' · ');

        for (const w of MELEE) {
          const id = `ala-${w.id}-${slug(setName)}`;
          const armor: ArmorRef[] = pieces.map((name, i) => {
            const slot = SLOTS[i]!;
            const refId = resolver.armor(`${name} β+`, slot) ?? undefined;
            if (!refId) gaps.push({ build: id, kind: `armor:${slot}`, label: name });
            return { slot, refId, label: `${name} β+`, unresolved: refId ? undefined : true };
          });
          builds.push({
            id,
            name: `Anti-Alatreon — ${setName}`,
            weaponId: w.id,
            checkpointIds: [rank, 'story-ib-endgame', 'counter-alatreon'],
            fidelity: 'partial',
            weapon: {
              label: `Any ${w.name} — Ice for Alatreon’s Fire phase, Fire for its Ice phase`,
              unresolved: true,
              swappableElement: 'ice|fire',
            },
            armor,
            skills,
            setBonuses: bonuses.length ? bonuses.map((name) => ({ name, active: true })) : undefined,
            notes,
            attribution: { source: src.source, url: src.url },
            provenanceTier: 'anti-alatreon',
          });
        }
      }
    }
  }

  // 5. CounterGuidance from hard-hunt-builds.md (per-monster template blocks), and a
  //    counter checkpoint per monster. Concrete builds are tagged to a monster only when
  //    their name explicitly signals counter intent ("Anti-<Monster>"), so the axis stays
  //    honest — most monsters carry Counter Guidance (guidance-only) per the spec (FR-009).
  const parsed = parseCounterGuidance();
  const seen = new Set(MARQUEE_COUNTERS.map((c) => c.targetMonster));
  const counterGuidance = [...MARQUEE_COUNTERS, ...parsed.filter((c) => !seen.has(c.targetMonster))];
  const counterCheckpoints: Checkpoint[] = counterGuidance.map((cg) => ({
    id: `counter-${cg.targetMonster}`,
    axis: 'counter',
    label: monsterLabel(cg.targetMonster),
    targetMonster: cg.targetMonster,
    archTempered: cg.archTempered,
  }));
  const counterBySlug = new Map(counterCheckpoints.map((c) => [c.targetMonster!, c.id]));
  for (const b of builds) {
    const m = /\banti[- ]?([a-z' ]+)/i.exec(b.name);
    if (!m) continue;
    const s = slug(m[1]!.trim());
    for (const [mon, cpId] of counterBySlug) {
      if (s && (s.includes(mon) || mon.includes(s))) {
        if (!b.checkpointIds.includes(cpId)) b.checkpointIds.push(cpId);
        break;
      }
    }
  }

  // 6. Progression-derived counter tagging for the two gear-gated marquee fights.
  //    Only Charge Blade ships hand-written "Anti-Alatreon"/"Anti-Fatalis" cards, which left
  //    every other weapon with an empty counter axis for the two fights that need it most.
  //    The missing builds don't have to be invented, because progression already determines
  //    them: to beat a monster for the FIRST time you cannot be wearing its own gear, so the
  //    right loadout is simply the best curated build that uses none of it. This SELECTS from
  //    existing full-fidelity curated builds and adds a checkpoint — it never creates a build,
  //    fabricates gear, or alters one. Rules:
  //      * Alatreon — exclude Alatreon gear AND Fatalis gear (Fatalis is gated behind Alatreon,
  //        so it cannot be available for a first clear), and require an Ice or Fire weapon:
  //        cg-alatreon's whole premise is bringing the element opposite its active state, and
  //        the source states a pure-raw build cannot reliably clear the elemental check. This
  //        deliberately rules out Alatreon Commandment / Alatreon Dominator — the source does
  //        recommend those, but for RE-FARMING once you own Alatreon gear, not a first kill.
  //      * Fatalis — exclude Fatalis gear only; Alatreon gear is legitimately available by then.
  //        No element filter: it's a raw DPS check ("Dragon element where element matters").
  //    "Best" = the highest-ordered rank checkpoint with qualifying builds, capped per weapon so
  //    the counter page stays a shortlist rather than a dump. Anything cut is reported.
  {
    const armorById = new Map(data.armor.map((a) => [a.id, a]));
    const weaponById = new Map(data.weapons.map((w) => [w.id, w]));
    const rankOrder = new Map(CHECKPOINTS.map((c) => [c.id, c.order ?? -1]));
    const PER_WEAPON_CAP = 3;
    // Gear is attributed by gamedata setName, not by guessing at piece names: Alatreon's armour
    // set is "Alatreon α+/β+" (the Escadora pieces) and Fatalis's is "Dragon α+/β+".
    const GEAR: Record<string, { armorSet: RegExp; weapon: RegExp }> = {
      alatreon: { armorSet: /^Alatreon\b/i, weapon: /^Alatreon\b/i },
      fatalis: { armorSet: /^Dragon\b/i, weapon: /Fatalis/i },
    };
    const usesGearOf = (b: GuideBuild, monster: string): boolean => {
      const g = GEAR[monster]!;
      const wName = (b.weapon.refId ? weaponById.get(b.weapon.refId)?.name : null) ?? b.weapon.label;
      if (g.weapon.test(wName ?? '')) return true;
      for (const a of b.armor) {
        const setName = a.refId ? armorById.get(a.refId)?.setName : null;
        if (setName && g.armorSet.test(setName)) return true;
        if (g.armorSet.test(a.label ?? '')) return true; // set-named armour that carries no refId
      }
      return false;
    };
    // Element comes from the parsed weapon line ("Ice 540") when present. Otherwise it's read off
    // the curated build name, which labels element explicitly — but only in a DESIGNATOR
    // position: leading, after a dash/slash/paren/quote, or followed by element/elemental/build/
    // set/crit. A bare word match is not safe here: "Normal-2 rapid fire" is a firing mode on a
    // raw bowgun and "Loyal Thunder" is a raw weapon's proper name, and both would otherwise read
    // as elemental. (\b already keeps "Dragonvein Awakening" from reading as Dragon.)
    const EL = 'ice|fire|water|thunder|dragon';
    const ELEMENTS = new RegExp(`\\b(${EL})\\b`, 'i');
    const ELEMENT_LABEL = new RegExp(
      `(?:^|[—\\-(/"“]\\s*)(${EL})\\b|\\b(${EL})\\s+(?:element|elemental|build|set|crit)\\b`,
      'i',
    );
    const elementOf = (b: GuideBuild): string | null => {
      const fromLine = ELEMENTS.exec(b.weapon.element ?? '')?.[1];
      if (fromLine) return fromLine.toLowerCase();
      const m = ELEMENT_LABEL.exec(b.name);
      return (m?.[1] ?? m?.[2])?.toLowerCase() ?? null;
    };

    // Ranking is driven by the curated CounterGuidance for the monster, not by hand-written game
    // knowledge: a candidate scores a point per keySkill it actually carries (respecting the
    // required level) and a point for covering the guidance's `resist` line. Tier breaks ties.
    // That's what stops "highest tier wins" from surfacing, say, a Poison Long Sword for a fight
    // the guidance describes as a fire-damage survival check.
    const rankBy = (b: GuideBuild, cg: CounterGuidance): number => {
      const has = (name: string, level?: number) =>
        b.skills.some(
          (s) => s.name.toLowerCase() === name.toLowerCase() && (level == null || (s.level ?? 0) >= level),
        );
      let score = 0;
      for (const k of cg.keySkills ?? []) if (has(k.name, k.level)) score++;
      const resists = [...(cg.resist?.elements ?? []).map((e) => `${e} Resistance`), 'Blight Resistance'];
      if (resists.some((r) => has(r))) score++;
      return score;
    };
    const dropped: string[] = [];
    // `elementRequired` marks the fights where the guidance makes element mandatory rather than
    // merely preferred — Alatreon's elemental check ("A pure-raw build cannot reliably clear it")
    // vs Fatalis, whose mechanic line says the per-weapon meta files ARE the build.
    for (const { monster, blocked, elementRequired } of [
      { monster: 'alatreon', blocked: ['alatreon', 'fatalis'], elementRequired: true },
      { monster: 'fatalis', blocked: ['fatalis'], elementRequired: false },
    ]) {
      const cpId = counterBySlug.get(monster);
      const cg = counterGuidance.find((c) => c.targetMonster === monster);
      if (!cpId || !cg) continue;
      // The element list comes from the guidance itself, so the two stay in step.
      const wanted = cg.bringElement.map((e) => e.element.toLowerCase());
      for (const w of WEAPONS) {
        const eligible = builds.filter(
          (b) =>
            b.weaponId === w.id &&
            b.fidelity === 'full' && // a shortlist must show real gear, so partials are excluded
            !b.checkpointIds.includes(cpId) && // already hand-tagged (the CB cards)
            !/\banti[- ]/i.test(b.name) && // a set written for a DIFFERENT hunt; don't relabel it
            blocked.every((m) => !usesGearOf(b, m)) &&
            (!elementRequired || wanted.includes(elementOf(b) ?? '')) &&
            // Must actually answer the fight: carrying none of the guidance's key skills and no
            // resistance makes it merely "high tier", which is not a recommendation.
            rankBy(b, cg) > 0,
        );
        if (!eligible.length) continue;
        const tier = (b: GuideBuild) =>
          Math.max(-1, ...b.checkpointIds.map((c) => rankOrder.get(c) ?? -1));
        const ranked = [...eligible].sort(
          (x, y) => rankBy(y, cg) - rankBy(x, cg) || tier(y) - tier(x) || x.id.localeCompare(y.id),
        );
        for (const b of ranked.slice(0, PER_WEAPON_CAP)) b.checkpointIds.push(cpId);
        if (ranked.length > PER_WEAPON_CAP) {
          dropped.push(`${monster}/${w.id} ${PER_WEAPON_CAP}/${ranked.length}`);
        }
      }
    }
    if (dropped.length) {
      console.log(`   counter shortlist capped at ${PER_WEAPON_CAP}/weapon: ${dropped.join(', ')}`);
    }
  }

  const bundle: GuidesBundle = {
    title: { id: 'mh-world', name: 'Monster Hunter: World', dataVersion: GAMEDATA_VERSION },
    provenance: {
      gamedataVersion: GAMEDATA_VERSION,
      sources: [{ name: 'docs/curated-builds (see build-progression-sources.md)' }],
      license: 'Game data © Capcom; bundled for a non-commercial personal tool. See NOTICE.',
    },
    weapons: WEAPONS,
    checkpoints: [...CHECKPOINTS, ...STORY_CHECKPOINTS, ...counterCheckpoints],
    builds,
    counterGuidance,
  };
  return { bundle, gaps };
}

function starCheckpoint(heading: string): string {
  if (/mr50/i.test(heading)) return 'rank-mr-50';
  const m = /(\d)\s*★/.exec(heading);
  const n = m ? Number(m[1]) : null;
  return n && n >= 1 && n <= 6 ? `rank-mr-${n}` : 'rank-mr-6';
}

/** Checkpoint(s) for a Charge Blade card, from its section + heading. CB is absent from
 *  progression.md's MR-star backbone and the Safi/Steam tier files, so its dedicated guide
 *  is the only rank-axis source for it. Returns [] for cards to skip. */
function cbCheckpoints(section: string, heading: string): string[] {
  const cps: string[] = [];
  if (/progression/i.test(section)) {
    const star = /mr\s*(\d)\s*star/i.exec(heading);
    cps.push(star ? `rank-mr-${star[1]}` : 'rank-mr-6'); // Chrome Fort / Lightbreak poverty → late MR
  } else if (/impact|elemental|focusless/i.test(section)) {
    if (/fatalis/i.test(heading)) cps.push('rank-endgame-fatalis');
    else if (/safi|kj[aá]rr|kulve/i.test(heading)) cps.push('rank-endgame-safi');
    else cps.push('rank-endgame-fatalis');
  } else if (/anti-monster/i.test(section)) {
    // Dedicated counter sets (cb_58–cb_72). Their target monster comes from the
    // "Anti-<Monster>" heading via the counter back-tagging in buildGuides(), so only the
    // RANK rung is decided here: the "post-clear" Fatalis variants are built on Fatalis
    // armour (Inheritance / Transcendence set bonuses), while everything else — including
    // the "pre-clear" Fatalis sets, which by definition predate that armour — is
    // Safi/Kjárr-era gear.
    cps.push(/post-clear/i.test(heading) ? 'rank-endgame-fatalis' : 'rank-endgame-safi');
  }
  // Element sets explicitly recommended for the Alatreon fight ("… (Alatreon)").
  if (/\(alatreon\)/i.test(heading)) cps.push('counter-alatreon');
  return cps;
}

/** Checkpoint(s) for a Dual Blades card from its `## ` section + card heading. dual-blades.md
 *  is organised by story ACTS, so each act maps to a STORY milestone and a monotonic MR-star
 *  rank rung. Act IV carries two progression variants — 4.4.1 Rathalos Mastery ("accessible
 *  decorations only") → mr-4, and 4.4.2 Velkhana Divinity ("all High Rank decorations", gated
 *  behind Velkhana) → mr-5 — so its cards spread across two rungs instead of piling on one.
 *  Sections with no build cards (guide philosophy, postgame prose, Frostcraft damage graphs)
 *  return [] and are skipped. */
function dbCheckpoints(section: string, heading: string): string[] {
  if (/base game|world progression/i.test(section)) return ['rank-hr-endgame', 'story-hr-clear'];
  if (/act i\b|rumblings/i.test(section)) return ['rank-mr-1', 'story-mr-early'];
  if (/act ii\b|iceborne wyvern/i.test(section)) return ['rank-mr-2', 'story-mr-story'];
  if (/act iii\b|wish inherited/i.test(section)) return ['rank-mr-3', 'story-mr-story'];
  if (/act iv\b|unnatural disasters/i.test(section)) {
    return [/\b4\.4\.2\b/.test(heading) ? 'rank-mr-5' : 'rank-mr-4', 'story-mr-story'];
  }
  return [];
}

// The marquee counters use long prose sections in hard-hunt-builds.md (unlike the compact
// AT/special templates), so they're encoded here from that curated content rather than
// fragile-parsed. Attribution points back at the curated file.
const MARQUEE_COUNTERS: CounterGuidance[] = [
  {
    id: 'cg-alatreon',
    targetMonster: 'alatreon',
    bringElement: [
      { element: 'Ice', swappable: true },
      { element: 'Fire', swappable: true },
    ],
    resist: { elements: ['Dragon'], blights: ['iceblight', 'fireblight'], notes: 'Blight Resistance 3' },
    mantles: ['Rocksteady', 'Temporal'],
    keySkills: [
      { name: 'Critical Element' },
      { name: 'Weakness Exploit', level: 3 },
      { name: 'Health Boost', level: 3 },
      { name: 'Blight Resistance', level: 3 },
      { name: 'Partbreaker' },
    ],
    mechanic:
      'The one mandatory elemental check: bring the element opposite its active phase (Ice vs its Fire phase, Fire vs its Ice), deal enough elemental damage to weaken Escaton Judgement, and break the horn. Dedicated melee sets in anti-alatreon-builds.md.',
    attribution: { source: 'hard-hunt-builds.md / anti-alatreon-builds.md (curated)' },
  },
  {
    id: 'cg-fatalis',
    targetMonster: 'fatalis',
    bringElement: [{ element: 'Dragon' }],
    resist: { elements: ['Fire'], notes: 'Fire Resistance ≥20 (or Blight Resistance)' },
    mantles: ['Temporal', 'Rocksteady'],
    keySkills: [
      { name: 'Health Boost', level: 3 },
      { name: 'Divine Blessing' },
      { name: 'Partbreaker' },
      { name: 'Heavy Artillery' },
      { name: 'Tool Specialist' },
    ],
    mechanic:
      'DPS + survival check: keep it enraged (into phase 2 by ~7 min, phase 3 by ~15 min), break the head to weaken the fire attacks. Dragon element (Alatreon weapons) where element matters. The per-weapon Fatalis meta files ARE the build.',
    attribution: { source: 'hard-hunt-builds.md (curated)' },
  },
  {
    id: 'cg-safi-jiiva',
    targetMonster: 'safi-jiiva',
    bringElement: [{ element: 'element / fastest-clearing ammo' }],
    keySkills: [{ name: 'Partbreaker' }, { name: 'Health Boost', level: 3 }],
    mechanic:
      'Timed 3-room siege: consistent damage + part breaks per room. Anti-Safi "peasant" sets and optimized P1/R15 sets in safi-endgame.md.',
    attribution: { source: 'hard-hunt-builds.md / safi-endgame.md (curated)' },
  },
  {
    id: 'cg-kulve-taroth',
    targetMonster: 'kulve-taroth',
    bringElement: [
      { element: 'Thunder', swappable: true },
      { element: 'Ice' },
    ],
    resist: { elements: ['Fire'], notes: 'Fire Resistance ~20+' },
    mantles: ['Temporal', 'Rocksteady'],
    keySkills: [
      { name: 'Partbreaker' },
      { name: 'Health Boost', level: 3 },
      { name: 'Fire Resistance' },
      { name: 'Agitator' },
    ],
    mechanic:
      'Break 15+ gold parts before enrage; Thunder while gold-plated, then swap to Ice for the exposed body. Soften the red-hot chest with bombs; dodge the ceiling-collapse ultimate.',
    attribution: { source: 'hard-hunt-builds.md (curated)' },
  },
];

function parseCounterGuidance(): CounterGuidance[] {
  const md = read('hard-hunt-builds.md');
  const out: CounterGuidance[] = [];
  // Each monster template is a `### <Monster>` block with `- **Bring** … · **Resist** …` lines.
  for (const block of md.split(/\n(?=### )/)) {
    const head = /^###\s+(.*)$/m.exec(block)?.[1];
    if (!head) continue;
    const monster = head.replace(/\*.*$/, '').replace(/\(.*$/, '').trim();
    if (!/^(AT |Furious|Raging|Frostfang|Ruiner|Kulve)/.test(monster) && !/Alatreon|Fatalis|Safi/.test(monster)) continue;
    const bring = /\*\*Bring\*\*\s*([^·\n]+)/.exec(block)?.[1]?.trim();
    const resist = /\*\*Resist\*\*\s*([^·\n]+)/.exec(block)?.[1]?.trim();
    if (!bring) continue;
    out.push({
      id: `cg-${slug(monster)}`,
      targetMonster: slug(monster),
      archTempered: /^AT /.test(monster),
      bringElement: [{ element: bring.replace(/[·].*$/, '').trim() }],
      resist: resist ? { notes: resist } : undefined,
      mechanic: /\*\*Must-do\*\*\s*([^\n]+)/.exec(block)?.[1]?.trim(),
      attribution: { source: 'hard-hunt-builds.md (GameWith/Game8)' },
    });
  }
  return out;
}

// --- validate + integrity -------------------------------------------------------
function validate(bundle: GuidesBundle): { valid: boolean; errors: string[] } {
  const schema = JSON.parse(readFileSync(join(ROOT, 'data/schema/guides.schema.json'), 'utf8'));
  const ajv = new Ajv({ allErrors: true });
  const v = ajv.compile(schema);
  const valid = v(bundle) === true;
  return { valid, errors: (v.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message ?? ''}`.trim()) };
}
function integrity(bundle: GuidesBundle, data: GameData): string[] {
  const ids = new Set<string>([
    ...data.armor.map((a) => a.id),
    ...data.weapons.map((w) => w.id),
    ...data.charms.map((c) => c.id),
    ...data.decorations.map((d) => d.id),
  ]);
  const cpIds = new Set(bundle.checkpoints.map((c) => c.id));
  const errors: string[] = [];
  for (const b of bundle.builds) {
    for (const cp of b.checkpointIds) if (!cpIds.has(cp)) errors.push(`build ${b.id}: unknown checkpoint ${cp}`);
    const refs = [b.weapon, ...b.armor, ...(b.charm ? [b.charm] : [])];
    for (const r of refs) {
      if (r.refId && !ids.has(r.refId)) errors.push(`build ${b.id}: refId not in gamedata∪supplement: ${r.refId}`);
      if (!r.refId && !r.unresolved) errors.push(`build ${b.id}: ref "${r.label}" neither resolved nor flagged`);
    }
  }
  return errors;
}

// --- write ----------------------------------------------------------------------
function main(): void {
  const data = loadGameData();
  const { bundle, gaps } = buildGuides();

  const { valid, errors } = validate(bundle);
  if (!valid) {
    console.error('❌ guides schema validation failed:\n' + errors.slice(0, 25).join('\n'));
    process.exit(1);
  }
  const intErrs = integrity(bundle, data);
  if (intErrs.length) {
    console.error('❌ guides integrity failed:\n' + intErrs.slice(0, 25).join('\n'));
    process.exit(1);
  }

  const dir = join(ROOT, 'data/mh-world', GAMEDATA_VERSION);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'guides.json'), JSON.stringify(bundle, null, 2) + '\n');
  writeFileSync(
    join(ROOT, 'data/mh-world', 'guides-current.ts'),
    `// GENERATED by \`npm run import:guides\` -- do not edit by hand.\n` +
      `import type { GuidesBundle } from '../../lib/domain/guides/types';\n` +
      `import guides from './${GAMEDATA_VERSION}/guides.json';\n\n` +
      `export const GUIDES_DATA_VERSION = '${GAMEDATA_VERSION}';\n` +
      `export const mhWorldGuides = guides as unknown as GuidesBundle;\n`,
  );

  // gap report
  const byKind = new Map<string, number>();
  for (const g of gaps) byKind.set(g.kind.split(':')[0]!, (byKind.get(g.kind.split(':')[0]!) ?? 0) + 1);
  console.log(`✅ guides.json: ${bundle.builds.length} builds, ${bundle.counterGuidance.length} counter-guidance, ${bundle.checkpoints.length} checkpoints.`);
  console.log(`   unresolved gear refs: ${gaps.length}` + (gaps.length ? ` (${[...byKind].map(([k, n]) => `${k}:${n}`).join(', ')})` : ''));
  if (gaps.length) {
    const uniq = [...new Set(gaps.map((g) => `${g.kind}  ${g.label}`))].slice(0, 40);
    console.log('   distinct unresolved (sample):\n     ' + uniq.join('\n     '));
  }
}

main();
