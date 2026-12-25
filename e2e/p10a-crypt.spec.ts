// The Crypt (package P10a, spec CR1 to CR4) in the built app at laptop size: the door, the figures and Pops standing in
// the first Crypt, a figure moved with the keys staying moved after closing the app, and nothing written by walking.
// The collection is the invented sample one: a figure and a Pop owned, another Pop only wished for.
import { expect, test, type Page } from '@playwright/test';
import { scanAxe } from './helpers/axe';
import { seedCollection } from './helpers/seedCollection';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

const region = (page: Page, name: string) => page.getByRole('region', { name });
const things = (page: Page, name: string) => region(page, name).locator('[data-book]');
const status = (page: Page) => page.locator('.library [role="status"]');
const xOf = (page: Page, id: string) => page.locator(`[data-book="${id}"]`).evaluate((b) => parseFloat((b as HTMLElement).style.left));
const stored = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const r = indexedDB.open('collection-inventory');
        r.onsuccess = () => {
          const tx = r.result.transaction(['roomParts', 'changes']);
          const [a, b] = [tx.objectStore('roomParts').count(), tx.objectStore('changes').count()];
          tx.oncomplete = () => resolve(a.result + b.result);
        };
      }),
  );

async function openLibrary(page: Page) {
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(region(page, 'The Library')).toBeVisible();
}

async function walkToCrypt(page: Page) {
  await page.getByRole('button', { name: 'Door to the Crypt' }).click();
  await expect(region(page, 'The Crypt')).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  await seedCollection(page);
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await openLibrary(page);
});

test('CR1, CR2, CR3: the door walks to the Crypt, where the figure and the Pop I own stand and the wished one does not; the door walks back; nothing is written', async ({ page }) => {
  const before = await stored(page);
  await walkToCrypt(page);
  await expect(things(page, 'The Crypt')).toHaveCount(2);
  await expect(page.locator('[data-book="nue"]')).toHaveAccessibleName(/^Nue, Behind glass/);
  await expect(page.locator('[data-book="gojo"]')).toBeVisible();
  await expect(page.locator('[data-book="pochita"]')).toHaveCount(0);
  await expect(page.getByText('2 figures and Pops on the shelves')).toBeVisible();
  await expect(page.getByText('Crypt comes later')).toHaveCount(0);
  await page.getByRole('button', { name: 'Door to the Library' }).click();
  await expect(region(page, 'The Library')).toBeVisible();
  await expect(page.locator('[data-book="nue"]')).toHaveCount(0);
  expect(await stored(page)).toBe(before);
  await page.reload(); // the Library is the room shown after opening the app
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(region(page, 'The Library')).toBeVisible();
});

test('CR4: a Pop moved with the arrows stays moved after closing the app, and Ctrl Z puts it back', async ({ page }) => {
  await walkToCrypt(page);
  const x = await xOf(page, 'gojo');
  await page.locator('[data-book="gojo"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => xOf(page, 'gojo')).toBe(x + 4);
  await expect(status(page)).toHaveText('Moved.');
  await page.reload();
  await openLibrary(page);
  await walkToCrypt(page);
  expect(await xOf(page, 'gojo')).toBe(x + 4);
  await page.locator('[data-book="gojo"]').focus();
  await page.keyboard.press('Control+z');
  await expect.poll(() => xOf(page, 'gojo')).toBe(x);
});

test('CR1, CR4: the Crypt has no accessibility faults, and its Carpentry opens on its own cases', async ({ page }) => {
  await walkToCrypt(page);
  expect((await scanAxe(page, '.library')).violations.map((v) => v.id)).toEqual([]);
  await page.getByRole('button', { name: 'Carpentry' }).click();
  await expect(page.getByRole('button', { name: /Behind glass, bookcase/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /By the window, bookcase/ })).toHaveCount(0);
});

test('CR5: a book taken to the Crypt waits in the box there, goes on a Crypt shelf, and is still there after closing the app', async ({ page }) => {
  const id = (await things(page, 'The Library').first().getAttribute('data-book'))!;
  await things(page, 'The Library').first().focus();
  await page.getByRole('button', { name: 'This book', exact: true }).click();
  await page.getByRole('button', { name: 'Take to the Crypt' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Put it in' }).click();
  await expect(region(page, 'The Crypt')).toBeVisible();
  await expect(status(page)).toHaveText('It is in the unpacking box. Drag it to a place here.');
  await expect(page.locator('[data-unpack]')).toHaveText('Unpack 1');
  await page.locator('[data-unpack]').click();
  await page.locator(`[data-box="${id}"]`).click();
  await page.getByRole('combobox', { name: 'Put it on' }).selectOption({ index: 1 }); // the first shelf of the first case
  await page.getByRole('button', { name: 'Put it there' }).click();
  await expect(page.locator(`[data-book="${id}"]`)).toBeVisible();
  await expect(page.locator('[data-unpack]')).toHaveText('Unpack 0');
  await page.reload();
  await openLibrary(page);
  await expect(page.locator(`[data-book="${id}"]`)).toHaveCount(0);
  await walkToCrypt(page);
  await expect(page.locator(`[data-book="${id}"]`)).toBeVisible();
});

test('CR5, B-025: with something chosen, the bar with Take to the Library still fits a 1280 by 720 window', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await walkToCrypt(page);
  await page.locator('[data-book="nue"]').focus();
  await page.getByRole('button', { name: 'This figure', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Take to the Library' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)).toBeLessThanOrEqual(0);
});
