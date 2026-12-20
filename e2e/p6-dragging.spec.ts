// Dragging books (package P6 stage 2, spec M9 to M15) in the built app at laptop size: with the mouse, by touch, the
// outline, going back, Esc and the other ways a drag is stopped, the wall walking along, the unpacking box, and the
// room's own question. The collection is the invented sample one; the Library is on through "Try the new rooms".
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { seedCollection } from './helpers/seedCollection';

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });
const books = (page: Page) => region(page).locator('[data-book]');
const status = (page: Page) => page.locator('.library [role="status"]');
const byId = (page: Page, id: string) => page.locator(`[data-book="${id}"]`);
const label = (page: Page, id: string) => byId(page, id).getAttribute('aria-label');
/** How many room parts are stored: 0 until the first change saves the Library. */
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const r = indexedDB.open('collection-inventory');
        r.onsuccess = () => {
          const q = r.result.transaction('roomParts').objectStore('roomParts').count();
          q.onsuccess = () => resolve(q.result);
        };
      }),
  );

async function centre(page: Page, id: string) {
  const r = (await byId(page, id).boundingBox())!;
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, h: r.height };
}

/** Presses the book and carries it by (dx, dy) screen pixels, in small steps, without letting go. */
async function carry(page: Page, id: string, { dx, dy }: { dx: number; dy: number }) {
  const c = await centre(page, id);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(c.x + dx, c.y + dy, { steps: 12 });
  return c;
}

async function open(page: Page) {
  await seedCollection(page);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(books(page)).toHaveCount(24);
}

