import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './axe';

/** Feature 004 — Guess the Monster. Each test seeds a saved game with a known secret, so the
 *  answers are predictable; expected counts come from the generated bundle itself. */

interface Facts {
  id: string;
  name: string;
  type: string;
}
const bundle = JSON.parse(
  // Playwright runs from the repo root and loads specs as CommonJS (no import.meta).
  readFileSync(join(process.cwd(), 'data/mh-world/mhwd-be73622/monsters.json'), 'utf8'),
) as { monsters: Facts[] };
const roster = bundle.monsters;
const byName = (name: string) => {
  const m = roster.find((x) => x.name === name);
  if (!m) throw new Error(`${name} missing from monsters.json`);
  return m;
};
const RATHALOS = byName('Rathalos');
const NERGIGANTE = byName('Nergigante');
const count = (type: string) => roster.filter((m) => m.type === type).length;

/** Seed the browser save once per test (not again on reload, so reload tests see their own state). */
async function seed(page: Page, secretId: string) {
  const save = JSON.stringify({
    version: 1,
    titleId: 'mh-world',
    secretId,
    asked: [],
    guesses: [],
    status: 'playing',
  });
  await page.addInitScript((value) => {
    if (!window.sessionStorage.getItem('guess-seeded')) {
      window.localStorage.setItem('mhlm.guess.v1', value);
      window.sessionStorage.setItem('guess-seeded', '1');
    }
  }, save);
}

const askBox = (page: Page) => page.getByRole('combobox', { name: 'Ask a yes/no question' });
const guessBox = (page: Page) => page.getByRole('combobox', { name: 'Guess the monster' });
const asked = (page: Page) => page.locator('.guess-asked li');
const fitCount = (page: Page) => page.locator('.guess-fit-count');

test('ask questions found by typing; answers, the asked list and the fit count update (US1, US3)', async ({
  page,
}) => {
  await seed(page, RATHALOS.id);
  await page.goto('/guess');
  await expect(page.getByRole('heading', { name: 'Guess the Monster', level: 1 })).toBeVisible();
  await expect(fitCount(page)).toHaveText(String(roster.length));
  // Starter questions show before typing anything.
  await expect(page.getByRole('option', { name: 'Is it an Elder Dragon?' })).toBeVisible();
  await expectNoA11yViolations(page);

  await askBox(page).fill('elder');
  await expect(page.getByRole('option', { name: 'Is it an Elder Dragon?' })).toBeVisible();
  await askBox(page).press('Enter');
  await expect(asked(page).first()).toContainText('Is it an Elder Dragon?');
  await expect(asked(page).first().locator('.badge')).toHaveText('No');
  await expect(
    page.getByRole('status').filter({ hasText: 'Is it an Elder Dragon? No.' }),
  ).toBeAttached();
  await expect(fitCount(page)).toHaveText(String(roster.length - count('elder-dragon')));

  await askBox(page).fill('flying');
  await page.getByRole('option', { name: 'Is it a Flying Wyvern?' }).click();
  await expect(asked(page).first()).toContainText('Is it a Flying Wyvern?');
  await expect(asked(page).first().locator('.badge')).toHaveText('Yes');
  await expect(fitCount(page)).toHaveText(String(count('flying-wyvern')));

  // An asked question is listed as asked, not asked again (FR-006).
  await askBox(page).fill('flying');
  const again = page.getByRole('option', { name: /Is it a Flying Wyvern\?/ });
  await expect(again).toHaveAttribute('aria-disabled', 'true');
  await expect(again).toContainText('asked: Yes');
  await askBox(page).press('Enter');
  await expect(asked(page)).toHaveCount(2);

  // The list of monsters that still fit only holds Flying Wyverns.
  await page.getByRole('button', { name: 'Show them' }).click();
  await expect(page.locator('#fit-list li')).toHaveCount(count('flying-wyvern'));
  await expect(page.locator('#fit-list')).toContainText('Rathalos');
});

test('three letters and Enter ask the top suggestion (SC-003)', async ({ page }) => {
  await seed(page, RATHALOS.id);
  await page.goto('/guess');
  await askBox(page).fill('fir');
  await askBox(page).press('Enter');
  await expect(asked(page)).toHaveCount(1);
  await expect(asked(page).first()).toContainText(/fire/i);
});

