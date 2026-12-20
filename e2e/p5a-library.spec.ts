// The Library, looking only (spec L1 to L10, package P5a), in the built app: on the laptop, in a narrow window, and
// not on the phone. The collection is the invented sample one.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { seedCollection } from './helpers/seedCollection';

/** Owned manga and books of the sample collection: 13 Berserk, 10 Jujutsu Kaisen, Dracula. */
const BOOKS = 24;

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });
const books = (page: Page) => region(page).locator('[data-book]');
const libraryTab = (page: Page) => page.getByRole('button', { name: 'Library', exact: true });

async function openLibrary(page: Page): Promise<void> {
  await seedCollection(page);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await libraryTab(page).click();
  await expect(books(page)).toHaveCount(BOOKS);
}

/** How many changes wait to be synced and how many room parts are stored: looking must add neither. */
function stored(page: Page): Promise<[number, number]> {
  return page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('collection-inventory');
      r.onsuccess = () => resolve(r.result);
    });
    const count = (store: string) =>
      new Promise<number>((resolve) => {
        const r = db.transaction(store).objectStore(store).count();
        r.onsuccess = () => resolve(r.result);
      });
    const both: [number, number] = [await count('changes'), await count('roomParts')];
    db.close();
    return both;
  });
}

/** Whether the focused book is wholly inside the part of the room that can be seen. */
function focusedIsInView(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const room = document.querySelector('[role="region"][aria-label="The Library"]')!.getBoundingClientRect();
    const book = document.activeElement!.getBoundingClientRect();
    return book.left >= room.left - 1 && book.right <= room.right + 1 && book.top >= room.top - 1 && book.bottom <= room.bottom + 1;
  });
}

test.describe('on the laptop', () => {
  test.beforeEach(({ isMobile }) => test.skip(isMobile, 'The phone has its own pages'));

  test('L1: the Library is off at first, the switch in Settings adds it, and it stays on', async ({ page }) => {
    await seedCollection(page);
    await expect(page.getByRole('button', { name: 'Settings' }).first()).toBeVisible();
    await expect(libraryTab(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Settings' }).filter({ visible: true }).first().click();
    await page.getByRole('checkbox', { name: 'Try the new rooms' }).check();
    await expect(libraryTab(page)).toBeVisible();
    await page.reload();
    await libraryTab(page).click();
    await expect(page.getByRole('heading', { name: 'Library', level: 2 })).toBeVisible();
    await expect(books(page)).toHaveCount(BOOKS);
  });

  test('L2 and L4: the owned books stand on the bookcases, each inside the room, none over another', async ({ page }) => {
    await openLibrary(page);
    await expect(page.getByText(`${BOOKS} books on the shelves`)).toBeVisible();
    await expect(region(page).getByText('By the window')).toBeVisible();
    const boxes = await books(page).evaluateAll((all) => all.map((b) => b.getBoundingClientRect().toJSON() as DOMRect));
    for (const [i, a] of boxes.entries()) {
      expect(a.height).toBeGreaterThan(40);
      for (const b of boxes.slice(i + 1)) {
        const over = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
        expect(over).toBe(false);
      }
    }
  });

  test('L6: Tab walks through every book in reading order, each in view, and Enter opens its details', async ({ page }) => {
    await openLibrary(page);
    const names = await books(page).evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')));
    await books(page).first().focus();
    for (const [i, name] of names.entries()) {
      if (i) await page.keyboard.press('Tab');
      await expect(page.locator(':focus')).toHaveAttribute('aria-label', name!);
      expect(await focusedIsInView(page), name!).toBe(true);
    }
    const last = page.locator(':focus');
    const outline = await last.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe('solid');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('complementary', { name: 'Item details' })).toBeVisible();
    await page.getByRole('button', { name: 'Close details' }).click();
    await expect(books(page).last()).toBeFocused();
  });

  test('L6: Esc closes the details opened from a book', async ({ page }) => {
    await openLibrary(page);
    await books(page).first().click();
    const panel = page.getByRole('complementary', { name: 'Item details' });
    await expect(panel).toBeVisible();
    await books(page).first().focus();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
  });

  test('L7, CR1: the door walks to the Crypt, and its door walks back', async ({ page }) => {
    await openLibrary(page);
    await page.getByRole('button', { name: 'Door to the Crypt' }).click();
    await expect(page.getByRole('region', { name: 'The Crypt' })).toBeVisible();
    await page.getByRole('button', { name: 'Door to the Library' }).click();
    await expect(page.getByRole('region', { name: 'The Library' })).toBeVisible();
  });

  // The arrow keys, Delete and Ctrl Z move things since P6 (e2e/p6-moving.spec.ts), and so does dragging a book
  // since P6 stage 2 (e2e/p6-dragging.spec.ts). Dragging across the bare wall still moves nothing.
  test('L8: dragging across the wall, Tab and opening a book move nothing and save nothing', async ({ page }) => {
    await openLibrary(page);
    const before = await stored(page);
    const book = books(page).nth(2);
    const at = (await book.boundingBox())!;
    const inRoom = async () => (await book.boundingBox())!.y - (await region(page).boundingBox())!.y;
    const stood = await inRoom();
    await page.mouse.move(at.x + 20, at.y - 60); // the wall above the bookcase
    await page.mouse.down();
    await page.mouse.move(at.x + 220, at.y + 150, { steps: 8 });
    await page.mouse.up();
    await book.focus();
    for (const key of ['Tab', 'Shift+Tab', 'ArrowDown', 'ArrowUp']) await page.keyboard.press(key);
    expect(await inRoom()).toBeCloseTo(stood, 0);
    await book.press('Enter');
    await expect(page.getByRole('complementary', { name: 'Item details' })).toBeVisible();
    expect(await stored(page)).toEqual(before);
  });

  test('L10: the Library has no accessibility problems axe can find, with the details open too', async ({ page }) => {
    await openLibrary(page);
    const closed = await scanAxe(page);
    expect(closed.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    await books(page).first().click();
    await expect(page.getByRole('complementary', { name: 'Item details' })).toBeVisible();
    const open = await scanAxe(page);
    expect(open.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });

  test('L1: in a narrow window the Library is still in the row of tabs and fits the page', async ({ page }) => {
    await page.setViewportSize({ width: 720, height: 800 });
    await openLibrary(page);
    const pageWider = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(pageWider).toBeLessThanOrEqual(0);
    expect((await region(page).boundingBox())!.height).toBeGreaterThan(300);
  });
});

test('L1: the phone never shows the Library, even with the switch on', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Checked at phone size');
  await seedCollection(page);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await expect(page.getByRole('navigation').last()).toBeVisible();
  await expect(libraryTab(page)).toHaveCount(0);
  await expect(region(page)).toHaveCount(0);
});
