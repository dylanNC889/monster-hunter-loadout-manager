import { test, expect } from '@playwright/test';
import { expectGearSelected, gearList, gearNames, gearOption, pickGear } from './gear';

/** Two-step gear picking: a category dropdown narrows the rich item list (FR-010). */
test.describe('Gear picker categories', () => {
  test('weapon type narrows the weapon list', async ({ page }) => {
    await page.goto('/build');
    // Filter to a single great sword; the type narrower then includes or excludes it.
    await page.getByLabel('Filter Weapon by name or skill').fill("Purgation's Atrocity");
    await expect(gearOption(page, 'Weapon', "Purgation's Atrocity")).toHaveCount(1);

    await page.getByLabel('Weapon type').selectOption('Bow');
    await expect(gearOption(page, 'Weapon', "Purgation's Atrocity")).toHaveCount(0);

    await page.getByLabel('Weapon type').selectOption('Great Sword');
    await expect(gearOption(page, 'Weapon', "Purgation's Atrocity")).toHaveCount(1);
  });

  test('armor rank narrows the slot list, ordered by progression', async ({ page }) => {
    await page.goto('/build');
    const rank = page.getByLabel('Head rank'); // the category narrower is still a <select>

    await expect(rank.locator('option')).toHaveText([
      'All ranks',
      'Low Rank',
      'High Rank',
      'Master Rank',
    ]);

    await rank.selectOption('Low Rank');
    // Bazel Helm α is high rank, so it's excluded entirely (virtualization-proof).
    await expect(gearOption(page, 'Head', 'Bazel Helm α')).toHaveCount(0);
    // A low-rank piece is still reachable — narrow to it so it renders.
    await page.getByLabel('Filter Head by name or skill').fill('Leather Headgear');
    await expect(gearOption(page, 'Head', 'Leather Headgear')).not.toHaveCount(0);
  });

  test('a chosen piece stays selectable after narrowing past it', async ({ page }) => {
    await page.goto('/build');
    await pickGear(page, 'Head', 'Bazel Helm α'); // Bazel Helm α, high rank
    await page.getByLabel('Head rank').selectOption('Low Rank');

    // The selection is preserved rather than silently dropped.
    await expectGearSelected(page, 'Head', 'Bazel Helm α');
    await expect(gearList(page, 'Head').locator('[data-id="mhw-armor-522"]')).toHaveCount(1);
  });

  test('keyboard: arrow keys move the highlight and Enter selects', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Filter Weapon by name or skill').fill("Purgation's Atrocity");

    await gearList(page, 'Weapon').focus();
    await page.keyboard.press('ArrowDown'); // None row → first option
    await page.keyboard.press('Enter');

    await expectGearSelected(page, 'Weapon', "Purgation's Atrocity");
  });

  test('charms have no category dropdown', async ({ page }) => {
    await page.goto('/build');
    await expect(gearList(page, 'Charm')).toBeVisible();
    await expect(page.getByLabel('Charm type')).toHaveCount(0);
    await expect(page.getByLabel('Charm rank')).toHaveCount(0);
  });

  // Lists were previously ordered by id-as-string ("mhw-weapon-1", "-10", "-100"),
  // which is effectively random. Endgame gear now leads.
  test('sorts by rarity descending by default, and by name on request', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon type').selectOption('Bow');

    await expect(gearNames(page, 'Weapon').first()).toHaveText('Alatreon Commandment'); // rarity 12
    await page.getByLabel('Sort Weapon').selectOption('name');
    await expect(gearNames(page, 'Weapon').first()).toHaveText('Accursed Arc');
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
    await expect(gearNames(page, 'Head')).not.toHaveCount(0);
  });

  // Narrowing to a type, then switching title, must not leave the list empty.
  test('a category from the previous title does not empty the list', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon type').selectOption('Heavy Bowgun'); // no such type in MH Rise

    await page.getByLabel('Active game title').selectOption('mh-rise');
    await expect(gearOption(page, 'Weapon', 'Kamura Cleaver')).toHaveCount(1);
  });
});
