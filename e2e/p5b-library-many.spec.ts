// The Library with 2,000 books (package P5b, spec L6, L8, L10 and L12) in the built app at laptop size: only the
// bookcases near the window are drawn and only their pictures read, while every book is still a button in reading
// order that Tab and screen readers reach, axe finds nothing, and nothing is saved.
import { expect, test, type Page } from '@playwright/test';
import type { Item } from '../src/domain/item';
import { libraryOf } from '../src/room/library';
import { scanAxe } from './helpers/axe';
import { coversAmong, manyBooks, openWithManyBooks } from './helpers/manyBooks';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

const N = 2000;
/** The Library those books make: the order and the bookcases to expect. */
const expected = () => libraryOf(manyBooks(N).map((b): Item => ({ ...b, createdAt: '', updatedAt: '' })), []);
const region = (page: Page) => page.getByRole('region', { name: 'The Library' });
const books = (page: Page) => region(page).locator('[data-book]');

async function open(page: Page): Promise<void> {
  test.setTimeout(120_000);
  await openWithManyBooks(page, { n: N, saved: true });
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(books(page)).toHaveCount(N);
}

/** How many bookcases, book drawings and pictures are on the page. */
const drawn = (page: Page) =>
  region(page).evaluate((room) => ({
    bookcases: room.querySelectorAll('.room__case').length,
    books: room.querySelectorAll('.book__body').length,
    pictures: room.querySelectorAll('img.book__photo').length,
  }));

/** Whether the focused element is wholly inside the part of the room that can be seen, and drawn. */
const focusedIsInViewAndDrawn = (page: Page) =>
  page.evaluate(() => {
    const room = document.querySelector('[role="region"][aria-label="The Library"]')!.getBoundingClientRect();
    const book = document.activeElement!.getBoundingClientRect();
    const inView = book.left >= room.left - 1 && book.right <= room.right + 1;
    return inView && !!document.activeElement!.querySelector('.book__body');
  });

test('L12: only the bookcases near the window are drawn, and only their pictures read', async ({ page }) => {
  await open(page);
  const { bookcases } = expected().wall;
  const first = await drawn(page);
  expect(first.bookcases).toBeGreaterThanOrEqual(1);
  expect(first.bookcases).toBeLessThan(8);
  expect(first.books).toBeLessThan(N / 3);
  expect(first.pictures).toBeGreaterThan(0);
  expect(first.pictures).toBeLessThan(coversAmong(N) / 3);
  // At the far end: the last bookcase is drawn and its covers read, and the first is drawn no more.
  await region(page).evaluate((room) => (room.scrollLeft = room.scrollWidth));
  await expect(books(page).last().locator('.book__body')).toHaveCount(1);
  await expect(books(page).first().locator('.book__body')).toHaveCount(0);
  // Since P7a every bookcase's name plate is a button, drawn or not (spec W1); its drawing is what waits.
  const drawnAt = () => region(page).locator('.room__case').evaluateAll((all) => all.map((c) => parseFloat((c as HTMLElement).style.left)));
  await expect.poll(drawnAt).toContain(bookcases.at(-1)!.x);
  expect(await drawnAt()).not.toContain(bookcases[0]!.x);
  await expect(region(page).getByRole('button', { name: `${bookcases.at(-1)!.name}, bookcase. Change it` })).toBeVisible();
  await expect.poll(async () => (await drawn(page)).pictures).toBeGreaterThan(0);
});

test('L6, L12: every book is a button in reading order, and Tab draws each far book as it reaches it', async ({ page }) => {
  await open(page);
  const order = expected().things.map((t) => t.id);
  expect(await books(page).evaluateAll((all) => all.map((b) => b.getAttribute('data-book')))).toEqual(order);
  // From the last book of the first window, Tab walks on into bookcases that were not drawn.
  const lastDrawn = await books(page).evaluateAll((all) => all.findLastIndex((b) => !!b.querySelector('.book__body')));
  await books(page).nth(lastDrawn).focus();
  for (let i = 1; i <= 120; i++) {
    await page.keyboard.press('Tab');
    // Since P7a a bookcase's name plate comes just before its books (spec W1): Tab goes past it.
    if (await page.locator(':focus').getAttribute('data-bookcase')) await page.keyboard.press('Tab');
    await expect(page.locator(':focus')).toHaveAttribute('data-book', order[lastDrawn + i]!);
    await expect.poll(() => focusedIsInViewAndDrawn(page), { message: `book ${lastDrawn + i} in view and drawn (B-017)` }).toBe(true);
  }
  // A jump far along (as a screen reader may do) draws that book too.
  await books(page).last().focus();
  await expect.poll(() => focusedIsInViewAndDrawn(page)).toBe(true);
});

test('L8, L10: with 2,000 books axe finds nothing, and walking the whole wall saves nothing', async ({ page }) => {
  await open(page);
  const before = await page.evaluate(() => localStorage.length);
  const axe = await scanAxe(page);
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length} ${v.nodes[0]?.target.join(' ')}`)).toEqual([]);
  for (let at = 0; at < 30; at++) await region(page).evaluate((room) => (room.scrollLeft += room.clientWidth));
  const stored = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('collection-inventory');
      r.onsuccess = () => resolve(r.result);
    });
    const count = (store: string) => new Promise<number>((resolve) => (db.transaction(store).objectStore(store).count().onsuccess = (e) => resolve((e.target as IDBRequest<number>).result)));
    const both = [await count('changes'), await count('roomParts')];
    db.close();
    return both;
  });
  expect(stored).toEqual([0, N + expected().wall.bookcases.length]);
  expect(await page.evaluate(() => localStorage.length)).toBe(before);
});
