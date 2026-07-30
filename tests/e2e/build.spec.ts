import { test, expect } from '@playwright/test';
import { expectNoA11yViolations } from './axe';
import { pickGear } from './gear';

test.describe('Build & validate a loadout (US1)', () => {
  // Three Bazel Alpha pieces trigger the "Bazelgeuse Protection" set bonus at 3
  // pieces, and stack Earplugs to 3 (head 2 + arms 1).
  test('assembles a set and shows skills, set bonus, and validity', async ({ page }) => {
    await page.goto('/build');
    await pickGear(page, 'Head', 'Bazel Helm α'); // Bazel Helm α
    await pickGear(page, 'Chest', 'Bazel Mail α'); // Bazel Mail α
    await pickGear(page, 'Arms', 'Bazel Vambraces α'); // Bazel Vambraces α

    const panel = page.locator('.panel');
    await expect(panel.getByText('Earplugs').first()).toBeVisible();
    await expect(panel.locator('.bonuses').getByText('Bazelgeuse Protection')).toBeVisible();
    await expect(panel.getByText('Build is valid')).toBeVisible();

    // Sweep with gear selected, so the highlighted rows' contrast is covered too.
    await expectNoA11yViolations(page);
  });

  test('decoration slots only offer decorations that fit the slot size (FR-005)', async ({ page }) => {
    await page.goto('/build');
    // Purgation's Atrocity has exactly one size-1 slot.
    await pickGear(page, 'Weapon', "Purgation's Atrocity");
    // Decoration slots are still native dropdowns.
    const slot = page.getByLabel('Weapon slot 1', { exact: true });
    await expect(slot).toBeVisible();
    await expect(slot.locator('option', { hasText: 'size 2' })).toHaveCount(0);
    await expect(slot.locator('option', { hasText: 'size 1' })).not.toHaveCount(0);
  });

  test('has no WCAG A/AA accessibility violations', async ({ page }) => {
    await page.goto('/build');
    await expectNoA11yViolations(page);
  });
});
