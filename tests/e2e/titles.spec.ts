import { test, expect } from '@playwright/test';

test('switching title changes gear and prevents cross-title mixing (US5, FR-009)', async ({ page }) => {
  await page.goto('/build');
  const weapon = page.getByLabel('Weapon', { exact: true });

  // Default title: MH World
  await expect(weapon.locator('option', { hasText: 'Flying Kadachi Strikebow' })).not.toHaveCount(0);

  // Switch to MH Rise
  await page.getByLabel('Active game title').selectOption('mh-rise');
  await expect(weapon.locator('option', { hasText: 'Kamura Cleaver' })).toHaveCount(1);
  await expect(weapon.locator('option', { hasText: 'Flying Kadachi Strikebow' })).toHaveCount(0);
});
