// Coming closer to the rooms and stepping back (spec Z1 to Z6, B-044) in the built app at laptop size: the sidebar's
// buttons, Ctrl + and −, and the mouse wheel with Ctrl; looking round while close; the same in every room.
// The collection is the invented sample one.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { seedCollection } from './helpers/seedCollection';

const stage = (page: Page) => page.locator('.room');
const heightOf = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!.height;
const bookHeight = (page: Page) => heightOf(page, '[data-book]');
const zoomIn = (page: Page) => page.getByRole('button', { name: 'Zoom in' });
const appZoom = (page: Page) => page.evaluate(() => getComputedStyle(document.documentElement).zoom);
const percent = (page: Page) => page.locator('.sidebar .zoom__value').innerText();
const scrolled = (page: Page) => stage(page).evaluate((el) => ({ left: el.scrollLeft, top: el.scrollTop }));

async function open(page: Page, looks: object = {}) {
  await seedCollection(page);
  await page.evaluate((l) => {
    localStorage.setItem('shelf-rooms', 'on');
    localStorage.setItem('shelf-looks', JSON.stringify(l));
  }, looks);
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.locator('.room [data-book]')).toHaveCount(24);
}

/** The middle of a thing on the screen. */
async function middle(page: Page, selector: string) {
  const r = (await page.locator(selector).first().boundingBox())!;
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
}

/** One notch of the mouse wheel with a key held. */
async function notch(page: Page, key: 'Control' | 'Shift', dy: number) {
  await page.keyboard.down(key);
  await page.mouse.wheel(0, dy);
  await page.keyboard.up(key);
}

test.beforeEach(({ isMobile }) => {
  test.skip(isMobile, 'The rooms are on the laptop only');
});

for (const [width, height] of [[1280, 720], [1920, 950]] as const) {
  test(`Z1, Z2: at ${width} × ${height}, + makes the books bigger at every step and − smaller; the room and the buttons stay put`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    const [room, whole] = [(await stage(page).boundingBox())!, await bookHeight(page)];
    for (const by of [1.25, 1.5, 1.75, 2, 2.5, 3]) {
      await zoomIn(page).click();
      await expect.poll(async () => (await bookHeight(page)) / whole).toBeCloseTo(by, 1);
      expect(await stage(page).boundingBox()).toEqual(room);
    }
    await expect(zoomIn(page)).toBeDisabled();
    expect(await percent(page)).toBe('300 %');
    await page.keyboard.press('Control+0');
    await expect.poll(async () => (await bookHeight(page)) / whole).toBeCloseTo(1, 2);
    for (const by of [0.75, 0.5]) {
      await page.keyboard.press('Control+Minus');
      await expect.poll(async () => (await bookHeight(page)) / whole).toBeCloseTo(by, 1);
    }
    expect((await stage(page).boundingBox())!.y).toBe(room.y);
    expect(await appZoom(page)).toBe('1');
  });
}

test('Z3: Ctrl and the wheel come closer to what is under the mouse, not the browser’s own zoom', async ({ page }) => {
  await open(page);
  const book = '[data-book] >> nth=12';
  const at = await middle(page, book);
  const before = await bookHeight(page);
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < 4; i++) await notch(page, 'Control', -100);
  await expect.poll(async () => (await bookHeight(page)) / before).toBeGreaterThan(2);
  const now = await middle(page, book);
  expect(Math.abs(now.x - at.x)).toBeLessThan(4);
  expect(Math.abs(now.y - at.y)).toBeLessThan(4);
  expect(await page.evaluate(() => window.devicePixelRatio)).toBe(1);
});

