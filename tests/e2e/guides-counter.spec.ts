import { test, expect } from '@playwright/test';

/** US5: counter builds + guidance by target monster; full roster reachable (SC-003). */
test('counter-by-monster shows guidance and the marquee roster is reachable', async ({ page }) => {
  await page.goto('/guides');
  await page.getByLabel('Weapon').selectOption({ label: 'Great Sword' });
  await page.getByRole('radio', { name: 'Target monster' }).check();

  // Alatreon (a marquee counter) is in the roster and links to its counter page.
  const alatreon = page.getByRole('link', { name: 'Alatreon', exact: true });
  await expect(alatreon).toBeVisible();
  await alatreon.click();

  await expect(page).toHaveURL(/\/guides\/counter\/alatreon/);
  await expect(page.getByRole('heading', { name: /Countering Alatreon/i })).toBeVisible();
  // Counter Guidance panel is distinct from a build (FR-009) and lists what to bring.
  await expect(page.getByText('counter guidance')).toBeVisible();
  await expect(page.getByText('Bring', { exact: true })).toBeVisible();
});
