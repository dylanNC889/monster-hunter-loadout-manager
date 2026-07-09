import { test, expect } from '@playwright/test';

/** Two-step gear picking: a category dropdown narrows the item dropdown (FR-010). */
test.describe('Gear picker categories', () => {
  test('weapon type narrows the weapon list', async ({ page }) => {
    await page.goto('/build');
    const weapon = page.getByLabel('Weapon', { exact: true });

    // Everything is offered until a type is chosen.
    await expect(weapon.locator('option', { hasText: 'Flying Kadachi Strikebow' })).toHaveCount(1);
    await expect(weapon.locator('option', { hasText: "Purgation's Atrocity" })).toHaveCount(1);

    await page.getByLabel('Weapon type').selectOption('Bow');
    await expect(weapon.locator('option', { hasText: 'Flying Kadachi Strikebow' })).toHaveCount(1);
    // ...and the great sword is gone.
    await expect(weapon.locator('option', { hasText: "Purgation's Atrocity" })).toHaveCount(0);
  });

  test('armor rank narrows the slot list, ordered by progression', async ({ page }) => {
    await page.goto('/build');
    const rank = page.getByLabel('Head rank');

    await expect(rank.locator('option')).toHaveText([
      'All ranks',
      'Low Rank',
      'High Rank',
      'Master Rank',
    ]);

    await rank.selectOption('Low Rank');
    const head = page.getByLabel('Head', { exact: true });
    await expect(head.locator('option', { hasText: 'Leather Headgear' })).not.toHaveCount(0);
    // Bazel Helm Alpha is high rank.
    await expect(head.locator('option', { hasText: 'Bazel Helm Alpha' })).toHaveCount(0);
  });

  test('a chosen piece stays selectable after narrowing past it', async ({ page }) => {
    await page.goto('/build');
    const head = page.getByLabel('Head', { exact: true });

    await head.selectOption('mhw-armor-517'); // Bazel Helm Alpha, high rank
    await page.getByLabel('Head rank').selectOption('Low Rank');

    // The selection is preserved rather than silently dropped.
    await expect(head).toHaveValue('mhw-armor-517');
    await expect(head.locator('option', { hasText: 'Bazel Helm Alpha' })).toHaveCount(1);
  });

  test('charms have no category dropdown', async ({ page }) => {
    await page.goto('/build');
    await expect(page.getByLabel('Charm', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Charm type')).toHaveCount(0);
    await expect(page.getByLabel('Charm rank')).toHaveCount(0);
  });

  // MH Rise's sample data carries weapon types but no armor rank, so the armor
  // category must disappear rather than empty the list.
  test('a title whose data lacks the group field degrades to one dropdown', async ({ page }) => {
    await page.goto('/build');
    await expect(page.getByLabel('Head rank')).toHaveCount(1);

    await page.getByLabel('Active game title').selectOption('mh-rise');
    await expect(page.getByLabel('Head rank')).toHaveCount(0);
    await expect(page.getByLabel('Weapon type')).toHaveCount(1);
    await expect(page.getByLabel('Head', { exact: true }).locator('option')).not.toHaveCount(0);
  });

  // Narrowing to a type, then switching title, must not leave the list empty.
  test('a category from the previous title does not empty the list', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon type').selectOption('Heavy Bowgun'); // no such type in MH Rise

    await page.getByLabel('Active game title').selectOption('mh-rise');
    const weapon = page.getByLabel('Weapon', { exact: true });
    await expect(weapon.locator('option', { hasText: 'Kamura Cleaver' })).toHaveCount(1);
  });
});
