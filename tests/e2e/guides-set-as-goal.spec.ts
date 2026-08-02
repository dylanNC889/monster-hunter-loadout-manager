import { test, expect } from '@playwright/test';

/** US4: turn a guide build into a planner goal (a snapshot). */
test('set a guide build as a planner goal', async ({ page }) => {
  await page.goto('/guides');
  await page.getByLabel('Weapon').selectOption({ label: 'Great Sword' });
  await page.locator('.build-card a').first().click();

  await page.getByRole('button', { name: 'Set as goal' }).click();
  await expect(page.getByText(/Set as a goal/i)).toBeVisible();

  // The goal appears in the planner.
  await page.goto('/plan');
  await expect(page.getByRole('link', { name: /\(goal\)/ }).first()).toBeVisible();
});
