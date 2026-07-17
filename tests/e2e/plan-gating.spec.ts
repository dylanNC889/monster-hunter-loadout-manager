import { test, expect } from '@playwright/test';
import { pickGear } from './gear';

/** US4: rank gating. A Master Rank piece is flagged locked when the player reports
 *  a lower hunter rank. */
test('gating shows required rank and flags pieces locked below it', async ({ page }) => {
  await page.goto('/build');
  await pickGear(page, 'Head', 'Rimeguard Helm α+'); // Velkhana, Master Rank
  await page.getByLabel('Loadout name').fill('Gating Goal');
  await page.getByRole('button', { name: 'Set as goal' }).click();

  await page.goto('/plan');
  await page.getByRole('link', { name: 'Gating Goal (goal)' }).click();

  // Build needs Master Rank.
  await expect(page.getByText(/needs\s+Master Rank/i)).toBeVisible();

  // At High Rank, the Master piece is locked.
  await page.getByLabel('Your hunter rank').selectOption('high');
  await expect(page.locator('.piece-rank.locked')).toBeVisible();

  // At Master Rank, nothing is locked, and the choice persists on reload.
  await page.getByLabel('Your hunter rank').selectOption('master');
  await expect(page.locator('.piece-rank.locked')).toHaveCount(0);
  await page.reload();
  await expect(page.getByLabel('Your hunter rank')).toHaveValue('master');
});
