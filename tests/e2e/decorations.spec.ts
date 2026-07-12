import { test, expect } from '@playwright/test';

/**
 * Decoration slots use the same controls as the gear pickers: a size-4 slot
 * otherwise offers all 404 decorations, 299 of which are size-4 combo jewels.
 */
const SIZE_4_WEAPON = 'mhw-weapon-20001'; // Safi's Hellsplitter — one size-4 slot
const SIZE_1_WEAPON = 'mhw-weapon-10'; // Purgation's Atrocity — one size-1 slot

test.describe('Decoration slots', () => {
  test('a size-4 slot narrows by decoration size', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon', { exact: true }).selectOption(SIZE_4_WEAPON);
    const slot = page.getByLabel('Weapon slot 1', { exact: true });

    // Everything that fits is offered until a size is chosen.
    await expect(slot.locator('option', { hasText: 'size 4' })).not.toHaveCount(0);
    await expect(slot.locator('option', { hasText: 'size 1' })).not.toHaveCount(0);

    await page.getByLabel('Weapon slot 1 size').selectOption('Size 1');
    await expect(slot.locator('option', { hasText: 'size 4' })).toHaveCount(0);
    await expect(slot.locator('option', { hasText: 'size 1' })).not.toHaveCount(0);
  });

  // Only size-1 decorations fit a size-1 slot, so there is nothing to narrow.
  test('a size-1 slot hides the size dropdown', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon', { exact: true }).selectOption(SIZE_1_WEAPON);

    await expect(page.getByLabel('Weapon slot 1', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Weapon slot 1 size')).toHaveCount(0);
  });

  test('sorts decorations by rarity, then by name on request', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon', { exact: true }).selectOption(SIZE_4_WEAPON);
    const slot = page.getByLabel('Weapon slot 1', { exact: true });

    // Index 0 is the "— empty —" placeholder.
    await expect(slot.locator('option').nth(1)).toHaveText('Attack Jewel+ 4 — size 4'); // rarity 12
    await page.getByLabel('Sort Weapon slot 1').selectOption('name');
    await expect(slot.locator('option').nth(1)).toHaveText('Acrobat Jewel 3 — size 3');
  });

  // "Ironwall Jewel 1" grants Guard but says so nowhere in its name.
  test('filters decorations by the skill they grant', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon', { exact: true }).selectOption(SIZE_1_WEAPON);
    const slot = page.getByLabel('Weapon slot 1', { exact: true });

    await page.getByLabel('Filter Weapon slot 1 by name or skill').fill('guard');
    await expect(slot.locator('option', { hasText: 'Ironwall Jewel 1' })).toHaveCount(1);
    await expect(slot.locator('option', { hasText: 'Attack Jewel 1' })).toHaveCount(0);
  });

  // Each equipped piece gets its own slot controls; they must not collide.
  test('slots on different pieces are independently labelled', async ({ page }) => {
    await page.goto('/build');
    await page.getByLabel('Weapon', { exact: true }).selectOption(SIZE_4_WEAPON);
    await page.getByLabel('Head', { exact: true }).selectOption('mhw-armor-522'); // Bazel Helm α

    await expect(page.getByLabel('Weapon slot 1', { exact: true })).toBeVisible();
    await expect(page.getByLabel('Head slot 1', { exact: true })).toBeVisible();
  });
});
