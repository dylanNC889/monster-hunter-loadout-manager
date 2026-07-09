import { test, expect } from '@playwright/test';
import { expectNoA11yViolations } from './axe';

test.describe('Build & validate a loadout (US1)', () => {
  test('assembles a set and shows skills, set bonus, and validity', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Head', { exact: true }).selectOption('a-head-bazel');
    await page.getByLabel('Chest', { exact: true }).selectOption('a-chest-bazel');
    await page.getByLabel('Arms', { exact: true }).selectOption('a-arms-bazel');

    const panel = page.locator('.panel');
    await expect(panel.getByText('Attack Boost').first()).toBeVisible();
    await expect(panel.locator('.bonuses').getByText('Bazelgeuse Mastery')).toBeVisible();
    await expect(panel.getByText('Build is valid')).toBeVisible();
  });

  test('decoration slots only offer decorations that fit the slot size (FR-005)', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon', { exact: true }).selectOption('w-gs-1'); // Buster Sword, one size-1 slot
    const slot = page.getByLabel(/Slot 1/);
    await expect(slot).toBeVisible();
    await expect(slot.locator('option', { hasText: 'size 2' })).toHaveCount(0);
    await expect(slot.locator('option', { hasText: 'size 1' })).not.toHaveCount(0);
  });

  test('has no WCAG A/AA accessibility violations', async ({ page }) => {
    await page.goto('/build');
    await expectNoA11yViolations(page);
  });
});
