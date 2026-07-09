import { describe, it, expect } from 'vitest';
import {
  ARMOR_RANK_ORDER,
  armorRankLabel,
  titleCaseSlug,
  weaponTypeLabel,
} from '../../lib/data/labels';

describe('gear grouping labels', () => {
  it('title-cases slugs, keeping minor words lowercase', () => {
    expect(titleCaseSlug('great-sword')).toBe('Great Sword');
    expect(titleCaseSlug('sword-and-shield')).toBe('Sword and Shield');
    expect(titleCaseSlug('bow')).toBe('Bow');
  });

  it('capitalises a leading minor word', () => {
    expect(titleCaseSlug('a-thing')).toBe('A Thing');
  });

  it('labels every real MH World weapon type', () => {
    expect(weaponTypeLabel('light-bowgun')).toBe('Light Bowgun');
    expect(weaponTypeLabel('charge-blade')).toBe('Charge Blade');
    expect(weaponTypeLabel('insect-glaive')).toBe('Insect Glaive');
  });

  it('labels armor ranks', () => {
    expect(armorRankLabel('low')).toBe('Low Rank');
    expect(armorRankLabel('high')).toBe('High Rank');
    expect(armorRankLabel('master')).toBe('Master Rank');
  });

  it('falls back to title case for an unknown rank', () => {
    expect(armorRankLabel('god-rank')).toBe('God Rank');
  });

  // Alphabetical ordering would put High before Low, which reads as nonsense.
  it('orders ranks by progression, not alphabetically', () => {
    expect(ARMOR_RANK_ORDER).toEqual(['Low Rank', 'High Rank', 'Master Rank']);
    expect([...ARMOR_RANK_ORDER].sort()).not.toEqual(ARMOR_RANK_ORDER);
  });
});
