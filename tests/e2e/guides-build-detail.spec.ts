import { test, expect } from '@playwright/test';

/** US2: a build's full details — gear, decorations, skills, fidelity, attribution. */
test('opening a build shows gear, skills, fidelity, and source attribution', async ({ page }) => {
  await page.goto('/guides');
  await page.getByLabel('Weapon').selectOption({ label: 'Great Sword' });

  const firstBuild = page.locator('.build-card a').first();
  await expect(firstBuild).toBeVisible();
  await firstBuild.click();

  await expect(page).toHaveURL(/\/guides\/build\//);

  // Detail: gear (weapon + armor), a fidelity badge, and source attribution.
  await expect(page.getByRole('heading', { name: 'Gear' })).toBeVisible();
  await expect(page.getByText('Weapon:', { exact: false })).toBeVisible();
  await expect(page.getByText(/full build \(gear \+ decorations\)|set \+ skills/i)).toBeVisible();
  await expect(page.getByText(/Source:/i)).toBeVisible();
  // Game-data attribution notice (FR-016).
  await expect(page.getByText(/© Capcom/i)).toBeVisible();

  // The curated build is read-only reference: navigating back leaves the browser intact.
  await page.getByRole('link', { name: '← Guides' }).click();
  await expect(page.getByRole('heading', { name: 'Build Progression Guides' })).toBeVisible();
});
