// The unpacking box (package P9, spec U1 to U10) in the built app at laptop size: new books arrive in it, dragging out
// of it, along it and into it with the mouse and a finger, the keys, the card, Delete with its question and its undo
// after closing the app, and that everything fits the window. The collection is the invented sample one.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import type { RoomPart } from '../src/room/parts';
import { finger } from './helpers/finger';
import { savedRoom } from './helpers/manyBooks';
import { sampleCollection, seedCollection } from './helpers/seedCollection';

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });
const books = (page: Page) => region(page).locator('[data-book]');
const status = (page: Page) => page.locator('.library [role="status"]');
const panel = (page: Page) => page.getByRole('region', { name: 'Unpacking box' });
const inBox = (page: Page) => panel(page).locator('[data-box]');
const thing = (page: Page, id: string) => panel(page).locator(`[data-box="${id}"]`);
const unpack = (page: Page) => page.locator('[data-unpack]');
const order = (page: Page) => inBox(page).evaluateAll((all) => all.map((b) => (b as HTMLElement).dataset.box!));
/** Where every book stands on the wall, in the room's own units. */
const places = (page: Page) => books(page).evaluateAll((all) => all.map((b) => `${(b as HTMLElement).dataset.book} ${(b as HTMLElement).style.left} ${(b as HTMLElement).style.top}`).sort());

/** The sample collection with the Library saved, three Jujutsu Kaisen volumes left out of it: they wait in the box. */
const WAITING = ['jjk8', 'jjk9', 'jjk10'];

async function open(page: Page, change = (p: RoomPart): RoomPart => p, arrange = (all: RoomPart[]) => all) {
  const all = sampleCollection();
  await seedCollection(page, all);
  const parts = arrange(savedRoom(all.filter((i) => !WAITING.includes(i.id))).map(change));
  await page.evaluate(async (parts) => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const r = indexedDB.open('collection-inventory');
      r.onsuccess = () => resolve(r.result);
    });
    const tx = db.transaction('roomParts', 'readwrite');
    for (const p of parts) tx.objectStore('roomParts').put(p);
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
    localStorage.setItem('shelf-rooms', 'on');
  }, parts);
  await page.reload();
  await openLibrary(page);
}

async function openLibrary(page: Page) {
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(unpack(page)).toBeVisible();
}

async function openBox(page: Page) {
  await unpack(page).click();
  await expect(panel(page).getByRole('heading', { name: 'Unpacking box' })).toBeFocused();
}

const items = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const r = indexedDB.open('collection-inventory');
        r.onsuccess = () => {
          const q = r.result.transaction('items').objectStore('items').count();
          q.onsuccess = () => resolve(q.result);
        };
      }),
  );

async function middle(page: Page, selector: string) {
  const r = (await page.locator(selector).boundingBox())!;
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

async function dragTo(page: Page, from: string, to: { x: number; y: number }) {
  const c = await middle(page, from);
  await page.mouse.move(c.x, c.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 15 });
}

/** Nothing may fail in the page while a test goes on. */
const failed: string[] = [];
test.beforeEach(({ page }) => {
  failed.length = 0;
  page.on('pageerror', (e) => failed.push(e.message));
});
test.afterEach(() => {
  expect(failed).toEqual([]);
});

/** A point on the empty second shelf of the first bookcase. */
async function emptyShelf(page: Page) {
  const top = (await page.locator('[data-book="ber1"]').boundingBox())!;
  return { x: top.x + top.width / 2 + 40, y: top.y + top.height * 1.7 };
}

