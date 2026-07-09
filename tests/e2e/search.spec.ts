import { test, expect } from '@playwright/test';

test.describe('Gear search / filter (US1, FR-010)', () => {
  test('filters weapons by type text', async ({ page }) => {
    await page.goto('/build');
    const weapon = page.getByLabel('Weapon', { exact: true });
    await page.getByLabel('Filter Weapon by name or skill').fill('bow');
    await expect(weapon.locator('option', { hasText: 'Flying Kadachi Strikebow' })).toHaveCount(1);
    await expect(weapon.locator('option', { hasText: 'Buster Sword' })).toHaveCount(0);
  });

  test('filters weapons by a granted skill name', async ({ page }) => {
    await page.goto('/build');
    const weapon = page.getByLabel('Weapon', { exact: true });
    await page.getByLabel('Filter Weapon by name or skill').fill('guard');
    await expect(weapon.locator('option', { hasText: 'Empress Sword' })).toHaveCount(1);
    await expect(weapon.locator('option', { hasText: 'Buster Sword' })).toHaveCount(0);
  });
});
