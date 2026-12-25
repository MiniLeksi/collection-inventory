// The buttons above the room (spec AB1 to AB5, request 125) in a real browser: one line, a list that lies over the room
// and is not cut off by the window, and a page that still fits. What each button does is in the unit tests.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { sampleCollection, seedCollection } from './helpers/seedCollection';

const { PICTURES } = process.env;
const picture = async (page: Page, name: string) => void (PICTURES && (await page.screenshot({ path: `${PICTURES}/${name}.png` })));
const thisBook = (page: Page) => page.getByRole('button', { name: 'This book', exact: true });
const list = (page: Page) => page.locator('.this__list');
const room = (page: Page) => page.getByRole('region', { name: 'The Library' });

async function open(page: Page, theme?: string): Promise<void> {
  await seedCollection(page, sampleCollection());
  await page.evaluate((theme) => {
    localStorage.setItem('shelf-rooms', 'on');
    if (theme) localStorage.setItem('shelf-looks', JSON.stringify({ theme }));
  }, theme);
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.locator('[data-book]').first()).toBeVisible();
}

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

/** The middles of these, from the top of the page: one number when they are one line. */
const lines = async (page: Page, what: string) => {
  const middles = await page.locator(what).evaluateAll((els) => els.map((e) => (e.getBoundingClientRect().top + e.getBoundingClientRect().bottom) / 2));
  return { count: middles.length, one: Math.max(...middles) - Math.min(...middles) < 2 };
};

for (const theme of ['clean-shelf', 'gothic', 'pop-arcade'])
  test(`AB5: in the ${theme} theme, on a 1820 pixel window the words stand beside the buttons, and the longest thing said moves nothing`, async ({ page }) => {
    await page.setViewportSize({ width: 1820, height: 950 });
    await open(page, theme);
    expect(await lines(page, '.library__top > p, .tools button')).toEqual({ count: 8, one: true });
    const top = async () => (await room(page).boundingBox())!.y;
    const before = await top();
    for (const width of [1820, 1280]) {
      await page.setViewportSize({ width, height: 950 });
      const at = width === 1820 ? before : await top();
      const status = page.locator('.library [role="status"]');
      await status.evaluate((el) => (el.textContent = 'Another device has changed this since, so undo cannot go further back.'));
      expect(await top(), `${width}`).toBe(at);
      await status.evaluate((el) => (el.textContent = ''));
    }
    await picture(page, `wide-${theme}`);
  });

test('AB1, AB5: at 1280 by 720 all seven buttons are one line, and the page fits the window', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  expect(await lines(page, '.tools button')).toEqual({ count: 7, one: true });
  for (const box of await page.locator('.tools button').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))) {
    expect(box.height).toBeGreaterThanOrEqual(43.9);
    expect(box.width).toBeGreaterThanOrEqual(43.9);
  }
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
  // The room starts one line of buttons higher than it did, and is as much higher itself.
  expect((await room(page).boundingBox())!.height).toBeGreaterThanOrEqual(440);
  await page.locator('[data-book]').nth(1).focus();
  await picture(page, 'one-line');
});

for (const [width, height] of [[1280, 720], [1000, 700], [820, 900]] as const)
  test(`AB2: at ${width} by ${height} every button of the list can be pressed: nothing of the room lies over it, and the window does not cut it off`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    await page.locator('[data-book]').nth(1).focus();
    await thisBook(page).click();
    const hidden = await list(page).locator('button').evaluateAll((els) =>
      els.filter((e) => {
        const r = e.getBoundingClientRect();
        return [[r.left + 14, r.top + 2], [r.right - 14, r.bottom - 2]].some(([x, y]) => !e.contains(document.elementFromPoint(x!, y!)));
      }).map((e) => e.textContent),
    );
    expect(await list(page).locator('button').count()).toBe(6);
    expect(hidden).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await picture(page, `list-${width}`);
  });

test('AB3: Move right leaves the list open, a press in the room closes it, and the keyboard goes through it in order', async ({ page }) => {
  await open(page);
  const last = page.locator('[data-book]').nth(2);
  await last.focus();
  await thisBook(page).focus();
  await page.keyboard.press('Enter');
  for (const name of ['Change its look', 'Move left', 'Move right']) {
    await page.keyboard.press('Tab');
    await expect(list(page).getByRole('button', { name })).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(page.locator('.library [role="status"]')).not.toBeEmpty();
  await expect(list(page)).toBeVisible();
  await page.locator('.room').click({ position: { x: 8, y: 8 } });
  await expect(list(page)).toHaveCount(0);
});

for (const theme of ['clean-shelf', 'gothic', 'pop-arcade', 'sakura', 'vinyl', 'midnight', 'nightshade'])
  test(`AB2: in the ${theme} theme the line and the open list read, and axe finds nothing`, async ({ page }) => {
    await open(page, theme);
    await page.locator('[data-book]').nth(1).focus();
    await thisBook(page).click();
    expect((await scanAxe(page, '.library__top')).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 100)).join(' | ')}`)).toEqual([]);
    await picture(page, `theme-${theme}`);
  });
