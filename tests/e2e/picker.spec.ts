import { test, expect } from '@playwright/test';

/** Two-step gear picking: a category dropdown narrows the item dropdown (FR-010). */
test.describe('Gear picker categories', () => {
  test('weapon type narrows the weapon list', async ({ page }) => {
    await page.goto('/build');
    const weapon = page.getByLabel('Weapon', { exact: true });

    // Everything is offered until a type is chosen. ("Flying Kadachi Strikebow"
    // is a substring of "Flying Kadachi Strikebow+", so both match.)
    await expect(weapon.locator('option', { hasText: 'Flying Kadachi Strikebow' })).toHaveCount(2);
    await expect(weapon.locator('option', { hasText: "Purgation's Atrocity" })).toHaveCount(1);

    await page.getByLabel('Weapon type').selectOption('Bow');
    await expect(weapon.locator('option', { hasText: 'Flying Kadachi Strikebow' })).toHaveCount(2);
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
    // Bazel Helm α is high rank.
    await expect(head.locator('option', { hasText: 'Bazel Helm α' })).toHaveCount(0);
  });

  test('a chosen piece stays selectable after narrowing past it', async ({ page }) => {
    await page.goto('/build');
    const head = page.getByLabel('Head', { exact: true });

    await head.selectOption('mhw-armor-522'); // Bazel Helm α, high rank
    await page.getByLabel('Head rank').selectOption('Low Rank');

    // The selection is preserved rather than silently dropped.
    await expect(head).toHaveValue('mhw-armor-522');
    await expect(head.locator('option', { hasText: 'Bazel Helm α' })).toHaveCount(1);
  });

  test('charms have no category dropdown', async ({ page }) => {
    await page.goto('/build');
    await expect(page.getByLabel('Charm', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Charm type')).toHaveCount(0);
    await expect(page.getByLabel('Charm rank')).toHaveCount(0);
  });

  // Lists were previously ordered by id-as-string ("mhw-weapon-1", "-10", "-100"),
  // which is effectively random. Endgame gear now leads.
  test('sorts by rarity descending by default, and by name on request', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon type').selectOption('Bow');
    const weapon = page.getByLabel('Weapon', { exact: true });

    // Index 0 is the "— none —" placeholder.
    await expect(weapon.locator('option').nth(1)).toHaveText('Alatreon Commandment'); // rarity 12
    await page.getByLabel('Sort Weapon').selectOption('name');
    await expect(weapon.locator('option').nth(1)).toHaveText('Accursed Arc');
  });

  // MH Rise's sample data carries weapon types but no armor rank and no rarity, so
  // those controls must disappear rather than empty the list or sort by nothing.
  test('a title whose data lacks the group field degrades to one dropdown', async ({ page }) => {
    await page.goto('/build');
    await expect(page.getByLabel('Head rank')).toHaveCount(1);
    await expect(page.getByLabel('Sort Weapon')).toHaveCount(1);

    await page.getByLabel('Active game title').selectOption('mh-rise');
    await expect(page.getByLabel('Head rank')).toHaveCount(0);
    await expect(page.getByLabel('Sort Weapon')).toHaveCount(0);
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
