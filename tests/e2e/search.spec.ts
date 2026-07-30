import { test, expect } from '@playwright/test';
import { gearOption } from './gear';

test.describe('Gear search / filter (US1, FR-010)', () => {
  test('filters weapons by name text', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Filter Weapon by name or skill').fill('kadachi');
    await expect(gearOption(page, 'Weapon', 'Flying Kadachi Strikebow')).not.toHaveCount(0);
    await expect(gearOption(page, 'Weapon', "Purgation's Atrocity")).toHaveCount(0);
  });

  // MHWorldData records innate weapon skills (Kjarr weapons grant Critical Element);
  // the old mhw-db source had none, which is why this once had to be tested on armor.
  test('filters weapons by a granted skill name', async ({ page }) => {
    await page.goto('/build');
    // Narrow by type so the (large) skill-matched set fits the rendered window.
    await page.getByLabel('Weapon type').selectOption('Great Sword');
    await page.getByLabel('Filter Weapon by name or skill').fill('critical element');
    // Kjárr Fellswords grant Critical Element though their names never say so.
    await expect(gearOption(page, 'Weapon', 'Kjárr Fellsword')).not.toHaveCount(0);
    await expect(gearOption(page, 'Weapon', "Purgation's Atrocity")).toHaveCount(0);
  });

  test('filters armor by a granted skill name', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Chest rank').selectOption('High Rank');
    await page.getByLabel('Filter Chest by name or skill').fill('guard');
    // Bazel Mail α grants Guard; its name never says so.
    await expect(gearOption(page, 'Chest', 'Bazel Mail α')).not.toHaveCount(0);
    await expect(gearOption(page, 'Chest', 'Leather Mail')).toHaveCount(0);
  });

  // Velkhana's armor is named "Rimeguard", so the monster is the only way to find it.
  test('finds armor by the monster its set comes from', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Filter Head by name or skill').fill('velkhana');
    await expect(gearOption(page, 'Head', 'Rimeguard Helm')).not.toHaveCount(0);
    await expect(gearOption(page, 'Head', 'Leather Headgear')).toHaveCount(0);
  });
});
