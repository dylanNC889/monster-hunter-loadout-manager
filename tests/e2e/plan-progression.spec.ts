import { test, expect } from '@playwright/test';
import { pickGear } from './gear';

/** US6: the progression path orders the ranks a goal needs and highlights the next
 *  one given the player's progress. */
test('progression path highlights the next rank to reach', async ({ page }) => {
  await page.goto('/build');
  // Mix a High Rank piece and a Master Rank piece so the path has two steps.
  await pickGear(page, 'Head', 'Bazel Helm α'); // High Rank
  await pickGear(page, 'Chest', 'Rimeguard Mail α+'); // Master Rank
  await page.getByLabel('Loadout name').fill('Path Goal');
  await page.getByRole('button', { name: 'Set as goal' }).click();

  await page.goto('/plan');
  await page.getByRole('link', { name: 'Path Goal (goal)' }).click();

  await expect(page.getByRole('heading', { name: 'Progression path' })).toBeVisible();
  const steps = page.locator('.progression-steps li');
  await expect(steps).toHaveCount(2);

  // At High Rank: High is reached, Master is the next step.
  await page.getByLabel('Your hunter rank').selectOption('high');
  await expect(page.locator('.progression-steps li.reached')).toContainText('High Rank');
  await expect(page.locator('.progression-steps li.next')).toContainText('Master Rank');
});
