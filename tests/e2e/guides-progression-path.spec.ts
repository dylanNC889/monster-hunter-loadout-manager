import { test, expect } from '@playwright/test';
import { expectNoA11yViolations } from './axe';

/** US6: an ordered progression path with a clear "next", reordering by axis. */
test('progression path: numbered steps, a clear next, and reordering by axis', async ({ page }) => {
  await page.goto('/guides');
  // T034/FR-016: attribution (© Capcom) is present on guides content.
  await expect(page.getByText(/Game data © Capcom/)).toBeVisible();
  await page.getByLabel('Weapon').selectOption({ label: 'Great Sword' });

  // Rank axis: numbered steps earliest → endgame, each pointing at the next.
  await expect(page.getByText('Step 1', { exact: false }).first()).toBeVisible();
  await expect(page.getByText(/next →/).first()).toBeVisible();
  const rankFirst = await page.locator('.guide-group h3').first().textContent();

  // Story axis presents a different ordered path.
  await page.getByRole('radio', { name: 'Story milestone' }).check();
  const storyFirst = await page.locator('.guide-group h3').first().textContent();
  expect(storyFirst).not.toBe(rankFirst);
  await expect(page.getByText(/next →/).first()).toBeVisible();

  // T033: no WCAG violations on the guides browse flow.
  await expectNoA11yViolations(page);
});
