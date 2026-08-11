import { test, expect } from '@playwright/test';
import { pickGear } from './gear';
import { expectNoA11yViolations } from './axe';

async function makeGoal(page: import('@playwright/test').Page, name: string) {
  await page.goto('/build');
  await pickGear(page, 'Head', 'Bazel Helm α');
  await page.getByLabel('Loadout name').fill(name);
  await page.getByRole('button', { name: 'Set as goal' }).click();
  await page.goto('/plan');
  await page.getByRole('link', { name: `${name} (goal)` }).click();
}

/** US5: mark materials collected via the quantity slider, watch completion update,
 *  and confirm it persists. */
test('mark materials collected and track completion', async ({ page }) => {
  await makeGoal(page, 'Progress Goal');

  const meter = page.getByRole('progressbar', { name: 'Materials collected' });
  await expect(meter).toHaveAttribute('aria-valuenow', '0');

  // Drag the first material's slider to full.
  const firstMat = page.locator('.checklist-mats li').first();
  const slider = firstMat.getByRole('slider');
  const max = (await slider.getAttribute('max')) ?? '1';
  await slider.fill(max);
  await expect(firstMat).toHaveClass(/done/);
  // Completion moves off zero.
  await expect(meter).not.toHaveAttribute('aria-valuenow', '0');

  // Persists on reload (browser-local).
  await page.reload();
  await expect(page.locator('.checklist-mats li').first().getByRole('slider')).toHaveValue(max);
});

/** Backlog enhancement: record PARTIAL quantities ("3 of 5"), not just all-or-nothing. */
test('records a partial material quantity and persists it', async ({ page }) => {
  await makeGoal(page, 'Partial Goal');

  // Find a material that needs more than one, so a partial count is meaningful.
  const rows = page.locator('.checklist-mats li');
  const n = await rows.count();
  let target = rows.first();
  let max = '2';
  for (let i = 0; i < n; i++) {
    const m = (await rows.nth(i).getByRole('slider').getAttribute('max')) ?? '1';
    if (Number(m) > 1) {
      target = rows.nth(i);
      max = m;
      break;
    }
  }

  await target.getByRole('slider').fill('1');
  await expect(target.getByRole('slider')).toHaveValue('1');
  await expect(target.locator('.mat-count')).toHaveText(/^1\//);
  expect(Number(max)).toBeGreaterThan(1); // the count reads "1/<max>", max > 1
  // Partial => not done, but the meter has moved off zero.
  await expect(target).not.toHaveClass(/done/);
  const meter = page.getByRole('progressbar', { name: 'Materials collected' });
  await expect(meter).not.toHaveAttribute('aria-valuenow', '0');
  await expect(meter).not.toHaveAttribute('aria-valuenow', '100');

  await page.reload();
  await expect(target.getByRole('slider')).toHaveValue('1');
});

/** Checking a PIECE as crafted must stick, persist, and credit that piece's materials toward
 *  completion — WITHOUT moving the material sliders (the reported bug). */
test('checking a piece credits its materials without moving the sliders, and persists', async ({ page }) => {
  await makeGoal(page, 'Craft Goal');
  const meter = page.getByRole('progressbar', { name: 'Materials collected' });
  await expect(meter).toHaveAttribute('aria-valuenow', '0');

  // Baseline: the "materials still needed" list is present and the first slider sits at 0.
  await expect(page.locator('table.mats')).toBeVisible();
  const firstSlider = page.locator('.checklist-mats li').first().getByRole('slider');
  await expect(firstSlider).toHaveValue('0');

  const firstPiece = page.locator('.checklist-pieces li').first().getByRole('checkbox');
  await firstPiece.check();
  await expect(firstPiece).toBeChecked();
  // Crafting credits the piece's materials → the meter moves off zero AND the
  // materials-still-needed list shrinks (here the sole piece empties it entirely)…
  await expect(meter).not.toHaveAttribute('aria-valuenow', '0');
  await expect(page.getByText(/Everything is gathered/)).toBeVisible();
  // …but the slider must NOT move — crafting never touches hand-gathered counts.
  await expect(firstSlider).toHaveValue('0');

  // Un-crafting takes the credit back → the list and the zeroed meter return.
  await firstPiece.uncheck();
  await expect(meter).toHaveAttribute('aria-valuenow', '0');
  await expect(page.locator('table.mats')).toBeVisible();

  // Re-craft, and confirm the tick persists across reload.
  await firstPiece.check();
  await page.reload();
  await expect(page.locator('.checklist-pieces li').first().getByRole('checkbox')).toBeChecked();
  await expect(meter).not.toHaveAttribute('aria-valuenow', '0');
});

test('the goal detail (materials, sources, gating, checklist) has no a11y violations', async ({ page }) => {
  await makeGoal(page, 'A11y Goal');
  await expect(page.getByRole('heading', { name: 'Materials still needed' })).toBeVisible();
  await expectNoA11yViolations(page);
});