test.describe('dragging with the mouse', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
    await open(page);
  });

  test('M9: carried down onto the empty shelf, it shows where it lands, lands there, is saved, and Ctrl Z puts it back', async ({ page }) => {
    const id = (await books(page).nth(5).getAttribute('data-book'))!;
    const before = await label(page, id);
    expect(before).toContain('top shelf');
    const { h } = await carry(page, id, { dx: 0, dy: 0 });
    await page.mouse.move((await centre(page, id)).x + 40, (await centre(page, id)).y + h * 1.4, { steps: 10 });
    await expect(page.locator('.drag__carried .book__body')).toHaveCount(1); // the book follows the pointer, drawn
    await expect(page.locator('.drag__outline')).toHaveCount(1); // and the outline shows where it lands
    await expect(byId(page, id)).toHaveClass(/book--held/);
    expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
    await page.mouse.up();
    await expect.poll(() => label(page, id)).toContain('second shelf');
    await expect(status(page)).toHaveText('Moved.');
    await expect(page.locator('.drag')).toHaveCount(0);
    await expect(page.getByRole('complementary', { name: 'Item details' })).toHaveCount(0); // a drag opens nothing
    await page.keyboard.press('Control+z');
    await expect.poll(() => label(page, id)).toBe(before);
    await expect(status(page)).toHaveText('Put back as it was.');
  });

  test('M9: a press that does not move opens the details, as before', async ({ page }) => {
    const id = (await books(page).nth(2).getAttribute('data-book'))!;
    const c = await centre(page, id);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.move(c.x + 3, c.y + 2); // a wobble under 6 pixels is still a click
    await page.mouse.up();
    await expect(page.getByRole('complementary', { name: 'Item details' })).toBeVisible();
    expect(await stored(page)).toBe(0);
  });

  test('M10: let go where it cannot land, it goes back, says why, and nothing is saved', async ({ page }) => {
    const id = (await books(page).nth(20).getAttribute('data-book'))!;
    const before = await label(page, id);
    // Into the middle of the packed row: no gap is anywhere near.
    const [c, middle] = [await centre(page, id), await centre(page, (await books(page).nth(3).getAttribute('data-book'))!)];
    await carry(page, id, { dx: middle.x - c.x, dy: 0 });
    await expect(page.locator('.drag__carried')).toHaveCount(1);
    await expect(page.locator('.drag__outline')).toHaveCount(0);
    await page.mouse.up();
    await expect(status(page)).toContainText('so it went back.');
    expect(await label(page, id)).toBe(before);
    expect(await stored(page)).toBe(0);
  });

  test('M12: Esc puts the book back and saves nothing; while carrying, Ctrl Z and the arrows do nothing', async ({ page }) => {
    const id = (await books(page).nth(5).getAttribute('data-book'))!;
    const before = await label(page, id);
    const { h } = await carry(page, id, { dx: 30, dy: 0 });
    await page.mouse.move((await centre(page, id)).x + 40, (await centre(page, id)).y + h * 1.4, { steps: 5 });
    await expect(page.locator('.drag__outline')).toHaveCount(1);
    await page.keyboard.press('Control+z');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('Escape');
    await expect(page.locator('.drag')).toHaveCount(0);
    await expect(status(page)).toHaveText('Nothing moved.');
    await page.mouse.up();
    expect(await label(page, id)).toBe(before);
    expect(await stored(page)).toBe(0);
  });

  test('M12: the window losing the focus, or the browser taking the pointer, puts the book back', async ({ page }) => {
    const id = (await books(page).nth(5).getAttribute('data-book'))!;
    for (const stop of ['blur', 'pointercancel']) {
      await carry(page, id, { dx: 40, dy: 80 });
      await expect(page.locator('.drag__carried')).toHaveCount(1);
      await page.evaluate((type) => window.dispatchEvent(new Event(type)), stop);
      await expect(page.locator('.drag')).toHaveCount(0);
      await expect(status(page)).toHaveText('Nothing moved.');
      await page.mouse.up();
    }
    expect(await stored(page)).toBe(0);
  });

  test('M13, M9: carried to the right edge the wall walks along, and let go over the unpacking box it goes in', async ({ page }) => {
    const id = (await books(page).nth(5).getAttribute('data-book'))!;
    const room = (await region(page).boundingBox())!;
    const c = await centre(page, id);
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.move(room.x + room.width - 20, room.y + room.height - 60, { steps: 20 });
    const crate = page.getByRole('img', { name: /^Unpacking box/ });
    // The wall walks until the box is in the window; the book stays drawn under the pointer all the way.
    await expect.poll(async () => ((await crate.boundingBox())?.x ?? Infinity) + 200 < room.x + room.width - 70, { timeout: 10_000 }).toBe(true);
    await expect(page.locator('.drag__carried .book__body')).toHaveCount(1);
    const box = (await crate.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 8 });
    await expect(page.locator('.drag__box')).toHaveCount(1);
    await page.mouse.up();
    await expect(status(page)).toHaveText('It is in the unpacking box.');
    await expect(books(page)).toHaveCount(23);
    await expect(page.getByText('23 books on the shelves · 1 waiting in the unpacking box', { exact: false })).toBeVisible();
  });

  test('M9: after a drag, Tab and the names still follow the shelves, and the moved book keeps the focus', async ({ page }) => {
    const id = (await books(page).nth(5).getAttribute('data-book'))!;
    await byId(page, id).focus();
    const { h } = await carry(page, id, { dx: 0, dy: 0 });
    await page.mouse.move((await centre(page, id)).x + 40, (await centre(page, id)).y + h * 1.4, { steps: 10 });
    await page.mouse.up();
    await expect.poll(() => label(page, id)).toContain('second shelf');
    await expect(byId(page, id)).toBeFocused();
    await expect(books(page).last()).toHaveAttribute('data-book', id); // the only book on the second shelf comes last
    await books(page).nth(4).focus();
    await page.keyboard.press('Tab');
    await expect(books(page).nth(5)).toBeFocused();
  });
});

