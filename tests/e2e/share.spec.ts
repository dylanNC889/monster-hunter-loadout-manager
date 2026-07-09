import { test, expect } from '@playwright/test';

test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

test('copy a build link and reopen the exact build (US3 local)', async ({ page }) => {
  await page.goto('/build');
  await page.getByLabel('Head', { exact: true }).selectOption('mhw-armor-517');

  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText(/copied to clipboard/i)).toBeVisible();

  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toContain('/build?b=');

  await page.goto(url);
  await expect(page.getByText(/Loaded a shared build/i)).toBeVisible();
  await expect(page.getByLabel('Head', { exact: true })).toHaveValue('mhw-armor-517');
});
