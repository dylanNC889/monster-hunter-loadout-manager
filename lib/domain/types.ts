// Core game-data + selection types and result shapes for the loadout domain.
// Pure data with no framework or IO dependencies. Title-agnostic (multi-game-ready):
// game-specific variance lives in the data, not in these types or the logic.

export type ArmorSlot = 'head' | 'chest' | 'arms' | 'waist' | 'legs';
export const ARMOR_SLOTS: readonly ArmorSlot[] = ['head', 'chest', 'arms', 'waist', 'legs'];

/** A skill contribution: `level` points toward `skillId`. */
export interface SkillGrant {
  skillId: string;
  level: number;
}

export interface Skill {
  id: string;
  name: string;
  /** Maximum attainable level; points beyond this are wasted. */
  maxLevel: number;
}

export interface Decoration {
  id: string;
  name: string;
  /** Slot size occupied (1..4). Fits a slot of equal or greater size. */
  size: number;
  skills: SkillGrant[];
  /** Rarity tier. Presentation only (sorting); domain logic ignores it. */
  rarity?: number;
}

export interface Weapon {
  id: string;
  name: string;
  type: string;
  /** Decoration slot sizes the weapon provides, e.g. [3, 1]. */
  slots: number[];
  skills: SkillGrant[];
  /** Rarity tier. Presentation only (sorting); domain logic ignores it. */
  rarity?: number;
  /** Raw attack. Presentation only (sort/filter). */
  attack?: number;
  /** Affinity percent, may be negative. Presentation only. */
  affinity?: number;
  /** Element, e.g. 'Fire'. Presentation only (filter). Empty when none. */
  element?: string;
  /**
   * Set bonus this weapon counts toward, if any. MH World's Kjarr weapons count
   * as one piece toward Kulve Taroth Essence.
   */
  bonusId?: string;
}

export interface ArmorPiece {
  id: string;
  name: string;
  slot: ArmorSlot;
  /** Decoration slot sizes this piece provides. */
  decorationSlots: number[];
  skills: SkillGrant[];
  /**
   * Set bonus this piece counts toward (drives set bonuses).
   *
   * NOT the same as `setId`: one bonus spans several sets. Bazel Alpha and Bazel
   * Beta are distinct sets that both feed "Bazelgeuse Protection", and mixing
   * them activates it in game. Counting by `setId` would miss that.
   */
  bonusId?: string;
  /** The specific set this piece belongs to. Display and grouping only. */
  setId?: string;
  /** Display name of the owning set, for labels. Not used by domain logic. */
  setName?: string;
  /** Progression tier, e.g. 'low' | 'high' | 'master'. Title-specific; presentation only. */
  rank?: string;
  /** Monster the set is built from, when known. Search and grouping only. */
  monster?: string;
  /** Rarity tier. Presentation only (sorting); domain logic ignores it. */
  rarity?: number;
  /** Base defense. Presentation only (sort). */
  defense?: number;
  /** Group membership (drives group bonuses). */
  groupId?: string;
}

export interface Charm {
  id: string;
  name: string;
  skills: SkillGrant[];
  /** Rarity tier. Presentation only (sorting); domain logic ignores it. */
  rarity?: number;
}

export type BonusKind = 'set' | 'group';

/** A set/group bonus: grants a skill once enough qualifying pieces are equipped. */
export interface Bonus {
  id: string;
  name: string;
  kind: BonusKind;
  /**
   * The membership key whose equipped pieces are counted. For `kind: 'set'` this
   * matches a piece's `bonusId` (and a weapon's); for `kind: 'group'`, its `groupId`.
   */
  memberId: string;
  ranks: BonusRank[];
}

export interface BonusRank {
  piecesRequired: number;
  skill: SkillGrant;
}

export interface GameTitle {
  id: string;
  name: string;
  dataVersion: string;
}

export interface GameData {
  title: GameTitle;
  skills: Skill[];
  weapons: Weapon[];
  armor: ArmorPiece[];
  decorations: Decoration[];
  charms: Charm[];
  bonuses: Bonus[];
}

/** A piece selection: the chosen item id plus a decoration id (or null) per provided slot. */
export interface PieceSelection {
  id: string;
  /** Aligned by index to the piece's slots; null = empty slot. */
  decorations: (string | null)[];
}

export interface Selection {
  weapon: PieceSelection | null;
  armor: Partial<Record<ArmorSlot, PieceSelection | null>>;
  charm: { id: string } | null;
}

/** Computed skill line after aggregation + capping. */
export interface ComputedSkill {
  skillId: string;
  name: string;
  level: number; // capped at maxLevel
  rawLevel: number; // total before capping
  maxLevel: number;
  wasted: number; // rawLevel - level (points over the cap)
}

export interface ActiveBonus {
  bonusId: string;
  name: string;
  kind: BonusKind;
  piecesEquipped: number;
  grants: SkillGrant[]; // grants from all met ranks
}

export type ValidationCode =
  | 'DECORATION_TOO_LARGE'
  | 'TOO_MANY_DECORATIONS'
  | 'UNKNOWN_ENTITY';

export interface ValidationError {
  code: ValidationCode;
  message: string;
  /** Where the problem is, e.g. "weapon.decorations[1]" or "armor.head". */
  location: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationError[];
}

export interface BuildResult {
  skills: ComputedSkill[];
  bonuses: ActiveBonus[];
  validation: ValidationResult;
}

/** Indexed view of game data for O(1) lookups by id. */
export interface GameIndex {
  data: GameData;
  skill: Map<string, Skill>;
  weapon: Map<string, Weapon>;
  armor: Map<string, ArmorPiece>;
  decoration: Map<string, Decoration>;
  charm: Map<string, Charm>;
  bonuses: Bonus[];
}

export function indexGameData(data: GameData): GameIndex {
  const byId = <T extends { id: string }>(xs: T[]): Map<string, T> =>
    new Map(xs.map((x) => [x.id, x]));
  return {
    data,
    skill: byId(data.skills),
    weapon: byId(data.weapons),
    armor: byId(data.armor),
    decoration: byId(data.decorations),
    charm: byId(data.charms),
    bonuses: data.bonuses,
  };
}
