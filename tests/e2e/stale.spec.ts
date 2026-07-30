import { test, expect, type Page } from '@playwright/test';
import { expectGearEmpty, expectGearSelected } from './gear';

/**
 * T056: a loadout saved against older game data must announce itself, not render a
 * blank picker beside a build that merely claims to be invalid.
 *
 * The MHWorldData migration re-derived every entity id, so this is the real case:
 * `mhw-weapon-999999` is the shape of an id that used to resolve and no longer does.
 */
const KEY = 'mhlm.loadouts.v1';
const HEAD = 'mhw-armor-522'; // stored by id (localStorage keeps ids)
const HEAD_NAME = 'Bazel Helm α'; // …the same piece, addressed by name in the UI

const STORED = [
  {
    id: 'stale-missing',
    name: 'Build With Missing Gear',
    titleId: 'mh-world',
    dataVersion: 'mhw-db-2026-07-09', // the superseded mhw-db bundle
    selection: {
      weapon: { id: 'mhw-weapon-999999', decorations: [] },
      armor: { head: { id: HEAD, decorations: [null] } },
      charm: null,
    },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'stale-version-only',
    name: 'Old Version Intact Gear',
    titleId: 'mh-world',
    dataVersion: 'some-older-version',
    selection: { weapon: null, armor: { head: { id: HEAD, decorations: [null] } }, charm: null },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'current',
    name: 'Current Build',
    titleId: 'mh-world',
    dataVersion: 'mhwd-be73622', // the version the app ships
    selection: { weapon: null, armor: { head: { id: HEAD, decorations: [null] } }, charm: null },
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

/** localStorage needs an origin, so land on the app before seeding. */
async function seed(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(
    ([key, value]) => window.localStorage.setItem(key as string, value as string),
    [KEY, JSON.stringify(STORED)],
  );
}

test.describe('Stale game data (T056)', () => {
  test('opening a build with removed gear explains and clears it', async ({ page }) => {
    await seed(page);
    await page.goto('/build?load=stale-missing');

    await expect(page.getByText(/older game data/i)).toBeVisible();
    await expect(page.getByText(/cleared: weapon/i)).toBeVisible();

    // The vanished weapon is cleared; the gear that survives is kept.
    await expectGearEmpty(page, 'Weapon');
    await expectGearSelected(page, 'Head', HEAD_NAME);

    // ...and the pruned build computes rather than reporting UNKNOWN_ENTITY.
    await expect(page.locator('.panel').getByText('Build is valid')).toBeVisible();
  });

  test('an older version whose gear all survives says so without clearing anything', async ({ page }) => {
    await seed(page);
    await page.goto('/build?load=stale-version-only');

    await expect(page.getByText(/all its gear still exists/i)).toBeVisible();
    await expectGearSelected(page, 'Head', HEAD_NAME);
  });

  test('a build saved against the current data shows no warning', async ({ page }) => {
    await seed(page);
    await page.goto('/build?load=current');

    await expectGearSelected(page, 'Head', HEAD_NAME);
    await expect(page.getByText(/older game data/i)).toHaveCount(0);
  });

  test('the loadouts list flags stale saves', async ({ page }) => {
    await seed(page);
    await page.goto('/loadouts');

    const missingRow = page.locator('li', { hasText: 'Build With Missing Gear' });
    await expect(missingRow.getByText(/1 item no longer exists/i)).toBeVisible();

    const versionRow = page.locator('li', { hasText: 'Old Version Intact Gear' });
    await expect(versionRow.getByText('Older game data', { exact: true })).toBeVisible();

    const currentRow = page.locator('li', { hasText: 'Current Build' });
    await expect(currentRow.getByText(/older game data/i)).toHaveCount(0);
  });
});
