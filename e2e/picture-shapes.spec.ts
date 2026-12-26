// The shape of a picture on the collection's pages (spec F18, B-053), in the built app at laptop size and on the phone:
// a CD's is square, a figure's and a Pop's is seen whole, a book's fills its tall card. The things and their pictures
// are invented: plain coloured pictures, a very tall one and a wide one.
import { expect, test, type Page } from '@playwright/test';
import { storePictures } from './helpers/pictures';
import { seedCollection, type SeedItem } from './helpers/seedCollection';

const THINGS: SeedItem[] = [
  { id: 'cd', type: 'CD', names: ['Join Me'], creator: 'HIM', status: 'Owned', photos: ['square', 'wide'] },
  { id: 'plain', type: 'CD', names: ['Venus Doom'], creator: 'HIM', status: 'Owned' },
  { id: 'tall', type: 'Figure', names: ['Nue'], series: 'Jujutsu Kaisen', status: 'Owned', photos: ['tall'] },
  { id: 'wide', type: 'Figure', names: ['Hearse'], series: 'Nosferatu', status: 'Owned', photos: ['wide'] },
  { id: 'pop', type: 'Funko Pop', names: ['Pochita'], series: 'Chainsaw Man', status: 'Owned', photos: ['box', 'wide'] },
  { id: 'book', type: 'Manga', names: ['Berserk'], volume: 1, status: 'Owned', photos: ['tall'] },
];

/** The picture of a thing as it is drawn: width by height of its frame, and how the picture fills it. */
const drawn = (page: Page, of: string) =>
  page.locator(of).evaluate((el) => {
    const { width, height } = el.getBoundingClientRect();
    return { ratio: +(width / height).toFixed(2), fit: getComputedStyle(el).objectFit, read: el instanceof HTMLImageElement && el.naturalWidth > 0 };
  });

test.beforeEach(async ({ page }) => {
  await seedCollection(page, THINGS);
  await storePictures(page, { square: [120, 120], tall: [60, 240], wide: [240, 80], box: [92, 128] });
  await page.reload();
});

test('F18: on the laptop a CD is square, a figure and a Pop are whole, in the list and in the details', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone has its own pages');
  const card = (name: RegExp) => page.getByRole('list', { name: 'Your items' }).getByRole('button', { name });
  const shown = async (name: RegExp) => {
    await expect(card(name).locator('.cover')).toBeVisible();
    await card(name).evaluate((el) => el.setAttribute('data-now', ''));
    if (!/Venus/.test(String(name))) await expect(card(name).locator('img.cover')).toBeVisible();
    const found = await drawn(page, '[data-now] .cover');
    await card(name).evaluate((el) => el.removeAttribute('data-now'));
    return found;
  };
  expect(await shown(/Join Me/)).toEqual({ ratio: 1, fit: 'cover', read: true });
  expect((await shown(/Venus Doom/)).ratio).toBe(1); // drawn: it has no picture
  expect(await shown(/Nue/)).toEqual({ ratio: 0.75, fit: 'contain', read: true });
  expect(await shown(/Hearse/)).toEqual({ ratio: 0.75, fit: 'contain', read: true });
  expect(await shown(/Pochita/)).toEqual({ ratio: 0.75, fit: 'contain', read: true });
  expect(await shown(/Berserk/)).toEqual({ ratio: 0.75, fit: 'cover', read: true });
  if (process.env.PICTURES) await page.screenshot({ path: `${process.env.PICTURES}/pages-shapes.png` });
  await card(/Pochita/).click();
  await expect(page.locator('.sheet img.cover')).toBeVisible();
  expect(await drawn(page, '.sheet .cover')).toMatchObject({ fit: 'contain' });
  await expect(page.locator('.strip img.thumb')).toBeVisible();
  expect(await drawn(page, '.strip .thumb')).toMatchObject({ fit: 'contain' });
  await page.getByRole('button', { name: 'Close details' }).click();
  await card(/Join Me/).click();
  await expect(page.locator('.sheet img.cover')).toBeVisible();
  expect((await drawn(page, '.sheet .cover')).ratio).toBe(1);
});

test('F18: on the phone a figure and a Pop are whole, a CD is square', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The laptop has its own pages');
  const tabs = page.getByRole('navigation', { name: 'Pages' });
  const row = async (tab: string, name: string) => {
    await tabs.getByRole('button', { name: tab, exact: true }).click();
    const picture = page.locator('.ph-row', { hasText: name }).locator('img');
    await expect(picture).toBeVisible();
    await picture.evaluate((el) => el.setAttribute('data-now', ''));
    const found = await drawn(page, '[data-now]');
    await picture.evaluate((el) => el.removeAttribute('data-now'));
    return found;
  };
  expect(await row('Figures', 'Hearse')).toMatchObject({ fit: 'contain', read: true });
  expect(await row('Figures', 'Pochita')).toMatchObject({ fit: 'contain', read: true });
  expect(await row('CDs', 'Join Me')).toMatchObject({ ratio: 1, read: true });
  expect(await row('Books', 'Berserk')).toMatchObject({ fit: 'cover', read: true });
  await tabs.getByRole('button', { name: 'Figures', exact: true }).click();
  await page.locator('.ph-row', { hasText: 'Hearse' }).click();
  await expect(page.locator('.ph-item img')).toBeVisible();
  expect(await drawn(page, '.ph-item img')).toMatchObject({ fit: 'contain' });
});
