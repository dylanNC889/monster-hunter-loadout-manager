import { test, expect } from '@playwright/test';
import { expectNoA11yViolations } from './axe';

test('save, list, persist, open, and delete a loadout locally (US2)', async ({ page }) => {
  await page.goto('/build');
  await page.getByLabel('Head', { exact: true }).selectOption('mhw-armor-517');
  await page.getByLabel('Loadout name').fill('E2E Test Build');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved in this browser.')).toBeVisible();

  await page.goto('/loadouts');
  await expect(page.getByRole('link', { name: 'E2E Test Build' })).toBeVisible();
  await expectNoA11yViolations(page); // a11y sweep of the save/manage flow (T058)

  // Persists across reloads
  await page.reload();
  await expect(page.getByRole('link', { name: 'E2E Test Build' })).toBeVisible();

  // Open restores the exact build
  await page.getByRole('link', { name: 'Open' }).first().click();
  await expect(page.getByLabel('Loadout name')).toHaveValue('E2E Test Build');
  await expect(page.getByLabel('Head', { exact: true })).toHaveValue('mhw-armor-517');

  // Delete removes it
  await page.goto('/loadouts');
  await page.getByRole('button', { name: 'Delete' }).first().click();
  await expect(page.getByRole('link', { name: 'E2E Test Build' })).toHaveCount(0);
});
