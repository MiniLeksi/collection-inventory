// Glass and stone bookcases in the built app (spec W15 and W16): the closed doors of a glass cabinet never catch a press,
// they swing open for the figure chosen and while something is carried, and close again. The collection is invented.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { sampleCollection, seedCollection } from './helpers/seedCollection';

const crypt = (page: Page) => page.getByRole('region', { name: 'The Crypt' });

/** A few figures and Pops more than the sample has, so that the cabinets have something in them. */
const FIGURES = Array.from({ length: 8 }, (_, i) => ({ id: `fig${i}`, type: i % 2 ? ('Funko Pop' as const) : ('Figure' as const), names: [`Guard ${i + 1}`], status: 'Owned' as const, createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z' }));

async function openCrypt(page: Page) {
  await seedCollection(page, [...sampleCollection(), ...FIGURES]);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByRole('button', { name: 'The Crypt', exact: true }).click();
  await expect(crypt(page)).toBeVisible();
}

/** How wide the left door of the first cabinet looks: its full width when closed, a sliver when it stands open. */
const door = (page: Page) => page.locator('[data-doors="k0"] .doors__pane').first().evaluate((d) => d.getBoundingClientRect().width / (d as HTMLElement).offsetWidth);
const closed = async (page: Page) => {
  const wall = await page.locator('.room__case').first().evaluate((c) => c.getBoundingClientRect().width / (c as HTMLElement).offsetWidth);
  return Math.abs((await door(page)) - wall) < 0.02;
};

test('W16 a figure behind closed glass doors is pressed through them, and the doors open for it', async ({ page, isMobile }, info) => {
  test.skip(isMobile, 'The phone has its own pages');
  await openCrypt(page);
  const figure = crypt(page).locator('[data-book]').first();
  await expect(figure).toBeVisible();
  await expect.poll(() => closed(page)).toBe(true);
  await page.screenshot({ path: info.outputPath('closed.png') });
  const at = (await figure.boundingBox())!;
  const middle = { x: at.x + at.width / 2, y: at.y + at.height / 2 };
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-book]') !== null, middle)).toBe(true);
  await page.mouse.click(middle.x, middle.y);
  await expect.poll(() => closed(page)).toBe(false);
  await page.waitForTimeout(700); // the swing
  await page.screenshot({ path: info.outputPath('open.png') });
});

test('W16 the doors stand open while the unpacking box is, and close with it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own pages');
  await openCrypt(page);
  await expect.poll(() => closed(page)).toBe(true);
  await page.locator('[data-unpack]').click();
  await expect.poll(() => closed(page)).toBe(false);
  await page.locator('[data-unpack]').click();
  await expect.poll(() => closed(page)).toBe(true);
});

test('W16 a computer that asks for less movement opens the doors at once; axe finds nothing', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own pages');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openCrypt(page);
  expect(await page.locator('.doors__pane').first().evaluate((d) => getComputedStyle(d).transitionDuration)).toMatch(/^0(\.0+1)?s$/);
  await scanAxe(page);
});
