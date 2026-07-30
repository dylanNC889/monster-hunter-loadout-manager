import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Helpers for driving the rich gear list (`GearListbox`) on the main gear slots.
 * Each slot renders `role="listbox"` with `role="option"` rows, not a native
 * <select>, so tests click rows and read `aria-selected` rather than
 * selectOption / toHaveValue. Decoration slots still use the native dropdown.
 *
 * The list caps how many rows it draws (a weapon list is 3544 items), so a target
 * may not be rendered until narrowed. The pick/select helpers type the name into
 * the slot's filter first, which is also how a real user reaches a specific item.
 */

/** The listbox for a main slot: Weapon, Head, Chest, Arms, Waist, Legs, Charm. */
export function gearList(page: Page, label: string): Locator {
  return page.getByRole('listbox', { name: label, exact: true });
}

/** Option rows within a slot, matched by (a substring of) the gear name. */
export function gearOption(page: Page, label: string, name: string | RegExp): Locator {
  return gearList(page, label).getByRole('option', { name });
}

/** Visible gear-name labels within a slot, in display order (excludes the None row). */
export function gearNames(page: Page, label: string): Locator {
  return gearList(page, label).locator('.gear-option-name');
}

function slotFilter(page: Page, label: string): Locator {
  return page.getByLabel(`Filter ${label} by name or skill`);
}

/** The row whose name is exactly `name` (so "Bazel Helm α" ≠ "Bazel Helm α+"). */
function exactRow(page: Page, label: string, name: string): Locator {
  return gearList(page, label).locator('.gear-option', {
    has: page.getByText(name, { exact: true }),
  });
}

/** Pick a gear item: filter to its exact name, then click its row. */
export async function pickGear(page: Page, label: string, name: string): Promise<void> {
  await slotFilter(page, label).fill(name);
  await exactRow(page, label, name).click();
}

/** Assert the given item is the selected row of a slot (filters to it first). */
export async function expectGearSelected(page: Page, label: string, name: string): Promise<void> {
  await slotFilter(page, label).fill(name);
  await expect(exactRow(page, label, name)).toHaveAttribute('aria-selected', 'true');
}

/** Set a range <input> to a value the way a React controlled input expects. */
export async function setRange(locator: Locator, value: number): Promise<void> {
  await locator.evaluate((el, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
    setter?.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
}

/** Assert nothing is selected in a slot (the None row is the selection). */
export async function expectGearEmpty(page: Page, label: string): Promise<void> {
  // Matched by class, not name: "None" is a substring of e.g. "Donnerkanone".
  await expect(gearList(page, label).locator('.none-option')).toHaveAttribute(
    'aria-selected',
    'true',
  );
}
