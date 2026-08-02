import { describe, it, expect } from 'vitest';
import type { GameData } from '../../../lib/domain/types';
import { buildResolver, norm } from '../../../lib/domain/guides/resolve';

// Minimal fixture exercising every resolution path from research.md (D7 + appendix).
const data: GameData = {
  title: { id: 'mh-world', name: 'MH World', dataVersion: 'test' },
  skills: [],
  bonuses: [],
  decorations: [
    { id: 'd-expert4', name: 'Expert Jewel+ 4', size: 4, skills: [] },
    { id: 'd-harddragon4', name: 'Hard Dragon Res Jewel 4', size: 4, skills: [] },
  ],
  charms: [
    { id: 'c-challenger5', name: 'Challenger Charm V', skills: [] },
    { id: 'c-razor', name: 'Razor Sharp Charm', skills: [] }, // single-level: no roman numeral
  ],
  weapons: [
    { id: 'w-lightbreak', name: 'Lightbreak Blade', type: 'great-sword', slots: [], skills: [] },
    { id: 'w-platinum', name: 'Platinum Dawn', type: 'sword-and-shield', slots: [], skills: [] },
    { id: 'w-defhbg5', name: 'Defender Heavy Bowgun V', type: 'heavy-bowgun', slots: [], skills: [] },
  ],
  armor: [
    // Teostra MR set: display "Kaiser …", setName "Teostra …"
    { id: 'a-kaiser-chest', name: 'Kaiser Mail β+', slot: 'chest', decorationSlots: [4, 1, 1], skills: [], setName: 'Teostra β+' },
    // γ+ head with the "Helm" noun (transcription drops it + double-space in real data)
    { id: 'a-rime-head', name: 'Rimeguard Helm γ+', slot: 'head', decorationSlots: [4], skills: [], setName: 'Rimeguard γ+' },
    // Rajang head: display "Golden Headdress", setName "Rajang"
    { id: 'a-rajang-head', name: 'Golden Headdress β+', slot: 'head', decorationSlots: [1], skills: [], setName: 'Rajang β+' },
    // abbreviation target
    { id: 'a-brachy-arms', name: 'Brachydios Braces α+', slot: 'arms', decorationSlots: [2], skills: [], setName: 'Brachydios α+' },
  ],
};

const r = buildResolver(data);

describe('guides gear resolver', () => {
  it('resolves an exact display name', () => {
    expect(r.armor('Kaiser Mail β+', 'chest')).toBe('a-kaiser-chest');
    expect(r.weapon('Lightbreak Blade')).toBe('w-lightbreak');
  });

  it('resolves armor by setName + slot (Teostra β+ → Kaiser piece)', () => {
    expect(r.armor('Teostra β+', 'chest')).toBe('a-kaiser-chest');
  });

  it('resolves dropped-noun head shorthand (Rimeguard γ+ → Rimeguard Helm γ+)', () => {
    expect(r.armor('Rimeguard γ+', 'head')).toBe('a-rime-head');
  });

  it('resolves ref-with-noun vs short setName (Rajang Helm β+ → Golden Headdress)', () => {
    expect(r.armor('Rajang Helm β+', 'head')).toBe('a-rajang-head');
  });

  it('applies the abbreviation alias table (Raging Brachy → Brachydios)', () => {
    expect(r.armor('Raging Brachy α+', 'arms')).toBe('a-brachy-arms');
  });

  it('strips [phial]/stat annotations before matching', () => {
    expect(r.weapon('Lightbreak Blade [Impact phial]')).toBe('w-lightbreak');
    expect(r.weapon('Lightbreak Blade (Raw 1440, Affinity 0%)')).toBe('w-lightbreak');
  });

  it('applies the v12.0 rename + tier typo weapon maps', () => {
    expect(r.weapon('Shining Wyvern Blade')).toBe('w-platinum');
    expect(r.weapon('Defender Heavy Bowgun')).toBe('w-defhbg5');
  });

  it('resolves single-level charms transcribed with a spurious level', () => {
    expect(r.charm('Razor Sharp Charm I')).toBe('c-razor');
    expect(r.charm('Challenger Charm V')).toBe('c-challenger5');
  });

  it('resolves decorations `+`/size-insensitively and via the typo map', () => {
    expect(r.decoration('Expert Jewel 4')).toBe('d-expert4');
    expect(r.decoration('Expert Jewel+ 4')).toBe('d-expert4');
    expect(r.decoration('Hard Dragon Res Jewel 3')).toBe('d-harddragon4');
  });

  it('returns null for genuinely unknown gear (caller flags unresolved — FR-015)', () => {
    expect(r.armor('Nonexistent Helm β+', 'head')).toBeNull();
    expect(r.weapon('Totally Fake Weapon')).toBeNull();
  });

  it('norm() collapses whitespace, apostrophes and "β +"', () => {
    expect(norm("Safi'jiiva  β +")).toBe('safijiiva β+');
  });
});
