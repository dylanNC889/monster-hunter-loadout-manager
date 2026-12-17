import { test, expect, type Page } from '@playwright/test';
import { pickGear } from '../e2e/gear';

/** Feature 005 (SC-001): the static GitHub Pages build (out/), served under the base path the
 *  way Pages serves it. Relative paths here resolve against the base URL in
 *  playwright.pages.config.ts, so 'guess/' means /Monster-Hunter-Loadout-Manager/guess/. */

const BASE = '/Monster-Hunter-Loadout-Manager';

/** Fail on any request that 404s or errors, and on console errors. */
function watch(page: Page) {
  const problems: string[] = [];
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`);
  });
  page.on('requestfailed', (r) => problems.push(`failed ${r.url()}`));
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console: ${m.text()}`);
  });
  return problems;
}

test('every header page loads under the base path with no failed requests', async ({ page }) => {
  const problems = watch(page);
  await page.goto('./');
  await expect(
    page.getByRole('heading', { name: 'Monster Hunter Loadout Manager', level: 1 }),
  ).toBeVisible();
  const pages: [string, string][] = [
    ['Builder', 'Loadout Builder'],
    ['My Loadouts', 'My Loadouts'],
    ['Planner', 'Build Planner'],
    ['Guides', 'Build Progression Guides'],
    ['Guess', 'Guess the Monster'],
  ];
  for (const [link, heading] of pages) {
    await page.getByRole('banner').getByRole('link', { name: link, exact: true }).click();
    await expect(page.getByRole('heading', { name: heading, level: 1 })).toBeVisible();
    expect(new URL(page.url()).pathname.startsWith(`${BASE}/`)).toBe(true);
  }
  expect(problems).toEqual([]);
});

test('guide build and counter pages open directly (pre-built)', async ({ page }) => {
  const problems = watch(page);
  await page.goto('guides/counter/alatreon/');
  await expect(page.getByRole('heading', { name: /Countering Alatreon/i })).toBeVisible();
  const build = page.locator('.build-cards a').first();
  const href = await build.getAttribute('href');
  expect(href).toMatch(new RegExp(`^${BASE}/guides/build/[^./]+/$`));
  await page.goto(href!);
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/not found/i);
  await expect(page.getByText('Build not found')).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('a planner goal opens from its link and survives a reload', async ({ page }) => {
  const problems = watch(page);
  await page.goto('build/');
  await pickGear(page, 'Head', 'Bazel Helm α');
  await page.getByLabel('Loadout name').fill('Pages Goal');
  await page.getByRole('button', { name: 'Set as goal' }).click();
  await expect(page.getByText(/set as a goal/i)).toBeVisible();

  await page.goto('plan/');
  await page.getByRole('link', { name: 'Pages Goal (goal)' }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/plan/goal/\\?id=`));
  await expect(page.getByRole('heading', { name: 'Pages Goal', level: 1 })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pages Goal', level: 1 })).toBeVisible();
  expect(problems).toEqual([]);
});

test('a copied build link keeps the base path and reopens the build', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('build/');
  await pickGear(page, 'Head', 'Bazel Helm α');
  await page.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByText('Build link copied to clipboard.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(new URL(link).pathname).toBe(`${BASE}/build/`);
  expect(new URL(link).searchParams.get('b')).toBeTruthy();

  const fresh = await context.newPage();
  await fresh.goto(link);
  await expect(fresh.getByText('Loaded a shared build.', { exact: false })).toBeVisible();
});

test('Guess the Monster works on the static site', async ({ page }) => {
  const problems = watch(page);
  await page.goto('guess/');
  const ask = page.getByRole('combobox', { name: 'Ask a yes/no question' });
  await ask.fill('car');
  await ask.press('Enter');
  await expect(page.locator('.guess-asked li')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('.guess-asked li')).toHaveCount(1);
  expect(problems).toEqual([]);
});

test('the server-only pages are not part of the Pages build', async ({ page }) => {
  for (const path of ['api/v1/health/', 'share/abc/', 'auth/callback/']) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(404);
  }
});
