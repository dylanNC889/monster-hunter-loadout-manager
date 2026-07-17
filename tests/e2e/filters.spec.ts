import { test, expect } from '@playwright/test';
import { expectNoA11yViolations } from './axe';
import { gearNames, gearOption, setRange } from './gear';

/** The advanced "More filters" panel and the extra sort options. */
test.describe('Advanced filters and sorts', () => {
  test('the More filters panel is hidden until toggled', async ({ page }) => {
    await page.goto('/build');
    await expect(page.getByLabel('Weapon element')).toHaveCount(0);
    await page.getByRole('button', { name: /More filters/ }).first().click();
    await expect(page.getByLabel('Weapon element')).toBeVisible();
    await expect(page.getByLabel('Weapon minimum rarity')).toBeVisible();
    await expect(page.getByLabel('Weapon skill filter')).toBeVisible();

    // Sweep the open panel (slider handles included) for WCAG violations.
    await expectNoA11yViolations(page);
  });

  test('armor has a skill filter but no element filter', async ({ page }) => {
    await page.goto('/build');
    await page.getByRole('button', { name: /More filters/ }).nth(1).click(); // Head slot
    await expect(page.getByLabel('Head skill filter')).toBeVisible();
    await expect(page.getByLabel('Head element')).toHaveCount(0);
  });

  // Weapons grant only a handful of skills (Kjárr etc.), so the dropdown must not
  // list all 178.
  test('the weapon skill filter lists only skills weapons actually grant', async ({ page }) => {
    await page.goto('/build');
    await page.getByRole('button', { name: /More filters/ }).first().click();
    await expect(page.getByLabel('Weapon skill filter').locator('option')).toHaveText([
      'Any skill',
      'Critical Element',
      'Critical Status',
      'Guts',
      'Hasten Recovery',
      'Protective Polish',
      'Razor Sharp/Spare Shot',
    ]);
  });

  test('the weapon skill filter narrows to weapons granting that skill', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon type').selectOption('Great Sword');
    await page.getByRole('button', { name: /More filters/ }).first().click();
    await page.getByLabel('Weapon skill filter').selectOption({ label: 'Critical Element' });
    await expect(gearOption(page, 'Weapon', 'Kjárr Fellsword')).not.toHaveCount(0);
    await expect(gearOption(page, 'Weapon', "Purgation's Atrocity")).toHaveCount(0);
  });

  test('element options are ordered elements-then-status, raw at the top', async ({ page }) => {
    await page.goto('/build');
    await page.getByRole('button', { name: /More filters/ }).first().click();
    await expect(page.getByLabel('Weapon element').locator('option')).toHaveText([
      'Any element',
      'None (raw)',
      'Fire',
      'Water',
      'Thunder',
      'Ice',
      'Dragon',
      'Poison',
      'Paralysis',
      'Sleep',
      'Blast',
    ]);
  });

  test('rarity is a min/max slider spanning every tier', async ({ page }) => {
    await page.goto('/build');
    await page.getByRole('button', { name: /More filters/ }).first().click();
    const min = page.getByLabel('Weapon minimum rarity');
    await expect(min).toHaveAttribute('min', '1');
    await expect(min).toHaveAttribute('max', '12');
    await expect(page.getByLabel('Weapon maximum rarity')).toHaveAttribute('max', '12');
  });

  test('the last-touched rarity handle is raised above the other', async ({ page }) => {
    await page.goto('/build');
    await page.getByRole('button', { name: /More filters/ }).first().click();
    const min = page.getByLabel('Weapon minimum rarity');
    const max = page.getByLabel('Weapon maximum rarity');
    const z = (l: typeof min) => l.evaluate((el) => Number(getComputedStyle(el).zIndex));

    await min.focus();
    expect(await z(min)).toBeGreaterThan(await z(max));
    await max.focus();
    expect(await z(max)).toBeGreaterThan(await z(min));
  });

  test('rarity slider handles at the same value pick a single rarity', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon type').selectOption('Bow');
    await page.getByRole('button', { name: /More filters/ }).first().click();
    await setRange(page.getByLabel('Weapon minimum rarity'), 12);
    await setRange(page.getByLabel('Weapon maximum rarity'), 12);
    // Only R12 bows: the R12 Alatreon bow stays, the R11 Accursed Arc drops.
    await expect(gearOption(page, 'Weapon', 'Alatreon Commandment')).not.toHaveCount(0);
    await expect(gearOption(page, 'Weapon', 'Accursed Arc')).toHaveCount(0);
  });

  test('rarity slider handles apart pick a range', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon type').selectOption('Bow');
    await page.getByRole('button', { name: /More filters/ }).first().click();
    await setRange(page.getByLabel('Weapon minimum rarity'), 10);
    await setRange(page.getByLabel('Weapon maximum rarity'), 11);
    // R10–11 only: the R12 Alatreon bow is excluded, but the range is non-empty.
    await expect(gearOption(page, 'Weapon', 'Alatreon Commandment')).toHaveCount(0);
    await expect(gearNames(page, 'Weapon')).not.toHaveCount(0);
  });

  test('element filter narrows weapons to one element', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon type').selectOption('Bow');
    await page.getByRole('button', { name: /More filters/ }).first().click();
    await page.getByLabel('Weapon element').selectOption('Ice');
    await setRange(page.getByLabel('Weapon minimum rarity'), 12);

    // Only R12 ice bows remain; sorted by rarity then name, Alluring Evelia leads.
    await expect(gearNames(page, 'Weapon').first()).toHaveText('Alluring Evelia');
    // Alatreon Commandment is a Dragon bow, so the ice filter drops it.
    await expect(gearOption(page, 'Weapon', 'Alatreon Commandment')).toHaveCount(0);
  });

  test('element filter can isolate raw (elementless) weapons', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon type').selectOption('Great Sword');
    await page.getByRole('button', { name: /More filters/ }).first().click();
    await page.getByLabel('Weapon element').selectOption({ label: 'None (raw)' });

    // Raw great swords remain; elemental ones (Alatreon Revolution is Dragon) drop.
    await expect(gearNames(page, 'Weapon')).not.toHaveCount(0);
    await expect(gearOption(page, 'Weapon', 'Alatreon Revolution')).toHaveCount(0);
  });

  test('the filter button shows how many filters are active, and clears them', async ({ page }) => {
    await page.goto('/build');
    const toggle = page.getByRole('button', { name: /More filters/ }).first();
    await toggle.click();
    await setRange(page.getByLabel('Weapon minimum rarity'), 12);
    await expect(page.getByRole('button', { name: 'More filters (1)' }).first()).toBeVisible();

    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page.getByRole('button', { name: 'More filters (1)' })).toHaveCount(0);
  });

  test('slot filter keeps only gear with a big enough slot', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon type').selectOption('Bow');
    await page.getByLabel('Sort Weapon').selectOption('slots');
    await page.getByRole('button', { name: /More filters/ }).first().click();
    await page.getByLabel('Weapon minimum slot').selectOption('4');

    // Top of a slots-desc list, restricted to size-4-slot bows: still non-empty.
    await expect(gearNames(page, 'Weapon')).not.toHaveCount(0);
  });

  test('sorting weapons by attack puts the strongest first', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Sort Weapon').selectOption('attack');
    // Fatalis Demolisher (great sword) has the highest raw attack in the game.
    await expect(gearNames(page, 'Weapon').first()).toHaveText('Fatalis Demolisher');
  });

  test('armor offers a defense sort; weapon sorts do not leak in', async ({ page }) => {
    await page.goto('/build');
    await expect(page.getByLabel('Sort Head').locator('option')).toContainText(['Defense (high → low)']);
    await expect(page.getByLabel('Sort Head').locator('option')).not.toContainText(['Attack (high → low)']);
  });
});
