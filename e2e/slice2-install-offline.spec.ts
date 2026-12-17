// Slice 2 (spec section 6): the published app can be installed and keeps working with no internet.
import { expect, test, type Page } from '@playwright/test';
import { seedCollection } from './helpers/seedCollection';

async function addManga(page: Page, name: string, author: string, volume: string) {
  // Open the form if it isn't open yet (slice 4: it lives in a panel).
  if (!(await page.getByRole('button', { name: 'Add manga' }).isVisible())) await page.getByRole('button', { name: 'Add item' }).click();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Author', { exact: true }).fill(author);
  await page.getByLabel(/^Volume/).fill(volume);
  await page.getByRole('button', { name: 'Add manga' }).click();
  // The form says what it saved (on the phone it covers the list until it is closed).
  await expect(page.getByText(`Added “${volume ? `${name}, vol. ${volume}` : name}”.`)).toBeVisible();
}

/** Waits until the offline helper (service worker) is installed and in control of the page. */
async function waitForOfflineReady(page: Page) {
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  // The very first visit is not controlled yet; after a reload it is.
  if (!(await page.evaluate(() => !!navigator.serviceWorker.controller))) await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

test('can be installed: the install manifest and all its icons are served', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBeTruthy();
  const manifestUrl = new URL(href!, page.url());
  const manifest = await (await request.get(manifestUrl.href)).json();

  expect(manifest.name).toBe('Nevermore · Collection Inventory');
  expect(manifest.short_name).toBe('Nevermore');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const icon of manifest.icons as { src: string }[]) {
    expect((await request.get(new URL(icon.src, manifestUrl).href)).ok(), icon.src).toBe(true);
  }
  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  expect((await request.get(new URL(appleIcon!, page.url()).href)).ok()).toBe(true);
});

test('opens, shows saved items and saves new ones with no internet', async ({ page, context, isMobile }) => {
  test.skip(isMobile, 'The phone adds nothing; its offline check is the next test');
  await page.goto('./');
  await waitForOfflineReady(page);
  await addManga(page, 'Jujutsu Kaisen', 'Gege Akutami', '1');

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole('heading', { name: 'Nevermore' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Your items' }).getByText('Jujutsu Kaisen, vol. 1')).toBeVisible();
  await addManga(page, 'Chainsaw Man', 'Tatsuki Fujimoto', '1');
  await page.reload();
  await expect(page.getByRole('list', { name: 'Your items' }).getByText('Chainsaw Man, vol. 1')).toBeVisible();

  await context.setOffline(false);
});

test('uses the bundled fonts, so text looks the same offline', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone draws with its template fonts (package P3b), not these');
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family));
  expect(loaded.join(' ')).toContain('Atkinson Hyperlegible');
  expect(loaded.join(' ')).toContain('Bricolage Grotesque Variable');
});

test('deletes an item after the owner confirms, and Undo brings it back', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The phone deletes nothing (decision 118)');
  await page.goto('./');
  await addManga(page, 'Chainsaw Man', 'Tatsuki Fujimoto', '2');
  page.once('dialog', (dialog) => {
    expect(dialog.message()).toBe('Delete "Chainsaw Man, vol. 2"?');
    void dialog.accept();
  });
  await page.getByRole('button', { name: 'Close form' }).click();
  await page.getByRole('list', { name: 'Your items' }).getByRole('button', { name: /Chainsaw Man, vol\. 2/ }).click();
  await page.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Your shelf is empty.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('heading', { name: 'Chainsaw Man, vol. 2' })).toBeVisible();
});

test('the phone opens and answers "do I have this?" with no internet', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('./');
  await waitForOfflineReady(page);
  await seedCollection(page);

  await context.setOffline(true);
  await page.reload();
  await page.getByRole('searchbox', { name: /Search everything/ }).fill('jujutsu');
  await expect(page.getByText('You have 10 of 12')).toBeVisible();
  await context.setOffline(false);
});
