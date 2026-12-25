// Moving several things together (spec MT1 to MT8) in the built app at laptop size: chosen with the button, with Ctrl
// and with a finger, dragged as one, onto a lying book, out of the box, through the door, and that the bar fits. The
// collection is the invented sample one.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { finger } from './helpers/finger';
import { savedRoom } from './helpers/manyBooks';
import { sampleCollection, seedCollection } from './helpers/seedCollection';

const PICTURES = process.env.PICTURES;
const byId = (page: Page, id: string) => page.locator(`[data-book="${id}"]`);
const status = (page: Page) => page.locator('.library [role="status"]');
const several = (page: Page) => page.getByRole('button', { name: 'Select several' });
const bar = (page: Page) => page.locator('.arrange');
const picture = async (page: Page, name: string) => void (PICTURES && (await page.screenshot({ path: `${PICTURES}/${name}.png` })));
const inApp = (page: Page) => page.locator('[data-book]');

/** The sample collection in a saved Library; three volumes left out of it wait in the box. */
const WAITING = ['jjk8', 'jjk9', 'jjk10'];

async function open(page: Page) {
  const all = sampleCollection();
  await seedCollection(page, all);
  await page.evaluate(
    async (parts) => {
      const db = await new Promise<IDBDatabase>((resolve) => {
        const r = indexedDB.open('collection-inventory');
        r.onsuccess = () => resolve(r.result);
      });
      const tx = db.transaction('roomParts', 'readwrite');
      for (const p of parts) tx.objectStore('roomParts').put(p);
      await new Promise((resolve) => (tx.oncomplete = resolve));
      db.close();
      localStorage.setItem('shelf-rooms', 'on');
    },
    savedRoom(all.filter((i) => !WAITING.includes(i.id))),
  );
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(several(page)).toBeVisible();
}

const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;
const left = (page: Page, id: string) => byId(page, id).evaluate((b) => parseFloat(b.style.left));
const label = (page: Page, id: string) => byId(page, id).getAttribute('aria-label');

/** A point on the empty second shelf of the first bookcase. */
async function emptyShelf(page: Page) {
  const top = await box(page, '[data-book="ber1"]');
  return { x: top.x + top.width / 2 + 40, y: top.y + top.height * 1.7 };
}

async function dragTo(page: Page, selector: string, to: { x: number; y: number }) {
  const r = await box(page, selector);
  await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 15 });
}

const failed: string[] = [];
test.beforeEach(async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
  failed.length = 0;
  page.on('pageerror', (e) => failed.push(e.message));
  await open(page);
});
test.afterEach(() => expect(failed).toEqual([]));

test('MT1 to MT3, MT7: chosen with the button, dragged by one, all land side by side where shown, saved; one Undo', async ({ page }) => {
  await several(page).click();
  const ids = ['ber1', 'ber3', 'ber4'];
  for (const id of ids) await byId(page, id).click();
  await expect(bar(page)).toContainText('3 chosen');
  await expect(page.getByRole('complementary', { name: 'Item details' })).toHaveCount(0);
  expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
  await picture(page, 'several-chosen');
  const before = await Promise.all(ids.map((id) => label(page, id)));
  await dragTo(page, '[data-book="ber3"]', await emptyShelf(page));
  await expect(page.locator('.drag__outline')).toHaveCount(3);
  await picture(page, 'several-carried');
  await page.mouse.up();
  await expect(status(page)).toContainText('All 3 are on:');
  for (const id of ids) expect(await label(page, id)).toContain('second shelf');
  const xs = await Promise.all(ids.map((id) => left(page, id)));
  expect(xs).toEqual(xs.toSorted((a, b) => a - b));
  await expect(page.locator('.drag')).toHaveCount(0);
  await expect(page.locator('.book--picked')).toHaveCount(0);
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  for (const id of ids) await expect(byId(page, id)).toHaveAttribute('aria-label', /second shelf/);
  await page.keyboard.press('Control+z');
  for (const [i, id] of ids.entries()) await expect(byId(page, id)).toHaveAttribute('aria-label', before[i]!);
});

