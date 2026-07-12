import { test, expect } from '@playwright/test';
import { expectNoA11yViolations } from './axe';

test.describe('Build & validate a loadout (US1)', () => {
  // Three Bazel Alpha pieces trigger the "Bazelgeuse Protection" set bonus at 3
  // pieces, and stack Earplugs to 3 (head 2 + arms 1).
  test('assembles a set and shows skills, set bonus, and validity', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Head', { exact: true }).selectOption('mhw-armor-522'); // Bazel Helm α
    await page.getByLabel('Chest', { exact: true }).selectOption('mhw-armor-523'); // Bazel Mail α
    await page.getByLabel('Arms', { exact: true }).selectOption('mhw-armor-524'); // Bazel Vambraces Alpha

    const panel = page.locator('.panel');
    await expect(panel.getByText('Earplugs').first()).toBeVisible();
    await expect(panel.locator('.bonuses').getByText('Bazelgeuse Protection')).toBeVisible();
    await expect(panel.getByText('Build is valid')).toBeVisible();
  });

  test('decoration slots only offer decorations that fit the slot size (FR-005)', async ({ page }) => {
    await page.goto('/build');
    // Purgation's Atrocity has exactly one size-1 slot.
    await page.getByLabel('Weapon', { exact: true }).selectOption('mhw-weapon-10');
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