test('wacky size questions: "car" finds car comparisons; answers use the real size', async ({
  page,
}) => {
  await seed(page, RATHALOS.id); // Rathalos: 1704.22 cm, so 17.0 m
  await page.goto('/guess');
  await askBox(page).fill('car');
  const options = page.getByRole('listbox', { name: 'Ask a yes/no question' }).getByRole('option');
  await expect(options).toHaveCount(4);
  await expect(options.first()).toHaveText('Is it longer than 3 smart cars end to end? (8.1 m)');
  await askBox(page).press('Enter');
  await expect(asked(page).first().locator('.badge')).toHaveText('Yes');

  await askBox(page).fill('tesla');
  await askBox(page).press('Enter');
  await expect(asked(page).first()).toContainText('4 Tesla Model 3s');
  await expect(asked(page).first().locator('.badge')).toHaveText('No'); // 17.0 m < 18.9 m

  await page.getByRole('button', { name: 'Give up' }).click();
  await expect(page.locator('.guess-facts')).toContainText('17.0 m (average)');
});

test('a wrong guess is a no; the right guess wins; new game resets (US2)', async ({ page }) => {
  await seed(page, RATHALOS.id);
  await page.goto('/guess');

  await guessBox(page).fill('rathian');
  await expect(
    page.getByRole('listbox', { name: 'Guess the monster' }).getByRole('option').first(),
  ).toHaveText('Rathian');
  await guessBox(page).press('Enter');
  await expect(page.locator('.guess-wrong')).toContainText('Rathian');
  await expect(
    page.getByRole('status').filter({ hasText: "No, it isn't Rathian." }),
  ).toBeAttached();

  await guessBox(page).fill('Rathalos');
  await page.getByRole('button', { name: 'Guess' }).click();
  await expect(page.getByRole('heading', { name: 'You got it: Rathalos!' })).toBeVisible();
  await expect(page.locator('.guess-result')).toContainText('Found in 0 questions and 2 guesses.');
  await expect(askBox(page)).toHaveCount(0); // no more questions once it's over
  await expectNoA11yViolations(page);

  await page.getByRole('button', { name: 'New game' }).click();
  await expect(askBox(page)).toBeVisible();
  await expect(asked(page)).toHaveCount(0);
  await expect(fitCount(page)).toHaveText(String(roster.length));
});

test('giving up reveals the monster (US2)', async ({ page }) => {
  await seed(page, NERGIGANTE.id);
  await page.goto('/guess');
  await page.getByRole('button', { name: 'Give up' }).click();
  await expect(page.getByRole('heading', { name: 'It was Nergigante.' })).toBeVisible();
  await expect(page.locator('.guess-facts')).toContainText('Elder Dragon');
  await expect(guessBox(page)).toHaveCount(0);
});

test('the game survives a reload (US4)', async ({ page }) => {
  await seed(page, RATHALOS.id);
  await page.goto('/guess');
  await askBox(page).fill('iceborne');
  await askBox(page).press('Enter');
  await expect(asked(page)).toHaveCount(1);
  await page.reload();
  await expect(asked(page)).toHaveCount(1);
  await expect(asked(page).first()).toContainText('Is it from Iceborne?');
  await expect(asked(page).first().locator('.badge')).toHaveText('No');
});

test('a title without monster data says the game is unavailable (FR-013)', async ({ page }) => {
  await page.goto('/guess');
  await page.getByLabel('Active game title').selectOption('mh-rise');
  await expect(page.getByText('Guess the Monster needs monster data')).toBeVisible();
  await expect(askBox(page)).toHaveCount(0);
});

test('the header links to the game, and the builder does not load the monster data (FR-001, SC-004)', async ({
  page,
}) => {
  const scripts: string[] = [];
  page.on('response', async (res) => {
    if (res.request().resourceType() === 'script') scripts.push(await res.text().catch(() => ''));
  });
  await page.goto('/build');
  await page.waitForLoadState('networkidle');
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.some((s) => s.includes('statusWeakness'))).toBe(false);

  await page.getByRole('link', { name: 'Guess' }).click();
  await expect(page.getByRole('heading', { name: 'Guess the Monster', level: 1 })).toBeVisible();
});
