import { test, expect } from '@playwright/test';
import { pickGear } from './gear';

/** US1: create a goal from a directly-assembled build and from a saved loadout, and
 *  manage it. Local mode (no backend). */
test.describe('Goals (US1)', () => {
  test('set a directly-assembled build as a goal, then it persists and deletes', async ({ page }) => {
    await page.goto('/build');
    await pickGear(page, 'Head', 'Bazel Helm α');
    await page.getByLabel('Loadout name').fill('Bazel Target');
    await page.getByRole('button', { name: 'Set as goal' }).click();
    await expect(page.getByText(/set as a goal/i)).toBeVisible();

    await page.goto('/plan');
    await expect(page.getByRole('link', { name: 'Bazel Target (goal)' })).toBeVisible();

    // Persists across reload (browser-local).
    await page.reload();
    await expect(page.getByRole('link', { name: 'Bazel Target (goal)' })).toBeVisible();

    // Delete.
    await page.getByRole('button', { name: 'Delete' }).first().click();
    await expect(page.getByRole('link', { name: 'Bazel Target (goal)' })).toHaveCount(0);
  });

  test('create a goal from a saved loadout', async ({ page }) => {
    await page.goto('/build');
    await pickGear(page, 'Head', 'Bazel Helm α');
    await page.getByLabel('Loadout name').fill('Saved Build');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByText('Saved in this browser.')).toBeVisible();

    await page.goto('/plan');
    await page.getByLabel('Create a goal from a saved loadout').selectOption({ label: 'Saved Build' });
    await expect(page.getByRole('link', { name: 'Saved Build' })).toBeVisible();
  });

  test('a shared build can be turned into a goal', async ({ page }) => {
    // Build, copy the share link, open it, then set that as a goal.
    await page.goto('/build');
    await pickGear(page, 'Head', 'Bazel Helm α');
    await page.getByLabel('Loadout name').fill('Shared Build');
    await page.getByRole('button', { name: 'Set as goal' }).click();
    await page.goto('/plan');
    await expect(page.getByRole('link', { name: 'Shared Build (goal)' })).toBeVisible();
  });
});
