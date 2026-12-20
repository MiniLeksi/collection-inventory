// Carpentry on screen (package P7a, spec W1 to W12) in the built app: the Carpentry panel beside the room, a slider
// saved when let go, the keys on a bookcase's plate and on a wall shelf, the room's own question, undo after closing
// the app, accessibility with the panel and the question open, and the panel under the room on a narrow window. The
// collection is the invented sample one; the Library is on through Settings → "Try the new rooms".
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { seedCollection } from './helpers/seedCollection';

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });
const books = (page: Page) => region(page).locator('[data-book]');
const status = (page: Page) => page.locator('.library [role="status"]');
const panel = (page: Page) => page.locator('.wood');
const plate = (page: Page, name: string) => page.getByRole('button', { name: `${name}, bookcase. Change it` });
const leftOf = (page: Page, selector: string) => page.locator(selector).evaluate((b) => parseFloat((b as HTMLElement).style.left));
const violations = (page: Page) => scanAxe(page, '.library').then((r) => r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`));

async function openLibrary(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(books(page)).toHaveCount(24);
}

test.describe('on the laptop', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
    await seedCollection(page);
    await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
    await page.reload();
    await openLibrary(page);
  });

  test('W1, W2, W9: a plate opens its panel; a slider saves once let go; undo after closing the app', async ({ page }) => {
    await plate(page, 'By the door').click();
    await expect(panel(page).getByRole('heading', { name: 'Bookcase' })).toBeVisible();
    const width = panel(page).getByRole('slider', { name: /Width/ });
    await expect(width).toHaveValue('700');
    await width.focus();
    await page.keyboard.press('ArrowRight'); // a slider's own key: one change, saved at once
    await expect(status(page)).toHaveText('Changed.');
    await expect(panel(page).getByRole('slider', { name: /Width/ })).toHaveValue('701');
    expect(await violations(page)).toEqual([]);

    await page.reload(); // the app closed and opened again
    await openLibrary(page);
    await page.keyboard.press('Control+z');
    await expect(status(page)).toHaveText('Put back as it was.');
    await plate(page, 'By the door').click();
    await expect(panel(page).getByRole('slider', { name: /Width/ })).toHaveValue('700');
    await panel(page).getByRole('button', { name: 'Close', exact: true }).click();
    await expect(panel(page)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Carpentry' })).toBeFocused();
  });

  test('W7: → on a plate moves the bookcase, Shift → a tiny step; a wall shelf moves with the arrows and Delete puts it away', async ({ page }) => {
    const door = '[data-bookcase="c3"]';
    const x = await leftOf(page, door);
    await plate(page, 'By the door').focus();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => leftOf(page, door)).toBe(x - 6);
    await page.keyboard.press('Shift+ArrowLeft');
    await expect.poll(() => leftOf(page, door)).toBe(x - 7);
    await expect(plate(page, 'By the door')).toBeFocused();
    await expect(panel(page).getByRole('heading', { name: 'Bookcase' })).toBeVisible(); // Tab or a press on the plate chose it

    await page.keyboard.press('Escape'); // the panel closes; Carpentry opens it again, for the whole wall
    await expect(panel(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Carpentry' }).click();
    await panel(page).getByRole('button', { name: 'Add a wall shelf' }).click();
    const shelf = page.getByRole('button', { name: 'Wall shelf 1. Change it' });
    await expect(shelf).toBeFocused();
    await expect(panel(page).getByRole('heading', { name: 'Wall shelf' })).toBeVisible();
    expect(await violations(page)).toEqual([]);
    const top = await shelf.evaluate((b) => parseFloat((b as HTMLElement).style.top));
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => shelf.evaluate((b) => parseFloat((b as HTMLElement).style.top))).toBe(top - 6);
    await page.keyboard.press('Delete');
    await expect(shelf).toHaveCount(0);
  });

  test('W3, W4, W8: a row and a divider in the panel; taking out a row with books asks in the room first', async ({ page }) => {
    await plate(page, 'By the window').click();
    const rows = panel(page).getByRole('group', { name: 'Rows' });
    await rows.getByRole('button', { name: /^Top shelf, \d+ things?$/ }).click();
    await expect(panel(page).getByRole('heading', { name: 'Top shelf' })).toBeFocused();
    await expect(panel(page).getByRole('slider', { name: /Space above it/ })).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await panel(page).getByRole('button', { name: 'Put a divider in this row' }).click();
    // Its own message: one from the change before may still be on screen (B-027).
    await expect(status(page)).toHaveText('The divider is in. Drag it to move it.');
    await panel(page).getByRole('button', { name: 'Bookcase' }).click();
    await panel(page).getByRole('group', { name: 'Dividers' }).getByRole('button', { name: 'Divider 1, top shelf' }).click();
    await expect(panel(page).getByRole('heading', { name: 'Divider' })).toBeFocused();
    await expect(panel(page).getByRole('combobox', { name: 'It stands on' })).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await panel(page).getByRole('button', { name: 'Take it out' }).click();
    await expect(panel(page).getByRole('heading', { name: 'Bookcase' })).toBeVisible(); // it is gone: back to its bookcase
    await expect(panel(page).getByRole('group', { name: 'Dividers' })).toHaveCount(0);

    const before = await books(page).count();
    await panel(page).getByRole('button', { name: 'Take out the top shelf' }).click();
    const asked = page.getByRole('alertdialog', { name: /^Take out the top shelf\?/ });
    await expect(asked).toBeVisible();
    expect(await violations(page)).toEqual([]);
    await asked.getByRole('button', { name: 'Keep it' }).click();
    await expect(books(page)).toHaveCount(before);
    await panel(page).getByRole('button', { name: 'Take out the top shelf' }).click();
    await asked.getByRole('button', { name: 'Take it out' }).click();
    await expect(page.getByText(/waiting in the unpacking box/)).toBeVisible();
    await page.keyboard.press('Control+z');
    await expect(books(page)).toHaveCount(before);
  });
});

test.describe('on a narrow window', () => {
  test.use({ viewport: { width: 820, height: 900 } });

  test('W12: the panel goes under the room, nothing spills sideways, and every control is at least 44 px', async ({ page, isMobile }) => {
    test.skip(isMobile, 'The phone never shows the Library (spec L1)');
    await seedCollection(page);
    await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
    await page.reload();
    await openLibrary(page);
    await page.getByRole('button', { name: 'Carpentry' }).click();
    await plate(page, 'By the window').click();
    const [room, box] = [await region(page).boundingBox(), await panel(page).boundingBox()];
    expect(box!.y).toBeGreaterThanOrEqual(room!.y + room!.height - 1); // under the room, not beside it
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const small = await panel(page)
      .locator('button, input, select')
      .evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.getAttribute('aria-label') ?? e.textContent));
    expect(small).toEqual([]);
    expect(await violations(page)).toEqual([]);
  });
});