test.describe('the unpacking box on the laptop', () => {
  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
    await open(page);
  });

  test('U1: a book added in the app arrives in the box, and nothing on the shelves moves', async ({ page }) => {
    await expect(unpack(page)).toHaveText('Unpack 3');
    const before = await places(page);
    await page.getByRole('button', { name: 'Add item' }).first().click();
    await page.getByRole('radio', { name: 'Manga' }).check();
    await page.getByLabel('Name', { exact: true }).fill('Akira');
    await page.getByLabel('Author', { exact: true }).fill('Katsuhiro Otomo');
    await page.getByRole('button', { name: 'Add manga' }).click();
    await expect(unpack(page)).toHaveText('Unpack 4');
    expect(await places(page)).toEqual(before);
    await openBox(page);
    await expect(inBox(page)).toHaveCount(4);
    await expect(inBox(page).last()).toHaveAccessibleName('Akira, in the box');
  });

  test('U5, M9: dragged out of the box it lands on the shelf under it, and Ctrl Z puts it back in its place', async ({ page }) => {
    await openBox(page);
    await dragTo(page, '[data-box="jjk9"]', await emptyShelf(page));
    await expect(page.locator('.drag__outline')).toHaveCount(1);
    await expect(page.locator('.drag__carried .book__body')).toHaveCount(1);
    await page.mouse.up();
    await expect(status(page)).toHaveText('Moved.');
    await expect(page.locator('[data-book="jjk9"]')).toHaveAttribute('aria-label', /second shelf/);
    expect(await order(page)).toEqual(['jjk8', 'jjk10']);
    await page.keyboard.press('Control+z');
    await expect(status(page)).toHaveText('Put back as it was.');
    await expect.poll(() => order(page)).toEqual(WAITING);
    await expect(page.locator('[data-book="jjk9"]')).toHaveCount(0);
    await expect(page.getByRole('complementary', { name: 'Item details' })).toHaveCount(0);
  });

  test('U4, U5: dragged along the box it changes place, and a shelf book dropped on the box goes in there', async ({ page }) => {
    await openBox(page);
    await dragTo(page, '[data-box="jjk10"]', await middle(page, '[data-box="jjk8"]'));
    await expect(page.locator('.dragghost')).toHaveCount(1); // drawn under the pointer, outside the room
    await page.mouse.up();
    await expect(status(page)).toHaveText('Moved in the box.');
    await expect.poll(() => order(page)).toEqual(['jjk10', 'jjk8', 'jjk9']);
    await dragTo(page, '[data-book="ber3"]', await middle(page, '[data-box="jjk8"]'));
    await expect(panel(page)).toHaveClass(/boxpanel--over/);
    await page.mouse.up();
    await expect(status(page)).toHaveText('It is in the unpacking box.');
    await expect.poll(() => order(page)).toEqual(['jjk10', 'ber3', 'jjk8', 'jjk9']);
    await expect(page.locator('.dragghost, .drag')).toHaveCount(0);
  });

  test('U5, M10, M12: let go where it cannot land, or outside the room and the box, it stays in the box', async ({ page }) => {
    await openBox(page);
    // Before the drags outside the room: a book held left of it walks the wall, so an empty shelf is elsewhere after.
    await dragTo(page, '[data-box="jjk9"]', await emptyShelf(page));
    await expect(page.locator('.drag__carried')).toHaveCount(1);
    await page.keyboard.press('Escape'); // stops the drag, and does not shut the box
    await page.mouse.up();
    await expect(page.locator('.drag__carried')).toHaveCount(0);
    await expect(panel(page)).toBeVisible();
    expect(await order(page)).toEqual(WAITING);
    for (const [to, says] of [
      [{ x: 120, y: 340 }, 'Nothing moved.'],
      [{ x: 500, y: 40 }, 'Nothing moved.'],
    ] as const) {
      await dragTo(page, '[data-box="jjk9"]', to);
      await expect(page.locator('.dragghost')).toHaveCount(1);
      await page.mouse.up();
      await expect(page.locator('.dragghost')).toHaveCount(0); // this drag is over, whatever was said before it
      await expect(status(page)).toHaveText(says);
      expect(await order(page)).toEqual(WAITING);
    }
  });

  test('U4, U6: the keys, the question, and Delete undone after closing the app', async ({ page }) => {
    await openBox(page);
    await thing(page, 'jjk8').focus();
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => order(page)).toEqual(['jjk9', 'jjk8', 'jjk10']);
    await expect(thing(page, 'jjk8')).toBeFocused(); // the focus goes along with the thing
    await page.keyboard.press('ArrowRight');
    await expect.poll(() => order(page)).toEqual(['jjk9', 'jjk10', 'jjk8']);
    await expect(thing(page, 'jjk8')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect.poll(() => order(page)).toEqual(['jjk9', 'jjk8', 'jjk10']);
    await expect(thing(page, 'jjk8')).toBeFocused();

    await page.keyboard.press('Delete');
    const asked = page.getByRole('alertdialog', { name: 'Delete Jujutsu Kaisen 8? It leaves your collection.' });
    await expect(asked.getByRole('button', { name: 'Keep it' })).toBeFocused();
    expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
    await page.keyboard.press('Tab');
    await expect(asked.getByRole('button', { name: 'Delete' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(status(page)).toHaveText('Jujutsu Kaisen 8 is deleted.');
    await expect.poll(() => items(page)).toBe(sampleCollection().length - 1);
    await expect(thing(page, 'jjk10')).toBeFocused();
    await expect(page.getByRole('button', { name: /^Manga/ })).toContainText('25');

    await page.reload(); // the app closed and opened again
    await openLibrary(page);
    await page.keyboard.press('Control+z');
    await expect(status(page)).toHaveText('Put back as it was.');
    await expect(page.getByRole('button', { name: /^Manga/ })).toContainText('26');
    await openBox(page);
    await expect.poll(() => order(page)).toEqual(['jjk9', 'jjk8', 'jjk10']);
  });

  test('U3, U8: the card with its moves has no accessibility problems, 44 px controls, and shows its place', async ({ page }) => {
    await openBox(page);
    await thing(page, 'jjk9').click();
    const card = panel(page).getByRole('group', { name: 'Jujutsu Kaisen 9' });
    await expect(card).toContainText('Gege Akutami');
    await expect(card).toContainText('Number 2 of 3 in the box');
    expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
    const small = await panel(page)
      .locator('button, select')
      .evaluateAll((all) => all.map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, ...e.getBoundingClientRect().toJSON() })).filter((r) => r.width < 43.5 || r.height < 43.5));
    expect(small).toEqual([]);
    await page.screenshot({ path: test.info().outputPath('box-laptop.png') });
    await card.getByRole('button', { name: 'One place later' }).click();
    await expect.poll(() => order(page)).toEqual(['jjk8', 'jjk10', 'jjk9']);
    await expect(card.getByRole('button', { name: 'One place later' })).toBeFocused();
    await card.getByRole('combobox', { name: 'Put it on' }).selectOption({ index: 2 });
    await card.getByRole('button', { name: 'Put it there' }).click();
    await expect(inBox(page)).toHaveCount(2);
    await expect(page.locator('[data-book="jjk9"]')).toHaveCount(1);
  });

  test('U8, B-025: with a book chosen and the box open, the page fits a 1280 by 720 window', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.locator('[data-book="ber2"]').focus();
    const fits = () => page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight && document.documentElement.scrollWidth <= window.innerWidth);
    expect(await fits()).toBe(true);
    await openBox(page);
    await thing(page, 'jjk9').click();
    expect(await fits()).toBe(true);
    const room = (await region(page).boundingBox())!;
    const box = (await panel(page).boundingBox())!;
    expect(box.x).toBeGreaterThan(room.x + room.width - 1); // beside the room, not under it
    const card = page.locator('.boxcard');
    const at = (await card.boundingBox())!;
    expect(at.y).toBeGreaterThanOrEqual(room.y); // over the room, not over the words above it
    expect(at.y + at.height).toBeLessThanOrEqual(room.y + room.height);
    expect(await card.evaluate((el) => el.scrollHeight <= el.clientHeight)).toBe(true); // all of it at once
    await page.screenshot({ path: test.info().outputPath('box-720.png') });
  });

  test('U8: at a narrow window the box goes under the room and nothing spills sideways', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 900 });
    await openBox(page);
    await thing(page, 'jjk9').click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.locator('.boxcard')).toBeInViewport({ ratio: 0.9 }); // by the thing pressed, not up at the room
    const card = (await page.locator('.boxcard').boundingBox())!;
    expect(card.x).toBeGreaterThanOrEqual(0);
    expect(card.x + card.width).toBeLessThanOrEqual(820);
    await page.screenshot({ path: test.info().outputPath('box-narrow.png') });
  });

  test('U5: with the page zoomed, the drawing still follows the pointer', async ({ page }) => {
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(page.locator('.zoom__value')).not.toHaveText('100 %');
    await openBox(page);
    await page.locator('[data-box="jjk9"]').scrollIntoViewIfNeeded(); // zoomed, the box shows fewer of them at once
    const to = { x: 120, y: 300 }; // left of the room, where the drawing is the carried thing itself
    await dragTo(page, '[data-box="jjk9"]', to);
    const ghost = (await page.locator('.dragghost').boundingBox())!;
    expect(Math.abs(ghost.x + ghost.width / 2 - to.x)).toBeLessThan(3);
    expect(Math.abs(ghost.y + ghost.height / 2 - to.y)).toBeLessThan(3);
    await page.keyboard.press('Escape');
    await page.mouse.up();
  });
});

