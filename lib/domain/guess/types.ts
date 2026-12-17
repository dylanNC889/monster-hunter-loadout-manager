// Types for Guess the Monster (Feature 004). MonstersBundle mirrors the bundled
// `monsters.json`; the rest is the game's pure state. No framework or IO
// dependencies, like lib/domain/types.ts.

/** Ecology class, as MHWorldData's `ecology_en`, slugged. */
export type MonsterType =
  | 'flying-wyvern'
  | 'elder-dragon'
  | 'brute-wyvern'
  | 'fanged-wyvern'
  | 'bird-wyvern'
  | 'piscine-wyvern'
  | 'fanged-beast'
  | 'relict';

export const MONSTER_TYPES: readonly MonsterType[] = [
  'flying-wyvern',
  'elder-dragon',
  'brute-wyvern',
  'fanged-wyvern',
  'bird-wyvern',
  'piscine-wyvern',
  'fanged-beast',
  'relict',
];

export type Element = 'fire' | 'water' | 'thunder' | 'ice' | 'dragon';
export const ELEMENTS: readonly Element[] = ['fire', 'water', 'thunder', 'ice', 'dragon'];

export type Status = 'poison' | 'sleep' | 'paralysis' | 'blast' | 'stun';
export const STATUSES: readonly Status[] = ['poison', 'sleep', 'paralysis', 'blast', 'stun'];

/** Blights and ailments a monster can inflict on the hunter (MHWorldData monster_ailments). */
export type Ailment =
  | 'fireblight'
  | 'waterblight'
  | 'thunderblight'
  | 'iceblight'
  | 'dragonblight'
  | 'blastblight'
  | 'poison'
  | 'sleep'
  | 'paralysis'
  | 'bleed'
  | 'stun'
  | 'mud'
  | 'effluvia'
  | 'defense-down';

export const AILMENTS: readonly Ailment[] = [
  'fireblight',
  'waterblight',
  'thunderblight',
  'iceblight',
  'dragonblight',
  'blastblight',
  'poison',
  'sleep',
  'paralysis',
  'bleed',
  'stun',
  'mud',
  'effluvia',
  'defense-down',
];

/** Roar / wind pressure / tremor strength. 'none' when the source cell is empty. Wind and tremor
 *  are kept in the data but not asked about: the source leaves them empty for most Iceborne
 *  monsters, so a "No" could be wrong. */
export type Strength = 'none' | 'small' | 'large' | 'extreme';

/** Weakness stars, 0-3, as shown in the in-game Hunter's Notes. */
export type Stars = 0 | 1 | 2 | 3;

/** Everything the game can answer about one large monster. All of it is sourced
 *  from MHWorldData (pinned commit) except `variantOf`, which is derived from names,
 *  `sizeCm`, which comes from the SmartHunter overlay's game data (see `provenance.sizeSource`),
 *  and any fields filled from the provenance-stamped monsters supplement. Attributes the source
 *  covers only partly (habitats, breakable/severable parts) are deliberately absent. */
export interface MonsterFacts {
  /** Same id scheme as planner.json monsters: `mhw-monster-<MHWorldData id>`. */
  id: string;
  name: string;
  type: MonsterType;
  expansion: 'base' | 'iceborne';
  /** Normal-form element weaknesses (alternate forms such as Alatreon's are ignored). */
  weakness: Record<Element, Stars>;
  /** Normal-form status weaknesses. */
  statusWeakness: Record<Status, Stars>;
  /** Ailments it can inflict; empty if none. */
  inflicts: Ailment[];
  roar: Strength;
  wind: Strength;
  tremor: Strength;
  traps: { pitfall: boolean; shock: boolean };
  /** Id of the monster it is a subspecies/variant of, when another monster's full name
   *  ends this one's name on a word boundary (e.g. Pink Rathian → Rathian). */
  variantOf: string | null;
  /** The game's base size in cm: the size of an average one (scale 1.0), the figure crown
   *  sizes are measured from. E.g. Rathalos 1704.22, Zorah Magdaros 25764.59. */
  sizeCm: number;
}

export interface MonstersBundle {
  title: { id: string; name: string; dataVersion: string };
  provenance: {
    source: string;
    sourceVersion: string;
    importedAt: string;
    license: string;
    /** E.g. which monsters were left out of the roster, and why. */
    notes?: string[];
    /** Where `sizeCm` comes from (a second source, pinned like the first). */
    sizeSource: {
      source: string;
      sourceVersion: string;
      license: string;
      /** The licence's copyright line, kept because MIT asks for it. */
      copyright: string;
    };
  };
  monsters: MonsterFacts[];
}

// --- Questions -----------------------------------------------------------------

export type QuestionCategory =
  | 'type'
  | 'expansion'
  | 'weakness'
  | 'status'
  | 'inflicts'
  | 'roar'
  | 'traps'
  | 'size'
  | 'variant'
  | 'name';

/** A yes/no question the player can ask. `answer` must be pure and total. */
export interface Question {
  /** Stable id, e.g. 'type:flying-wyvern', 'weak:fire', 'letter:r'. */
  id: string;
  category: QuestionCategory;
  /** As shown, e.g. "Is it weak to fire? (2★ or more)". */
  text: string;
  /** Extra search words beyond the text, e.g. ['element', 'flame']. */
  keywords: string[];
  answer: (monster: MonsterFacts) => boolean;
}

// --- Game ----------------------------------------------------------------------

export interface AskedQuestion {
  questionId: string;
  answer: boolean;
}

export type GameStatus = 'playing' | 'won' | 'gave-up';

/** Serializable game state (saved to the browser so a reload keeps the game). */
export interface GameState {
  /** Bumped if the shape changes; stale saves are discarded. */
  version: 1;
  titleId: string;
  secretId: string;
  asked: AskedQuestion[];
  /** Monster ids guessed, in order; the last is the secret when status is 'won'. */
  guesses: string[];
  status: GameStatus;
}
