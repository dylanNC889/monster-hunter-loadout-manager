import { test, expect } from '@playwright/test';

test.describe('Gear search / filter (US1, FR-010)', () => {
  test('filters weapons by name text', async ({ page }) => {
    await page.goto('/build');
    const weapon = page.getByLabel('Weapon', { exact: true });
    await page.getByLabel('Filter Weapon by name or skill').fill('kadachi');
    await expect(weapon.locator('option', { hasText: 'Flying Kadachi Strikebow' })).toHaveCount(1);
    await expect(weapon.locator('option', { hasText: 'Empress Sword' })).toHaveCount(0);
  });

  // The skill filter is exercised on armor rather than weapons: the imported
  // mhw-db dataset records no innate skills on any weapon, only decoration slots.
  test('filters armor by a granted skill name', async ({ page }) => {
    await page.goto('/build');
    const chest = page.getByLabel('Chest', { exact: true });
    await page.getByLabel('Filter Chest by name or skill').fill('guard');
    await expect(chest.locator('option', { hasText: 'Bazel Mail Alpha' })).toHaveCount(1);
    await expect(chest.locator('option', { hasText: 'Leather Mail' })).toHaveCount(0);
  });
});
