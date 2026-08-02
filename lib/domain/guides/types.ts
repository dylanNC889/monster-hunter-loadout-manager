// Build Progression Guides — domain types (Feature 003).
// Pure data, no framework/IO. Title-agnostic; game variance lives in the data.
// See specs/003-build-progression-guides/data-model.md.

import type { ArmorSlot } from '../types';

export type CheckpointAxis = 'rank' | 'story' | 'counter';
export type Fidelity = 'full' | 'partial';

/** A point in progression a build is anchored to, on one of three axes (FR-002). */
export interface Checkpoint {
  id: string;
  axis: CheckpointAxis;
  /** Ordinal within the axis (ascending = earlier → endgame). Absent for `counter`. */
  order?: number;
  label: string;
  // rank axis (full granularity — FR-003):
  rankTier?: 'LR' | 'HR' | 'MR';
  starLevel?: number; // 1..6
  mr50?: boolean;
  endgameTier?: 'steam' | 'safi' | 'fatalis';
  // story axis:
  milestone?: string;
  // counter axis:
  targetMonster?: string;
  archTempered?: boolean;
}

/** A gear reference, resolved to a stable gamedata id or flagged unresolved (FR-014/015). */
export interface GearRef {
  refId?: string;
  label: string;
  unresolved?: boolean;
  /** For matchup builds whose element is swappable, e.g. "ice|fire" (FR-010). */
  swappableElement?: string;
}
export interface DecoRef {
  refId?: string;
  name: string;
  size: number;
  unresolved?: boolean;
}
export interface ArmorRef extends GearRef {
  slot: ArmorSlot;
  /** Present only when the build is full fidelity (FR-006). */
  decorations?: DecoRef[];
  /** The piece's own innate skills as shown on the card, e.g. "Critical Eye +2". */
  pieceSkills?: string;
}
/** A weapon reference carrying the card's weapon-line detail. */
export interface WeaponRef extends GearRef {
  /** Element/status as shown, e.g. "Fire 390" or "Blast 150". */
  element?: string;
  attack?: number;
  affinity?: number;
  /** Augment/awakening text as shown, e.g. "Augments: Attack, Health". */
  augments?: string;
  /** Weapon decoration(s) from the weapon line (full fidelity). */
  decorations?: DecoRef[];
}
export interface SkillLine {
  id?: string;
  name: string;
  level: number;
}
export interface SetBonusLine {
  id?: string;
  name: string;
  active: boolean;
}
export interface Attribution {
  source: string;
  url?: string;
  /** Names of fields the source recorded as uncertain/illegible (FR-007). */
  uncertainFields?: string[];
}

/** A curated recommended build for a weapon in one title. Read-only reference data. */
export interface GuideBuild {
  id: string;
  /** Display title, from the curated build-card heading. */
  name: string;
  weaponId: string;
  checkpointIds: string[];
  fidelity: Fidelity;
  weapon: WeaponRef;
  armor: ArmorRef[];
  charm?: GearRef;
  skills: SkillLine[];
  setBonuses?: SetBonusLine[];
  notes?: string;
  attribution: Attribution;
  /** Which curated tier it came from (progression/base-game/safi/fatalis/counter/…). */
  provenanceTier?: string;
}

export interface CounterElement {
  element: string;
  swappable?: boolean;
}
/** Gearless counter template for a hard monster — distinct from GuideBuild (FR-009). */
export interface CounterGuidance {
  id: string;
  targetMonster: string;
  archTempered?: boolean;
  bringElement: CounterElement[];
  resist?: { elements?: string[]; blights?: string[]; notes?: string };
  mantles?: string[];
  keySkills?: { name: string; level?: number }[];
  mechanic?: string;
  attribution: Attribution;
}

export interface GuideWeapon {
  id: string;
  name: string;
}
export interface GuidesProvenance {
  gamedataVersion: string;
  sources: { name: string; url?: string }[];
  generatedAt?: string;
  license?: string;
}
export interface GuidesBundle {
  title: { id: string; name: string; dataVersion: string };
  provenance: GuidesProvenance;
  weapons: GuideWeapon[];
  checkpoints: Checkpoint[];
  builds: GuideBuild[];
  counterGuidance: CounterGuidance[];
}