test('MT1: Ctrl and a press, then Shift and a press for all up to there; Esc ends it; a plain press opens a book as before', async ({ page }) => {
  await byId(page, 'ber1').click({ modifiers: ['Control'] });
  await byId(page, 'ber4').click({ modifiers: ['Shift'] });
  await expect(page.locator('.book--picked')).toHaveCount(4);
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('');
  await page.keyboard.press('Escape');
  await expect(page.locator('.book--picked')).toHaveCount(0);
  await byId(page, 'ber2').click();
  await expect(page.getByRole('complementary', { name: 'Item details' })).toBeVisible();
});

test('MT3: with some out of the box, all together onto the shelf', async ({ page }) => {
  await page.locator('[data-unpack]').click();
  const oneByOne = page.getByRole('button', { name: 'One by one' });
  if (await oneByOne.count()) await oneByOne.click();
  await byId(page, 'ber2').click({ modifiers: ['Control'] });
  for (const id of WAITING) await page.locator(`[data-box="${id}"]`).click({ modifiers: ['Control'] });
  await expect(bar(page)).toContainText('4 chosen');
  await expect(page.locator('.boxcard')).toHaveCount(0);
  await dragTo(page, '[data-box="jjk9"]', await emptyShelf(page));
  await expect(page.locator('.drag__outline')).toHaveCount(4);
  await picture(page, 'several-from-box');
  await page.mouse.up();
  await expect(status(page)).toContainText('All 4 are on:');
  for (const id of ['ber2', ...WAITING]) await expect(byId(page, id)).toHaveAttribute('aria-label', /second shelf/);
});

test('MT6: dragged onto the open box, all go in at that place', async ({ page }) => {
  await page.locator('[data-unpack]').click();
  const oneByOne = page.getByRole('button', { name: 'One by one' });
  if (await oneByOne.count()) await oneByOne.click();
  for (const id of ['ber1', 'ber2']) await byId(page, id).click({ modifiers: ['Control'] });
  const at = await box(page, '[data-box="jjk9"]');
  await dragTo(page, '[data-book="ber1"]', { x: at.x + at.width / 2, y: at.y + at.height / 2 });
  await page.mouse.up();
  await expect.poll(() => page.locator('[data-box]').evaluateAll((all) => all.map((b) => (b as HTMLElement).dataset.box))).toEqual(['jjk8', 'ber1', 'ber2', 'jjk9', 'jjk10']);
});

test('MT1, M11: with a finger: Select several, a tap on each, then hold one and carry all', async ({ page }) => {
  await several(page).click();
  for (const id of ['ber1', 'ber2']) await byId(page, id).click();
  const from = await box(page, '[data-book="ber2"]');
  const f = await finger(page);
  await f.slide({ x: from.x + from.width / 2, y: from.y + from.height / 2 }, await emptyShelf(page), { restMs: 450 });
  await expect(page.locator('.drag__outline')).toHaveCount(2);
  await f.lift();
  await expect(status(page)).toContainText('Both are on:');
});

test('MT2 and MT8: the bar fits a 1280 by 720 window and does not move the room; through the door they are still chosen', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const top = () => page.locator('.library__body').evaluate((el) => el.getBoundingClientRect().top);
  await inApp(page).first().focus();
  const was = await top();
  await several(page).click();
  await byId(page, 'ber2').click();
  await byId(page, 'ber3').click();
  await picture(page, 'several-1280');
  expect(await top()).toBe(was);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  await bar(page).getByRole('button', { name: / chosen$/ }).click();
  await bar(page).getByRole('button', { name: 'Take to the Crypt' }).click();
  await page.getByRole('button', { name: 'Put them in' }).click();
  await expect(page.getByRole('group', { name: 'Arrange the Crypt' })).toContainText('chosen');
});
