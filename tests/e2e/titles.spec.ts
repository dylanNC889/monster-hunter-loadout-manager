import { test, expect } from '@playwright/test';
import { gearOption } from './gear';

test('switching title changes gear and prevents cross-title mixing (US5, FR-009)', async ({ page }) => {
  await page.goto('/build');
  const filter = page.getByLabel('Filter Weapon by name or skill');

  // Default title: MH World
  await filter.fill('Kadachi');
  await expect(gearOption(page, 'Weapon', 'Flying Kadachi Strikebow')).not.toHaveCount(0);

  // Switch to MH Rise: its weapons show, and MH World's are gone.
  await page.getByLabel('Active game title').selectOption('mh-rise');
  await filter.fill('Kamura');
  await expect(gearOption(page, 'Weapon', 'Kamura Cleaver')).toHaveCount(1);
  await filter.fill('Kadachi');
  await expect(gearOption(page, 'Weapon', 'Flying Kadachi Strikebow')).toHaveCount(0);
});
