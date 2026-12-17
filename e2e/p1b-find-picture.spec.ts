// Find a picture in a real browser (spec C6, decision 115), at laptop and phone size. The picture services are
// answered by Playwright, so the test needs no live internet and cannot be slowed by the services' limits; the real
// services were checked by hand (status.md). The real browser's own image code shrinks the picture and stores it.
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

test.skip(({ isMobile }) => isMobile, 'The phone only looks (decision 118): adding and editing are checked at laptop size; the phone is checked in p2a-phone.spec.ts');

const CORS = { 'access-control-allow-origin': '*' };
// A real 1x1 PNG.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

/** Answers Open Library's search with two matches and serves their pictures; `searchBody` can be changed per test. */
async function fakeServices(page: Page, search: () => { status: number; body: string } = () => ({ status: 200, body: JSON.stringify({ docs: [
  { title: 'Velvet Raven', author_name: ['Ada Quill'], cover_i: 101 },
  { title: 'Velvet Raven, Part Two', author_name: ['Ada Quill'], cover_i: 102 },
] }) })) {
  await page.route('https://openlibrary.org/search.json*', (route) => {
    const { status, body } = search();
    return route.fulfill({ status, contentType: 'application/json', headers: CORS, body });
  });
  await page.route('https://covers.openlibrary.org/**', (route) => route.fulfill({ status: 200, contentType: 'image/png', headers: CORS, body: PNG }));
}

async function openBookForm(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Add your first item' }).click();
  await page.getByRole('radio', { name: 'Book' }).check();
  await page.getByLabel('Name', { exact: true }).fill('Velvet Raven');
  await page.getByLabel('Author', { exact: true }).fill('Ada Quill');
}

test('finds a cover, uses it, and keeps it with its credit on the saved book', async ({ page }) => {
  await fakeServices(page);
  await openBookForm(page);

  await page.getByRole('button', { name: 'Find a picture' }).click();
  const first = page.getByRole('button', { name: /^Use Velvet Raven · Ada Quill/ }).first();
  await expect(first).toBeVisible();
  await expect(first).toContainText('Cover: Open Library');
  await expect(page.locator('.match img').first()).toHaveJSProperty('complete', true);

  const problems = (await new AxeBuilder({ page }).analyze()).violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
  expect(problems).toEqual([]);

  await first.click();
  await expect(page.getByRole('img', { name: 'Photo 1' })).toBeVisible();
  await expect(page.getByText('Picture added to the photos above.')).toBeVisible();

  await page.getByRole('button', { name: 'Add Book' }).click();
  await page.getByRole('button', { name: 'Close form' }).click();

  // The picture and its credit are stored on this device, like an own photo.
  const stored = await page.evaluate(
    () =>
      new Promise<{ credits: unknown; photoTypes: string[] }>((resolve) => {
        const open = indexedDB.open('collection-inventory');
        open.onsuccess = () => {
          const tx = open.result.transaction(['items', 'photos']);
          const items = tx.objectStore('items').getAll();
          const photos = tx.objectStore('photos').getAll();
          tx.oncomplete = () => resolve({ credits: items.result[0]?.photoCredits, photoTypes: photos.result.map((p: { type: string }) => p.type) });
        };
      }),
  );
  expect(Object.values(stored.credits as Record<string, string>)).toEqual(['Cover: Open Library']);
  expect(stored.photoTypes).toEqual(['image/jpeg']);
});

test('says what went wrong in plain words, and Try again works', async ({ page }) => {
  let broken = true;
  await fakeServices(page, () => (broken ? { status: 500, body: 'oops' } : { status: 200, body: JSON.stringify({ docs: [{ title: 'Velvet Raven', cover_i: 101 }] }) }));
  await openBookForm(page);

  await page.getByRole('button', { name: 'Find a picture' }).click();
  await expect(page.getByRole('alert')).toContainText('could not be reached');
  broken = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: /^Use Velvet Raven/ })).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('an empty answer says so, and a Funko Pop is not offered a search', async ({ page }) => {
  await fakeServices(page, () => ({ status: 200, body: JSON.stringify({ docs: [] }) }));
  await openBookForm(page);
  await page.getByRole('button', { name: 'Find a picture' }).click();
  await expect(page.getByText('No pictures found for “Velvet Raven”')).toBeVisible();

  await page.getByRole('radio', { name: 'Funko Pop' }).check();
  await expect(page.getByRole('button', { name: 'Find a picture' })).toHaveCount(0);
  await expect(page.getByText(/no free picture service/i)).toBeVisible();
});

test('nothing on the form spills sideways with the matches open', async ({ page }) => {
  await fakeServices(page);
  await openBookForm(page);
  await page.getByRole('button', { name: 'Find a picture' }).click();
  await expect(page.getByRole('button', { name: /^Use Velvet Raven · Ada Quill/ }).first()).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