test.describe('whole series, on the laptop', () => {
  const stack = (page: Page) => panel(page).locator('[data-stack]');

  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
    await open(page);
    await openBox(page);
    await panel(page).getByRole('button', { name: 'Whole series' }).click();
  });

  test('U9, U10: one drag takes the whole series onto the shelf, in order; one Ctrl Z puts it all back; the choice is remembered', async ({ page }, info) => {
    await expect(stack(page)).toHaveCount(1);
    await expect(stack(page)).toHaveAccessibleName('Jujutsu Kaisen, 3 volumes, in the box');
    await page.screenshot({ path: info.outputPath('series-box.png') });
    await dragTo(page, '[data-stack]', await emptyShelf(page));
    await expect(page.locator('.drag__outline')).toHaveCount(3);
    await expect(page.locator('.drag__carried .book__body')).toHaveCount(3);
    await expect(page.locator('.drag__carried .boxed__count')).toHaveText('3');
    const outline = await page.locator('.drag__outline').evaluateAll((all) => all.map((o) => (o as HTMLElement).style.left));
    await page.screenshot({ path: info.outputPath('series-drag.png') });
    await page.mouse.up();
    await expect(status(page)).toHaveText(/^All 3 of Jujutsu Kaisen are on: .*second shelf\.$/);
    const lefts = await Promise.all(WAITING.map((id) => page.locator(`[data-book="${id}"]`).evaluate((b) => (b as HTMLElement).style.left)));
    expect(lefts).toEqual(outline); // where the outline showed them, volume by volume
    expect(lefts.map(parseFloat)).toEqual(lefts.map(parseFloat).toSorted((a, b) => a - b));
    await expect(panel(page)).toContainText('Nothing is waiting.');
    await page.keyboard.press('Control+z');
    await expect(unpack(page)).toHaveText('Unpack 3');
    await expect(stack(page)).toHaveCount(1);
    await page.reload();
    await openLibrary(page);
    await openBox(page);
    await expect(stack(page)).toHaveCount(1);
  });

  test('U10: over the box, outside the room or with Esc, the series stays in the box', async ({ page }) => {
    // At the height of an empty shelf: the wall goes on behind the box, and nothing may land there unseen.
    const behind = { x: (await middle(page, '#box-title')).x + 60, y: (await emptyShelf(page)).y };
    for (const to of [behind, { x: 500, y: 40 }]) {
      await dragTo(page, '[data-stack]', to);
      await expect(page.locator('.dragghost .boxed__count')).toHaveText('3');
      await page.mouse.up();
      await expect(page.locator('.dragghost')).toHaveCount(0);
      await expect(status(page)).toHaveText('Nothing moved.');
      await expect(unpack(page)).toHaveText('Unpack 3');
    }
    await dragTo(page, '[data-stack]', await emptyShelf(page));
    await expect(page.locator('.drag__outline')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    await expect(page.locator('.drag')).toHaveCount(0);
    await expect(unpack(page)).toHaveText('Unpack 3');
    await expect(panel(page).getByRole('group', { name: 'Jujutsu Kaisen' })).toHaveCount(0); // no drag opens the card
  });

  test('U9, U8: by the keyboard alone, with no accessibility problems, 44 px controls and nothing cut off', async ({ page }, info) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await stack(page).focus();
    await page.keyboard.press('Enter');
    const card = panel(page).getByRole('group', { name: 'Jujutsu Kaisen' });
    await expect(card).toContainText('Volume 8 to 10');
    expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
    const small = await panel(page)
      .locator('button, select')
      .evaluateAll((all) => all.map((e) => ({ name: e.getAttribute('aria-label') ?? e.textContent, ...e.getBoundingClientRect().toJSON() })).filter((r) => r.width < 43.5 || r.height < 43.5));
    expect(small).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight)).toBe(true);
    await page.screenshot({ path: info.outputPath('series-card.png') });
    await card.getByRole('combobox', { name: 'Put them on' }).focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(unpack(page)).not.toHaveText('Unpack 3');
    await expect(status(page)).toHaveText(/of Jujutsu Kaisen are on: /);
  });
});

