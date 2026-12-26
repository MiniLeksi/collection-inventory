// Decorations dragged after they were put down, and figures and Pops as the owner wants them (spec DD7, FP1 to FP6), in
// the built app at laptop size, with a real mouse, a real finger and real pictures. The things and pictures are invented.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { finger } from './helpers/finger';
import { storePictures } from './helpers/pictures';
import { seedCollection, type SeedItem } from './helpers/seedCollection';

const THINGS: SeedItem[] = [
  { id: 'nue', type: 'Figure', names: ['Nue'], series: 'Jujutsu Kaisen', status: 'Owned', photos: ['tall'] },
  { id: 'hearse', type: 'Figure', names: ['Hearse'], series: 'Nosferatu', status: 'Owned', photos: ['wide'] },
  { id: 'gojo', type: 'Funko Pop', names: ['Satoru Gojo'], series: 'Jujutsu Kaisen', number: '1110', status: 'Owned', photos: ['box', 'loose'] },
  { id: 'pochita', type: 'Funko Pop', names: ['Pochita'], series: 'Chainsaw Man', number: '1677', status: 'Owned', photos: ['box', 'loose'] },
];

const thing = (page: Page, id: string) => page.locator(`[data-book="${id}"]`);
const deco = (page: Page) => page.locator('[data-deco]');
const status = (page: Page) => page.locator('.library [role="status"]');
const middle = async (page: Page, of: string) => {
  const r = (await page.locator(of).boundingBox())!;
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, top: r.y, w: r.width, h: r.height };
};

/** Whether the lowest drawn point of a thing's picture is on its shelf, and not above it. */
const onItsShelf = (page: Page, id: string) =>
  thing(page, id).evaluate((b) => {
    const img = b.querySelector('img')!;
    const { bottom } = b.getBoundingClientRect();
    const r = img.getBoundingClientRect();
    const drawn = getComputedStyle(img).objectFit === 'fill' ? r.height : Math.min(r.height, (r.width * img.naturalHeight) / img.naturalWidth);
    const low = getComputedStyle(img).objectPosition.endsWith('100%') ? r.bottom : r.bottom - (r.height - drawn) / 2;
    return Math.abs(bottom - low) < 0.5;
  });

async function openCrypt(page: Page) {
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByRole('button', { name: 'Door to the Crypt' }).click();
  await expect(page.getByRole('region', { name: 'The Crypt' })).toBeVisible();
}

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone never shows the rooms');
  await seedCollection(page, THINGS);
  await storePictures(page, { tall: [90, 160], wide: [220, 100], box: [461, 640], loose: [150, 190] });
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await openCrypt(page);
});

async function putDown(page: Page, name: string) {
  await page.getByRole('button', { name: 'Decorate' }).click();
  await page.getByRole('group', { name: 'Put on a shelf' }).getByRole('button', { name }).click();
  await expect(deco(page)).toHaveCount(1);
}

