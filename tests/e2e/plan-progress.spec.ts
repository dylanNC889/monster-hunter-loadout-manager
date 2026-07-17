import { test, expect } from '@playwright/test';
import { pickGear } from './gear';

/** US5: mark materials collected, watch completion update, and confirm it persists. */
test('mark materials collected and track completion', async ({ page }) => {
  await page.goto('/build');
  await pickGear(page, 'Head', 'Bazel Helm α');
  await page.getByLabel('Loadout name').fill('Progress Goal');
  await page.getByRole('button', { name: 'Set as goal' }).click();

  await page.goto('/plan');
  await page.getByRole('link', { name: 'Progress Goal (goal)' }).click();

  const meter = page.getByRole('progressbar', { name: 'Materials collected' });
  await expect(meter).toHaveAttribute('aria-valuenow', '0');

  // Check off the first material in the checklist.
  const firstMat = page.locator('.checklist-mats li').first();
  await firstMat.getByRole('checkbox').check();
  await expect(firstMat).toHaveClass(/done/);
  // Completion moves off zero.
  await expect(meter).not.toHaveAttribute('aria-valuenow', '0');

  // Persists on reload (browser-local).
  await page.reload();
  await expect(page.locator('.checklist-mats li').first().getByRole('checkbox')).toBeChecked();
});