test('Z3: Ctrl + keeps the middle of the view, or the book that has the focus, in its place', async ({ page }) => {
  await open(page);
  const book = page.locator('[data-book]').nth(8);
  await book.focus();
  const at = await middle(page, '[data-book] >> nth=8');
  await page.keyboard.press('Control+Equal');
  await page.keyboard.press('Control+Equal');
  await expect.poll(() => percent(page)).toBe('150 %');
  const now = await middle(page, '[data-book] >> nth=8');
  expect(Math.abs(now.x - at.x)).toBeLessThan(4);
  expect(Math.abs(now.y - at.y)).toBeLessThan(4);
  await page.keyboard.press('Control+0');
  await expect.poll(async () => (await scrolled(page)).top).toBe(0);
});

test('Z4: close by, the wheel walks along, Shift and the wheel go down, and the bare wall can be dragged both ways', async ({ page }) => {
  await open(page);
  await page.keyboard.press('Control+0');
  for (let i = 0; i < 4; i++) await page.keyboard.press('Control+Equal');
  await expect.poll(() => percent(page)).toBe('200 %');
  await stage(page).evaluate((el) => el.scrollTo(0, 0));
  const r = (await stage(page).boundingBox())!;
  const mid = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  await page.mouse.move(mid.x, mid.y);
  await page.mouse.wheel(0, 200);
  await expect.poll(async () => (await scrolled(page)).left).toBe(200);
  await notch(page, 'Shift', 150);
  await expect.poll(async () => (await scrolled(page)).top).toBe(150);
  expect((await scrolled(page)).left).toBe(200);

  // The wall above the first bookcase's books is bare: dragged, it goes along with the mouse.
  await stage(page).evaluate((el) => el.scrollTo(200, 100));
  const bare = await page.evaluate(({ x, y, w, h }) => {
    for (let i = 20; i < w - 20; i += 15) for (let j = 20; j < h - 30; j += 15) if (!document.elementFromPoint(x + i, y + j)?.closest('button')) return { x: x + i, y: y + j };
    return null;
  }, { x: r.x, y: r.y, w: r.width, h: r.height });
  await page.mouse.move(bare!.x, bare!.y);
  await page.mouse.down();
  await page.mouse.move(bare!.x - 60, bare!.y - 40, { steps: 5 });
  await page.mouse.up();
  expect(await scrolled(page)).toEqual({ left: 260, top: 140 });
  await page.mouse.move(bare!.x, bare!.y);
  expect(await scrolled(page)).toEqual({ left: 260, top: 140 });
});

test('Z4: close by, a book carried to the bottom edge takes the view down, and it can be put on a lower shelf', async ({ page }) => {
  await open(page);
  const id = (await page.locator('[data-book]').first().getAttribute('data-book'))!;
  await page.locator('[data-book]').first().focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('Control+Equal');
  await expect.poll(() => percent(page)).toBe('200 %');
  const [r, from] = [(await stage(page).boundingBox())!, await middle(page, `[data-book="${id}"]`)];
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(r.x + 200, r.y + r.height - 25, { steps: 10 });
  const end = await stage(page).evaluate((el) => el.scrollHeight - el.clientHeight);
  await expect.poll(async () => (await scrolled(page)).top).toBeGreaterThan(end - 2);
  await page.mouse.move(r.x + 200, r.y + r.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator(`[data-book="${id}"]`)).toHaveAttribute('aria-label', /(third|bottom|lowest|fourth) shelf/);
});

test('Z5: how close is remembered, for every room, and is apart from the app’s own zoom', async ({ page }) => {
  await open(page);
  await zoomIn(page).click();
  await zoomIn(page).click();
  expect(await percent(page)).toBe('150 %');
  await page.getByRole('button', { name: 'Settings' }).first().click();
  expect(await percent(page)).toBe('100 %');
  await page.keyboard.press('Control+Equal');
  expect(await appZoom(page)).toBe('1.1');
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  expect(await percent(page)).toBe('150 %');
  expect(await appZoom(page)).toBe('1.1');
  await page.getByRole('button', { name: 'The Crypt', exact: true }).click();
  await expect(page.getByRole('region', { name: 'The Crypt' })).toBeVisible();
  expect(await percent(page)).toBe('150 %');
});

