import { test, expect } from '@playwright/test';

/** US3: open a guide build in the builder as a pre-populated, editable copy. */
test('open in builder pre-populates the build; the guide is unchanged', async ({ page }) => {
  await page.goto('/guides');
  await page.getByLabel('Weapon').selectOption({ label: 'Great Sword' });
  await page.locator('.build-card a').first().click();
  await expect(page).toHaveURL(/\/guides\/build\//);

  await page.getByRole('link', { name: 'Open in builder' }).click();
  await expect(page).toHaveURL(/\/build\?b=/);

  // The builder loaded with the build seeded — its skills panel is populated (gear was set).
  await expect(page.getByRole('button', { name: 'Set as goal' })).toBeVisible();
  await expect(page.locator('.skill-row, .computed-skill, .skills li').first()).toBeVisible();

  // The curated guide is read-only: going back leaves it intact.
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Gear' })).toBeVisible();
});