test.describe('by touch, on a laptop with a touch screen', () => {
  test.use({ hasTouch: true });

  /** One finger through the browser's own touch input (Chrome DevTools), so the page sees real touch pointers. */
  async function finger(page: Page) {
    const cdp = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    return {
      async slide(from: { x: number; y: number }, to: { x: number; y: number }, { restMs }: { restMs: number }) {
        await send('touchStart', from.x, from.y);
        await page.waitForTimeout(restMs);
        for (let i = 1; i <= 12; i++) await send('touchMove', from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12);
      },
      lift: () => send('touchEnd', 0, 0),
    };
  }

  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
    await open(page);
  });

  test('M11: a finger that slides at once walks the wall and moves no book', async ({ page }) => {
    const id = (await books(page).nth(12).getAttribute('data-book'))!;
    const before = await label(page, id);
    const c = await centre(page, id);
    const touch = await finger(page);
    await touch.slide(c, { x: c.x - 300, y: c.y }, { restMs: 0 });
    await expect(page.locator('.drag__carried')).toHaveCount(0);
    await touch.lift();
    await expect.poll(() => region(page).evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    expect(await label(page, id)).toBe(before);
    expect(await stored(page)).toBe(0);
  });

  test('M11: a finger that rests on a book picks it up; slid down to the empty shelf, it lands there', async ({ page }) => {
    const id = (await books(page).nth(5).getAttribute('data-book'))!;
    const c = await centre(page, id);
    const touch = await finger(page);
    await touch.slide(c, { x: c.x + 40, y: c.y + c.h * 1.4 }, { restMs: 450 });
    await expect(page.locator('.drag__outline')).toHaveCount(1);
    await page.screenshot({ path: test.info().outputPath('touch-carrying.png') });
    await touch.lift();
    await expect.poll(() => label(page, id)).toContain('second shelf');
    await expect(status(page)).toHaveText('Moved.');
    await expect(page.getByRole('complementary', { name: 'Item details' })).toHaveCount(0);
  });
});

test.describe('the room’s own question', () => {
  test('M15: Delete asks in the room’s box with no accessibility problems; Esc keeps the book, the focus goes back', async ({ page, isMobile }) => {
    test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
    await open(page);
    const book = books(page).nth(3);
    const name = (await book.getAttribute('aria-label'))!.split(',')[0]!;
    await book.focus();
    await page.keyboard.press('Delete');
    const asked = page.getByRole('alertdialog', { name: `Put ${name} in the unpacking box?` });
    await expect(asked).toBeVisible();
    await expect(asked.getByRole('button', { name: 'Put it in' })).toBeFocused();
    expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(asked).toHaveCount(0);
    await expect(book).toBeFocused();
    await expect(page.getByRole('complementary', { name: 'Item details' })).toHaveCount(0);
    await page.keyboard.press('Delete');
    await page.keyboard.press('Enter');
    await expect(books(page)).toHaveCount(23);
  });
});

test.describe('let go outside the room', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
    await open(page);
  });

  // Outside the room the pointer is over places the owner cannot see (the menu, the heading), yet the room has shelves
  // "there" in its own measure: without this the book would jump to wherever that happens to be.
  for (const [where, to] of [
    ['the heading above the room', { x: 500, y: 40 }],
    ['the menu on the left', { x: 120, y: 340 }],
  ] as const) {
    test(`M12: let go over ${where}, the book goes back and nothing is saved`, async ({ page }) => {
      const id = (await books(page).nth(5).getAttribute('data-book'))!;
      const before = await label(page, id);
      const c = await centre(page, id);
      await page.mouse.move(c.x, c.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 12 });
      await expect(page.locator('.drag__outline')).toHaveCount(0);
      await page.mouse.up();
      await expect(status(page)).toHaveText('Nothing moved.');
      await expect(page.locator('.drag')).toHaveCount(0);
      await expect(page.getByRole('complementary', { name: 'Item details' })).toHaveCount(0);
      expect(await label(page, id)).toBe(before);
      expect(await stored(page)).toBe(0);
    });
  }
});
