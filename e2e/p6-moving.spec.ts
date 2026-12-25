// Moving books with the keys (package P6 stage 1, spec M1 to M5) in the built app at laptop size: choose a book, move
// it with the arrows, undo, close the app, undo again, redo, and Delete with its question. The collection is the
// invented sample one; the Library is on through Settings → "Try the new rooms".
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { seedCollection } from './helpers/seedCollection';

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });
const books = (page: Page) => region(page).locator('[data-book]');
const status = (page: Page) => page.locator('.library [role="status"]');

async function openLibrary(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(books(page)).toHaveCount(24);
}

/** Where a book stands along the wall, in the room's own units (the screen scales them). */
const xOf = (page: Page, id: string) => page.locator(`[data-book="${id}"]`).evaluate((b) => parseFloat((b as HTMLElement).style.left));

test.describe('on the laptop', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
    await seedCollection(page);
    await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
    await page.reload();
    await openLibrary(page);
  });

  test('M1, M5: the arrows move a book, undo puts it back, and undo still works after closing the app', async ({ page }) => {
    const id = (await books(page).last().getAttribute('data-book'))!; // the last book has room on its right
    const book = page.locator(`[data-book="${id}"]`);
    const x = await xOf(page, id);
    await book.focus();
    for (let n = 1; n <= 3; n++) {
      await page.keyboard.press('ArrowRight');
      await expect.poll(() => xOf(page, id)).toBe(x + 4 * n);
    }
    await expect(status(page)).toHaveText('Moved.');
    await expect(book).toBeFocused();
    await page.keyboard.press('Control+z');
    await expect.poll(() => xOf(page, id)).toBe(x + 8);
    await expect(status(page)).toHaveText('Put back as it was.');

    await page.reload(); // the app closed and opened again
    await openLibrary(page);
    expect(await xOf(page, id)).toBe(x + 8);
    await page.keyboard.press('Control+z');
    await expect.poll(() => xOf(page, id)).toBe(x + 4);
    await page.keyboard.press('Control+z');
    await expect.poll(() => xOf(page, id)).toBe(x);
    await page.keyboard.press('Control+z');
    await expect(status(page)).toHaveText('Nothing to undo.');
    await page.keyboard.press('Control+y');
    await expect.poll(() => xOf(page, id)).toBe(x + 4);
    expect(await scanAxe(page, '.library').then((r) => r.violations.map((v) => v.id))).toEqual([]);
  });

  test('M1: pressed past its neighbour, a book keeps the focus though it moves on in reading order', async ({ page }) => {
    await books(page).nth(3).focus();
    await page.keyboard.press('Delete'); // a gap two books on from book 1
    await page.getByRole('alertdialog').getByRole('button', { name: 'Put it in' }).click();
    await expect(books(page)).toHaveCount(23);
    const book = books(page).nth(1);
    const id = (await book.getAttribute('data-book'))!;
    await book.focus();
    await page.keyboard.press('ArrowRight');
    await expect(status(page)).toContainText('Press again to go past.');
    await page.keyboard.press('ArrowRight');
    await expect(status(page)).toHaveText('Moved.');
    await expect(books(page).nth(2)).toHaveAttribute('data-book', id); // past book 2, into the gap
    await expect(page.locator(`[data-book="${id}"]`)).toBeFocused();
  });

  test('M4, M15: Delete asks first in the room; Keep it here leaves the book, Put it in puts it in the box, Ctrl Z brings it back', async ({ page }) => {
    const book = books(page).nth(3);
    const id = (await book.getAttribute('data-book'))!;
    const name = (await book.getAttribute('aria-label'))!.split(',')[0]!;
    await book.focus();
    await page.keyboard.press('Delete');
    const asked = page.getByRole('alertdialog', { name: `Put ${name} in the unpacking box?` });
    await asked.getByRole('button', { name: 'Keep it here' }).click();
    await expect(asked).toHaveCount(0);
    await expect(books(page)).toHaveCount(24);
    await book.focus();
    await page.keyboard.press('Delete');
    await asked.getByRole('button', { name: 'Put it in' }).click();
    await expect(books(page)).toHaveCount(23);
    await expect(page.locator(`[data-book="${id}"]`)).toHaveCount(0);
    await expect(page.getByText('23 books on the shelves', { exact: false })).toBeVisible();
    await expect(page.locator('[data-unpack]')).toHaveText('Unpack 1');
    await page.keyboard.press('Control+z');
    await expect(books(page)).toHaveCount(24);
    await expect(page.locator(`[data-book="${id}"]`)).toHaveCount(1);
  });
});
