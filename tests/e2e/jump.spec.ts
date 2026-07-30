import { test, expect } from '@playwright/test';

/** The sticky jump bar links to each gear piece on the (tall) build page. */
test.describe('Gear jump bar', () => {
  test('lists every gear piece and scrolls to it', async ({ page }) => {
    await page.goto('/build');
    const jump = page.getByRole('navigation', { name: 'Jump to gear piece' });

    await expect(jump.getByRole('link')).toHaveText([
      'Weapon',
      'Head',
      'Chest',
      'Arms',
      'Waist',
      'Legs',
      'Charm',
    ]);

    await jump.getByRole('link', { name: 'Charm' }).click();
    await expect(page).toHaveURL(/#slot-charm$/);
    await expect(page.locator('#slot-charm')).toBeInViewport();
  });

  test('stays pinned to the top while scrolling', async ({ page }) => {
    await page.goto('/build');
    // Jump to the last piece, then confirm the bar is still on screen.
    await page.getByRole('navigation', { name: 'Jump to gear piece' })
      .getByRole('link', { name: 'Legs' })
      .click();
    await expect(page.locator('#slot-legs')).toBeInViewport();
    await expect(page.getByRole('navigation', { name: 'Jump to gear piece' })).toBeInViewport();
  });
});
