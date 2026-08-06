import { test, expect } from '@playwright/test';
import { pickGear } from './gear';

/** US2: open a goal and see the materials it needs — per piece and aggregated. */
test('a goal shows the materials needed to make it', async ({ page }) => {
  await page.goto('/build');
  // Bazel Helm α crafts from Bazelgeuse Carapace ×5 (+ others).
  await pickGear(page, 'Head', 'Bazel Helm α');
  await page.getByLabel('Loadout name').fill('Materials Goal');
  await page.getByRole('button', { name: 'Set as goal' }).click();

  await page.goto('/plan');
  await page.getByRole('link', { name: 'Materials Goal (goal)' }).click();

  // Aggregated total table lists the material and its quantity.
  await expect(page.getByRole('heading', { name: 'Materials still needed' })).toBeVisible();
  const totalRow = page.locator('.mats tr', { hasText: 'Bazelgeuse Carapace' });
  await expect(totalRow).toBeVisible();
  await expect(totalRow).toContainText('5×');
  // US3: the row also shows where to get it (Bazelgeuse, a High Rank source).
  await expect(totalRow).toContainText('Bazelgeuse');
  await expect(totalRow).toContainText('HR');

  // Per-piece breakdown names the piece.
  await expect(page.getByRole('heading', { name: 'By piece' })).toBeVisible();
  await expect(page.locator('.planner-piece-name')).toContainText('Bazel Helm α');
});

test('a goal with a non-craftable weapon shows its acquisition', async ({ page }) => {
  await page.goto('/build');
  // Filter to a Kjárr weapon (non-craftable → Kulve Taroth).
  await page.getByLabel('Filter Weapon by name or skill').fill('Kjárr Fellsword');
  await page.getByRole('option', { name: /Kjárr Fellsword/ }).first().click();
  await page.getByLabel('Loadout name').fill('Kjarr Goal');
  await page.getByRole('button', { name: 'Set as goal' }).click();

  await page.goto('/plan');
  await page.getByRole('link', { name: 'Kjarr Goal (goal)' }).click();
  await expect(page.getByText(/Kulve Taroth/)).toBeVisible();
});
