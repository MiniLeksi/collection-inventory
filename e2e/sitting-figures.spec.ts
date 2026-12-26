// A figure that sits on the edge of its shelf (spec FP8 to FP10), in the built app at laptop size, with an invented
// picture cut out of its background: one leg hangs down under a wide lap.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { storePictures, storeSittingFigure } from './helpers/pictures';
import { seedCollection, type SeedItem } from './helpers/seedCollection';

const SEAT = 0.58; // the lap's lowest point, from the top of the picture
const THINGS: SeedItem[] = [
  { id: 'orlok', type: 'Figure', names: ['Count Orlok'], series: 'Nosferatu', status: 'Owned', photos: ['sits'] },
  { id: 'nue', type: 'Figure', names: ['Nue'], series: 'Jujutsu Kaisen', status: 'Owned', photos: ['tall'] },
  { id: 'gojo', type: 'Funko Pop', names: ['Satoru Gojo'], series: 'Jujutsu Kaisen', number: '1110', status: 'Owned', photos: ['box'] },
];

const thing = (page: Page, id: string) => page.locator(`[data-book="${id}"]`);
const status = (page: Page) => page.locator('.library [role="status"]');
const rectOf = (page: Page, id: string) =>
  thing(page, id).evaluate((b) => {
    const { left, top, bottom, width, height } = b.getBoundingClientRect();
    return { left, top, bottom, width, height };
  });
const picture = (name: string) => (process.env.PICTURES ? { path: `${process.env.PICTURES}/${name}.png` } : null);
async function shot(page: Page, name: string) {
  const to = picture(name);
  if (to) await page.screenshot(to);
}

async function openCrypt(page: Page) {
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await page.getByRole('button', { name: 'Door to the Crypt' }).click();
  await expect(page.getByRole('region', { name: 'The Crypt' })).toBeVisible();
}

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone never shows the rooms');
  await seedCollection(page, THINGS);
  await storePictures(page, { tall: [90, 160], box: [461, 640] });
  await storeSittingFigure(page, { name: 'sits', seat: SEAT });
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await openCrypt(page);
});

async function sitDown(page: Page) {
  await expect.poll(() => thing(page, 'orlok').locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(300);
  await thing(page, 'orlok').focus();
  await page.keyboard.press('l');
  await page.getByRole('button', { name: 'Sits on the edge' }).click();
  await expect(status(page)).toHaveText('It sits on the edge.');
}

/** Presses the middle of something at a point of the page and says which thing is there. */
const thingAt = (page: Page, at: { x: number; y: number }) => page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-book]')?.dataset.book, at);

test('FP8, FP9: a figure sits where its lap is, its leg in front of the shelf; it stays so, and one Undo takes it back', async ({ page }) => {
  const edge = (await rectOf(page, 'nue')).bottom; // the shelf both stand on
  const before = await rectOf(page, 'orlok');
  await shot(page, 'sit-before');
  await sitDown(page);
  const now = await rectOf(page, 'orlok');
  expect(now.height).toBeCloseTo(before.height, 0); // as large as it was
  expect((edge - now.top) / now.height).toBeCloseTo(SEAT, 1); // its lap is on the edge
  expect(now.bottom).toBeGreaterThan(edge + 10);
  expect(await thingAt(page, { x: now.left + now.width * 0.6, y: now.bottom - 6 })).toBe('orlok'); // its leg is in front
  const slider = page.getByRole('slider', { name: 'How far it hangs down' });
  expect(Math.abs(Number(await slider.inputValue()) - (1 - SEAT) * 100)).toBeLessThanOrEqual(3);
  await shot(page, 'sit-after');
  expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
  await slider.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await rectOf(page, 'orlok')).bottom).toBeGreaterThan(now.bottom);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(async () => (await rectOf(page, 'orlok')).bottom).toBeCloseTo(now.bottom, 0);
  await page.reload();
  await openCrypt(page);
  const [again, line] = [await rectOf(page, 'orlok'), (await rectOf(page, 'nue')).bottom];
  expect((line - again.top) / again.height).toBeCloseTo(SEAT, 1);
});

test('FP8, FP10: dragged it keeps sitting: on another shelf in front of what stands below, on a Pop’s box, and whole on the floor', async ({ page }) => {
  await sitDown(page);
  const drag = async (to: { x: number; y: number }) => {
    const r = await rectOf(page, 'orlok');
    await page.mouse.move(r.left + r.width / 2, r.top + r.height * 0.3);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 12 });
  };
  const pop = await rectOf(page, 'gojo');
  // The Pop goes to the plinth, and the figure onto its box.
  const wall = await page.locator('.room__wall').evaluate((w) => {
    const r = w.getBoundingClientRect();
    return { left: r.left, bottom: r.bottom, scale: r.width / (w as HTMLElement).offsetWidth };
  });
  const inRoom = (x: number, up: number) => ({ x: wall.left + x * wall.scale, y: wall.bottom - up * wall.scale });
  await page.mouse.move(pop.left + pop.width / 2, pop.top + pop.height / 2);
  await page.mouse.down();
  const plinth = inRoom(800, 260);
  await page.mouse.move(plinth.x, plinth.y, { steps: 12 });
  await page.mouse.up();
  await expect(thing(page, 'gojo')).toHaveAccessibleName(/Plinth$/);
  const box = await rectOf(page, 'gojo');
  await drag({ x: box.left + box.width / 2, y: box.top - 18 });
  await expect(page.locator('.drag__carried img')).toBeVisible();
  await shot(page, 'sit-dragging');
  await page.mouse.up();
  await expect(thing(page, 'orlok')).toHaveAccessibleName(/Plinth$/);
  const [figure, under] = [await rectOf(page, 'orlok'), await rectOf(page, 'gojo')];
  expect((under.top - figure.top) / figure.height).toBeCloseTo(SEAT, 1);
  await shot(page, 'sit-on-box');
  const select = page.getByRole('combobox', { name: 'Move it to' });
  await select.selectOption({ label: 'Floor' });
  await page.getByRole('button', { name: 'Move it', exact: true }).click();
  await expect(thing(page, 'orlok')).toHaveAccessibleName(/Floor$/);
  await expect(page.getByText('On the floor there is no edge to sit on, so it stands there.')).toBeVisible();
  await expect(thing(page, 'orlok')).not.toHaveClass(/book--sits/);
  await shot(page, 'sit-floor');
});