/** Drags with the mouse in small steps from the middle of one thing to a point. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 12 });
}

test('DD7: a decoration put down is dragged onto the box of a Pop, stays there after closing the app, and Ctrl Z takes it back', async ({ page }) => {
  // The Pop first onto the plinth, where nothing is above it.
  const plinth = await page.locator('.room__wall').evaluate((wall) => {
    const r = wall.getBoundingClientRect();
    const scale = r.width / (wall as HTMLElement).offsetWidth;
    return { x: r.left + 770 * scale, y: r.bottom - 230 * scale };
  });
  await drag(page, await middle(page, '[data-book="gojo"]'), plinth);
  await page.mouse.up();
  await expect(thing(page, 'gojo')).toHaveAccessibleName(/Plinth$/);
  await putDown(page, 'Crystal ball');
  const spot = () => deco(page).evaluate((b) => `${b.style.left} ${b.style.top}`); // in the room's own measure
  const was = await spot();
  const pop = await middle(page, '[data-book="gojo"]');
  const jar = await middle(page, '[data-deco]');
  await drag(page, jar, { x: pop.x, y: pop.top - jar.h / 2 - 2 });
  await expect(page.locator('.drag__carried svg.deco__art')).toBeVisible();
  await expect(page.locator('.drag__outline')).toBeVisible();
  if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/deco-dragging.png` });
  await page.mouse.up();
  await expect(status(page)).toHaveText('Moved.');
  await expect.poll(spot).not.toBe(was);
  const [now, box] = [await middle(page, '[data-deco]'), await middle(page, '[data-book="gojo"]')];
  expect(Math.abs(now.y + now.h / 2 - box.top)).toBeLessThan(2); // it stands on the box
  expect(Math.abs(now.x - box.x)).toBeLessThan(box.w / 2);
  await expect(page.getByRole('complementary', { name: 'Decorate' }).getByRole('heading', { name: 'Crystal ball' })).toBeVisible();
  const there = await spot();
  await page.reload();
  await openCrypt(page);
  await expect.poll(spot).toBe(there);
  await deco(page).focus();
  await page.keyboard.press('Control+z');
  await expect.poll(spot).toBe(was);
});

test('DD7: let go over the open unpacking box a decoration is put away and not packed; Undo brings it back where it was', async ({ page }) => {
  await putDown(page, 'Skull');
  const was = await deco(page).getAttribute('style');
  await page.getByRole('button', { name: 'Unpack 0' }).click();
  await expect(page.locator('.boxpanel')).toBeVisible();
  const box = await middle(page, '.boxpanel');
  await drag(page, await middle(page, '[data-deco]'), { x: box.x, y: box.y });
  await page.mouse.up();
  await expect(deco(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Unpack 0' })).toBeVisible();
  await expect(page.locator('[data-box]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(deco(page)).toHaveAttribute('style', was!);
});

test('DD7: a resting finger picks a decoration up and carries it along the shelf', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 720 }, hasTouch: true, serviceWorkers: 'block' });
  const page = await context.newPage();
  await seedCollection(page, THINGS);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await openCrypt(page);
  await putDown(page, 'Skull');
  const from = await middle(page, '[data-deco]');
  const left = await deco(page).evaluate((b) => parseFloat(b.style.left));
  const touch = await finger(page);
  await touch.slide(from, { x: from.x + 70, y: from.y }, { restMs: 500 });
  await expect(page.locator('.drag__carried svg.deco__art')).toBeVisible();
  await touch.lift();
  await expect(status(page)).toHaveText('Moved.');
  expect(await deco(page).evaluate((b) => parseFloat(b.style.left))).not.toBe(left);
  await context.close();
});

test('FP4, FP5: a Pop comes out of the unpacking box by dragging, and out of its own box by its panel; both stay so', async ({ page }) => {
  await thing(page, 'gojo').focus();
  await page.keyboard.press('Delete');
  await page.getByRole('button', { name: 'Put it in' }).click();
  await expect(thing(page, 'gojo')).toHaveCount(0);
  await page.getByRole('button', { name: 'Unpack 1' }).click();
  await expect(page.locator('[data-box="gojo"]')).toBeVisible();
  const other = await middle(page, '[data-book="pochita"]');
  await drag(page, await middle(page, '[data-box="gojo"]'), { x: other.x + other.w * 1.6, y: other.y });
  await page.mouse.up();
  await expect(thing(page, 'gojo')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Unpack 0' })).toBeVisible();

  await thing(page, 'gojo').focus();
  await page.keyboard.press('l');
  await expect(page.getByRole('heading', { name: /Satoru Gojo/, level: 2 })).toBeFocused();
  const boxed = await middle(page, '[data-book="gojo"]');
  await expect.poll(() => onItsShelf(page, 'gojo')).toBe(true);
  await page.getByRole('button', { name: 'Out of its box' }).click();
  await expect(status(page)).toHaveText('It is out of its box.');
  const loose = await middle(page, '[data-book="gojo"]');
  expect(loose.h / boxed.h).toBeCloseTo(60 / 86, 1);
  await expect.poll(() => onItsShelf(page, 'gojo')).toBe(true);
  expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
  if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/pop-out.png` });
  await page.reload();
  await openCrypt(page);
  expect((await middle(page, '[data-book="gojo"]')).h).toBeCloseTo(loose.h, 0);
});

test('FP2, FP3, FP6: a figure is made bigger with the slider, by keyboard too; its picture stands on the shelf', async ({ page }) => {
  for (const id of ['nue', 'hearse', 'pochita']) await expect.poll(() => onItsShelf(page, id)).toBe(true);
  await thing(page, 'hearse').focus();
  await page.keyboard.press('l');
  const slider = page.getByRole('slider', { name: 'Size' });
  await slider.focus();
  const before = await middle(page, '[data-book="hearse"]');
  await page.keyboard.press('ArrowRight');
  await expect(slider).toHaveValue('105');
  await slider.fill('200');
  await expect(status(page)).toHaveText(/Changed\./);
  const after = await middle(page, '[data-book="hearse"]');
  expect(after.w / before.w).toBeCloseTo(2, 1);
  expect(after.w / after.h).toBeCloseTo(2.2, 1); // its frame has the shape of its picture now
  await expect.poll(() => onItsShelf(page, 'hearse')).toBe(true);
  if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/figure-big.png` });
  await page.reload();
  await openCrypt(page);
  expect((await middle(page, '[data-book="hearse"]')).w).toBeCloseTo(after.w, 0);
});