test('Z5: with the app’s own zoom on, a poster still goes where it is dragged', async ({ page }) => {
  await open(page, { zoom: 1.5 });
  await page.getByRole('button', { name: 'Decorate' }).click();
  await page.getByRole('button', { name: /raven/i }).first().click();
  const hung = page.locator('.room [data-hang]').first();
  await hung.scrollIntoViewIfNeeded();
  const from = await middle(page, '.room [data-hang]');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 60, from.y + 20, { steps: 6 });
  const held = await middle(page, '.room [data-hang]');
  await page.mouse.up();
  expect(Math.abs(held.x - from.x - 60)).toBeLessThan(3);
  expect(Math.abs(held.y - from.y - 20)).toBeLessThan(3);
});

test('Z6: in the Choir and the Summoning too, + makes things bigger; the room stays put', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'The Choir' }).click();
  await expect(page.locator('[data-cd]').first()).toBeVisible();
  const choir = page.locator('.choir__stage');
  const [size, face] = [await choir.boundingBox(), await heightOf(page, '.choir__pole')];
  await zoomIn(page).click();
  await zoomIn(page).click();
  await expect.poll(async () => (await heightOf(page, '.choir__pole')) / face).toBeCloseTo(1.5, 1);
  expect(await choir.boundingBox()).toEqual(size);
  // The two in front are still in the middle, and a case still opens there, with its buttons on the stage.
  const pole = await middle(page, '.choir__pole');
  expect(Math.abs(pole.x - (size!.x + size!.width / 2))).toBeLessThan(12);
  await page.locator('[data-cd]').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.parts')).toHaveAttribute('data-apart', 'true');
  const card = (await page.locator('.choir__card').boundingBox())!;
  expect(card.y + card.height).toBeLessThanOrEqual(size!.y + size!.height);
  expect((await scanAxe(page)).violations).toEqual([]);
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'The Summoning' }).click();
  await page.getByLabel('Call a name').fill('berserk');
  await expect(page.locator('[data-summoned]').first()).toBeVisible();
  const close = await heightOf(page, '[data-summoned]');
  await page.keyboard.press('Control+0');
  await expect.poll(async () => close / (await heightOf(page, '[data-summoned]'))).toBeCloseTo(1.5, 1);
});

test('Z6: coming into the Choir close by, the wheel is in the middle; from afar the Library’s floor goes on to the edge', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 950 });
  await open(page);
  for (let i = 0; i < 4; i++) await page.keyboard.press('Control+Equal');
  await page.getByRole('button', { name: 'The Choir' }).click();
  const box = async (s: string) => (await page.locator(s).first().boundingBox())!;
  await expect(page.locator('.choir__pole')).toBeVisible();
  const choir = await box('.choir__stage');
  await expect.poll(async () => Math.abs((await middle(page, '.choir__pole')).x - (choir.x + choir.width / 2))).toBeLessThan(12);
  await page.getByRole('button', { name: 'The Library', exact: true }).click();
  await page.keyboard.press('Control+0');
  await page.keyboard.press('Control+Minus');
  await page.keyboard.press('Control+Minus');
  await expect.poll(() => percent(page)).toBe('50 %');
  const [room, floor] = [await box('.room'), await box('.room__floor')];
  expect(floor.x + floor.width).toBeGreaterThanOrEqual(room.x + room.width);
  expect((await box('.room__size')).width).toBeGreaterThanOrEqual(room.width - 1);
});

test('Z2: axe finds nothing on the Library, close by and from afar', async ({ page }) => {
  await open(page);
  for (const zoom of ['3', '0.5']) {
    await page.evaluate((z) => localStorage.setItem('shelf-room-zoom', z), zoom);
    await page.reload();
    await page.getByRole('button', { name: 'Library', exact: true }).click();
    await expect(page.locator('.room [data-book]')).toHaveCount(24);
    expect((await scanAxe(page)).violations).toEqual([]);
  }
});