/** The first bookcase as a coffin, its books on the second shelf: the top shelf, the narrowest, is empty. */
const inCoffin = (p: RoomPart): RoomPart => {
  if (p.kind === 'bookcase') return p.x === 0 ? { ...p, shape: 'coffin' } : p;
  const at = p.at as { on: string } | undefined;
  return at ? { ...p, at: { ...at, on: at.on.replace(':s1', ':s2') } } : p;
};

test('B-046, B-047: a series held over either end of a coffin’s narrow top shelf stops, all of it, where the coffin is drawn to end', async ({ page, isMobile }, info) => {
  test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
  await open(page, inCoffin);
  await openBox(page);
  await panel(page).getByRole('button', { name: 'Whole series' }).click();
  const inside = page.locator('.room__case').first().locator('path').nth(3); // the coffin's back, as drawn
  for (const end of ['left', 'right'] as const) {
    await dragTo(page, '[data-stack]', { x: 600, y: 420 });
    /** Holds it just outside that end of the top shelf, and says where the outline is. */
    const where = async () => {
      const coffin = (await inside.boundingBox())!;
      const book = (await page.locator('[data-book="ber1"]').boundingBox())!;
      await page.mouse.move(coffin.x + coffin.width * (end === 'left' ? 0.18 : 0.82), book.y - book.height * 0.7, { steps: 3 });
      return inside.evaluate((back, end) => {
        const boxes = [...document.querySelectorAll('.drag__outline')].map((o) => o.getBoundingClientRect());
        if (boxes.length !== 3) return `${boxes.length} have a place`;
        const box = end === 'left' ? boxes[0]! : boxes[2]!;
        const path = back as SVGPathElement;
        const at = new DOMPoint(end === 'left' ? box.left : box.right, box.top).matrixTransform(path.getScreenCTM()!.inverse());
        const out = end === 'left' ? -1 : 1;
        // From 3 units (half a centimetre) inside its outer top corner, how far it is to the coffin's side.
        let far = 0;
        while (far < 300 && path.isPointInFill(new DOMPoint(at.x + out * (far - 3), at.y + 1))) far++;
        return far > 0 && far < 25 ? 'all three, beside the coffin’s side' : `${far} units from it`;
      }, end);
    };
    // Aimed again until the wall stands still: it walks while a thing is carried past the room's edge (M13).
    await expect.poll(where).toBe('all three, beside the coffin’s side');
    await page.screenshot({ path: info.outputPath(`coffin-${end}.png`) });
    await page.keyboard.press('Escape');
    await page.mouse.up();
  }
});

