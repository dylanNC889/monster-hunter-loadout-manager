import { test, expect } from '@playwright/test';

test.describe('Gear search / filter (US1, FR-010)', () => {
  test('filters weapons by name text', async ({ page }) => {
    await page.goto('/build');
    const weapon = page.getByLabel('Weapon', { exact: true });
    await page.getByLabel('Filter Weapon by name or skill').fill('kadachi');
    await expect(weapon.locator('option', { hasText: 'Flying Kadachi Strikebow' })).not.toHaveCount(0);
    await expect(weapon.locator('option', { hasText: "Purgation's Atrocity" })).toHaveCount(0);
  });

  // MHWorldData records innate weapon skills (Kjarr weapons grant Critical Element);
  // the old mhw-db source had none, which is why this once had to be tested on armor.
  test('filters weapons by a granted skill name', async ({ page }) => {
    await page.goto('/build');
    const weapon = page.getByLabel('Weapon', { exact: true });
    await page.getByLabel('Filter Weapon by name or skill').fill('critical element');
    await expect(weapon.locator('option', { hasText: 'Kjárr Fellsword' })).not.toHaveCount(0);
    await expect(weapon.locator('option', { hasText: "Purgation's Atrocity" })).toHaveCount(0);
  });

  test('filters armor by a granted skill name', async ({ page }) => {
    await page.goto('/build');
    const chest = page.getByLabel('Chest', { exact: true });
    await page.getByLabel('Filter Chest by name or skill').fill('guard');
    await expect(chest.locator('option', { hasText: 'Bazel Mail α' })).toHaveCount(1);
    await expect(chest.locator('option', { hasText: 'Leather Mail' })).toHaveCount(0);
  });

  // Velkhana's armor is named "Rimeguard", so the monster is the only way to find it.
  test('finds armor by the monster its set comes from', async ({ page }) => {
    await page.goto('/build');
    const head = page.getByLabel('Head', { exact: true });
    await page.getByLabel('Filter Head by name or skill').fill('velkhana');
    await expect(head.locator('option', { hasText: 'Rimeguard Helm' })).not.toHaveCount(0);
    await expect(head.locator('option', { hasText: 'Leather Headgear' })).toHaveCount(0);
  });
});
