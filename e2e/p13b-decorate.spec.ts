// Decorating on screen (package P13b, spec DE10 and DE12) in the built app: hang a poster, drag it, open the app again,
// and the room is still accessible with the panel open. The collection is the invented sample one.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { seedCollection } from './helpers/seedCollection';

const books = (page: Page) => page.getByRole('region', { name: 'The Library' }).locator('[data-book]');
const panel = (page: Page) => page.getByRole('complementary', { name: 'Decorate' });
const poster = (page: Page) => page.getByRole('button', { name: /^Raven poster\. / });
const leftOf = (page: Page) => poster(page).evaluate((b) => parseFloat((b as HTMLElement).style.left));

async function openLibrary(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(books(page)).toHaveCount(24);
}

test('DE10, DE12: a poster is hung, dragged, and still there after the app is opened again', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
  await seedCollection(page);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await openLibrary(page);
  await page.getByRole('button', { name: 'Decorate' }).click();
  await panel(page).getByRole('button', { name: 'Raven poster' }).click();
  await expect(poster(page)).toHaveAttribute('aria-pressed', 'true');
  const violations = (await scanAxe(page, '.library')).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);
  expect(violations).toEqual([]);

  const before = await leftOf(page);
  const box = (await poster(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 40, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  // The drop is saved before the poster is drawn in its new place, so wait for that: reading at once found the old one.
  await expect.poll(() => leftOf(page)).toBeGreaterThan(before);
  const after = await leftOf(page);

  await page.reload();
  await openLibrary(page);
  await expect(poster(page)).toBeVisible();
  expect(await leftOf(page)).toBe(after);
});

test('HA4, HA5: Bats now sends a bat across; asked for less movement, nothing moves', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
  await seedCollection(page);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await openLibrary(page);
  await page.getByRole('button', { name: 'Decorate' }).click();
  await panel(page).getByRole('button', { name: 'Bats now' }).click();
  await expect(page.locator('[data-bat]').first()).toBeVisible();
  await expect(page.locator('.haunt__dust')).toBeVisible();

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await openLibrary(page);
  await page.getByRole('button', { name: 'Decorate' }).click();
  await expect(panel(page).getByRole('button', { name: 'Bats now' })).toHaveCount(0);
  await expect(page.locator('.haunt__dust')).toBeHidden();
});

test('DD1, DD2: a candle is put on a shelf, the panel stays accessible, and it is there after the app is opened again', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
  await seedCollection(page);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await openLibrary(page);
  await page.getByRole('button', { name: 'Decorate' }).click();
  await panel(page).getByRole('button', { name: 'Candle', exact: true }).click();
  const candle = page.getByRole('button', { name: /^Candle, .*Drag it, or press to change it$/ });
  await expect(candle).toHaveAttribute('aria-pressed', 'true');
  const violations = (await scanAxe(page, '.library')).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);
  expect(violations).toEqual([]);
  await page.reload();
  await openLibrary(page);
  await expect(candle).toBeVisible();
});

test('DP1, DP3, DP4, DP6: a picture file becomes a sticker and a poster, is kept after closing, and is still listed when taken down', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own pages; arranging is for the laptop');
  await seedCollection(page);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await openLibrary(page);
  await page.getByRole('button', { name: 'Decorate' }).click();
  // A sample picture of the prototype (the only pictures allowed in the repository), and a file that is not a picture.
  await page.getByLabel('Picture for a sticker').setInputFiles('prototypes/round-4/pictures/b1.webp');
  const sticker = page.getByRole('button', { name: /^Your sticker\. / });
  await expect(sticker.locator('img')).toBeVisible();
  await expect(sticker.locator('img')).toHaveJSProperty('complete', true);
  await page.getByLabel('Picture for the wall').setInputFiles('prototypes/round-4/pictures/cd.webp');
  const poster = page.getByRole('button', { name: /^Picture\. / });
  await expect(poster.locator('img')).toBeVisible();
  const violations = (await scanAxe(page, '.library')).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 120)).join(' | ')}`);
  expect(violations).toEqual([]);

  await page.getByLabel('Picture for the wall').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('not a picture') });
  await expect(panel(page).getByRole('alert')).toContainText("can't be read");

  await page.reload();
  await openLibrary(page);
  await expect(sticker.locator('img')).toBeVisible();
  await expect(poster.locator('img')).toBeVisible();
  await page.getByRole('button', { name: 'Decorate' }).click();
  await poster.click();
  await panel(page).getByRole('button', { name: 'Put it away' }).click();
  await expect(poster).toHaveCount(0);
  await expect(panel(page).getByRole('button', { name: 'Hang your poster 2' })).toBeVisible();
});