/** Only one book on the first bookcase's top shelf, lying flat on a shelf high enough to stand others on it; the rest of that shelf's books in the box. */
const lyingAlone = (parts: RoomPart[]): RoomPart[] => {
  const first = parts.find((p) => p.kind === 'bookcase')!.id;
  const on = (p: RoomPart) => (p.kind === 'place' ? (p.at as { on: string }).on : '');
  const top = on(parts.find((p) => on(p).startsWith(`${first}:`))!);
  const [keep, ...rest] = parts.filter((p) => on(p) === top);
  const rows = [190, 152, 152].map((height, i) => ({ id: `s${i + 1}`, height, thickness: 14 })); // room for a book standing on one lying
  return parts
    .filter((p) => !rest.includes(p))
    .map((p) => (p === keep ? { ...p, at: { ...(p.at as object), x: 60, pose: 'flat' } as RoomPart['at'] } : p.id === first ? { ...p, rows } : p));
};

test('B-048: a second and a third book stand beside the first on one lying book, as the outline shows', async ({ page, isMobile }, info) => {
  test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
  await open(page, undefined, lyingAlone);
  const lying = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.room [data-book]')].find((b) => b.offsetWidth > b.offsetHeight)!.dataset.book!);
  await openBox(page);
  const three = (await order(page)).slice(0, 3);
  const place = async () => (await page.locator(`.room [data-book="${lying}"]`).boundingBox())!;
  for (const [i, id] of three.entries()) {
    await page.locator(`[data-box="${id}"]`).hover(); // waits until it stands still: the box's books slide along after one is taken
    await dragTo(page, `[data-box="${id}"]`, { x: 480, y: 420 });
    let under = await place();
    // Aimed again until the wall stands still: it walks while a thing is carried near the room's edge (M13).
    await expect(async () => {
      const was = under.x;
      await page.mouse.move(under.x + 8 + i * 14, under.y - 40, { steps: 3 });
      await page.waitForTimeout(150);
      under = await place();
      expect(under.x).toBe(was);
    }).toPass();
    await expect(page.locator('.drag__outline')).toHaveCount(1);
    await page.screenshot({ path: info.outputPath(`beside-${i + 1}.png`) });
    await page.mouse.up();
    await expect(page.locator(`.room [data-book="${id}"]`)).toBeVisible();
  }
  // All at the same moment: the wall may have walked a little between one drop and the next (M13).
  const [under, ...boxes] = await page.evaluate((ids) => ids.map((id) => document.querySelector(`.room [data-book="${id}"]`)!.getBoundingClientRect().toJSON() as DOMRect), [lying, ...three]);
  for (const b of boxes) expect(Math.abs(b.bottom - under!.top)).toBeLessThan(1.5); // its foot on the lying book
  const [a, b, d] = boxes.toSorted((p, q) => p.x - q.x);
  for (const gap of [b!.left - a!.right, d!.left - b!.right]) expect(Math.abs(gap)).toBeLessThan(1); // touching, not over each other
  await page.reload();
  await openLibrary(page);
  for (const id of three) await expect(page.locator(`.room [data-book="${id}"]`)).toBeVisible(); // still there after closing the app
});

