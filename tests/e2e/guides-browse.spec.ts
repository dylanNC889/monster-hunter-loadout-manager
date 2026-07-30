import { test, expect } from '@playwright/test';

/** US1: browse a weapon's curated builds grouped/ordered by checkpoint, gaps shown. */
test('browse builds by weapon and checkpoint on the rank axis, with gaps shown', async ({ page }) => {
  await page.goto('/guides');
  await expect(page.getByRole('heading', { name: 'Build Progression Guides' })).toBeVisible();

  // Great Sword spans several rank checkpoints (HR endgame → MR★ → Safi → Fatalis).
  await page.getByLabel('Weapon').selectOption({ label: 'Great Sword' });

  // Checkpoint groups render, each with a heading, and builds link out.
  await expect(page.locator('.guide-group h3').first()).toBeVisible();
  await expect(page.locator('.build-card a').first()).toBeVisible();

  // An interior checkpoint with no build for this weapon is shown as a gap (FR-004),
  // never fabricated.
  await expect(page.locator('.guide-group .gap').first()).toBeVisible();
});

test('story and target-monster axes are populated', async ({ page }) => {
  await page.goto('/guides');
  await page.getByLabel('Weapon').selectOption({ label: 'Great Sword' });

  // Story milestone axis: builds grouped by story beat.
  await page.getByRole('radio', { name: 'Story milestone' }).check();
  await expect(page.locator('.guide-group h3').first()).toBeVisible();
  await expect(page.locator('.build-card a').first()).toBeVisible();

  // Target monster axis: each hard hunt shows its counter guidance (how to fight it).
  await page.getByRole('radio', { name: 'Target monster' }).check();
  await expect(page.getByText('counter guidance').first()).toBeVisible();
});