test.describe('by touch, on a laptop with a touch screen', () => {
  test.use({ hasTouch: true });

  test.beforeEach(async ({ page, isMobile }) => {
    test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
    await open(page);
    await openBox(page);
  });

  test('U5, M11: a finger that rests on a thing in the box picks it up; slid to the empty shelf, it lands there', async ({ page }) => {
    const touch = await finger(page);
    await touch.slide(await middle(page, '[data-box="jjk9"]'), await emptyShelf(page), { restMs: 450 });
    await expect(page.locator('.drag__outline')).toHaveCount(1);
    await touch.lift();
    await expect(status(page)).toHaveText('Moved.');
    await expect(page.locator('[data-book="jjk9"]')).toHaveAttribute('aria-label', /second shelf/);
  });

  test('U10, M11: a finger that rests on a series picks all of it up', async ({ page }) => {
    await panel(page).getByRole('button', { name: 'Whole series' }).click();
    const touch = await finger(page);
    await touch.slide(await middle(page, '[data-stack]'), await emptyShelf(page), { restMs: 450 });
    await expect(page.locator('.drag__outline')).toHaveCount(3);
    await touch.lift();
    await expect(status(page)).toHaveText(/^All 3 of Jujutsu Kaisen are on: /);
  });

  test('U8: a finger swiped up over the box scrolls it and moves nothing', async ({ page }) => {
    // Room to scroll, as with a box full of things.
    await panel(page).evaluate((el) => (el.querySelector('ul')!.style.marginBottom = '600px'));
    const from = await middle(page, '[data-box="jjk9"]');
    const touch = await finger(page);
    await touch.slide(from, { x: from.x, y: from.y - 120 }, { restMs: 0 });
    await touch.lift();
    await expect.poll(() => panel(page).evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await expect(page.locator('.drag__carried, .dragghost')).toHaveCount(0);
    expect(await order(page)).toEqual(WAITING);
  });
});
