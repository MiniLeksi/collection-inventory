// Slice 2 (spec section 6): the published app can be installed and keeps working with no internet.
import { expect, test, type Page } from '@playwright/test';

async function addManga(page: Page, name: string, author: string, volume: string) {
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Author').fill(author);
  await page.getByLabel(/Volume/).fill(volume);
  await page.getByRole('button', { name: 'Add manga' }).click();
  await expect(page.getByText(volume ? `${name}, vol. ${volume}` : name)).toBeVisible();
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

  expect(manifest.name).toBe('Shelf · Collection Inventory');
  expect(manifest.short_name).toBe('Shelf');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
  for (const icon of manifest.icons as { src: string }[]) {
    expect((await request.get(new URL(icon.src, manifestUrl).href)).ok(), icon.src).toBe(true);
  }
  const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  expect((await request.get(new URL(appleIcon!, page.url()).href)).ok()).toBe(true);
});

test('opens, shows saved items and saves new ones with no internet', async ({ page, context }) => {
  await page.goto('./');
  await waitForOfflineReady(page);
  await addManga(page, 'Jujutsu Kaisen', 'Gege Akutami', '1');

  await context.setOffline(true);
  await page.reload();

  await expect(page.getByRole('heading', { name: 'Shelf.' })).toBeVisible();
  await expect(page.getByText('Jujutsu Kaisen, vol. 1')).toBeVisible();
  await addManga(page, 'Chainsaw Man', 'Tatsuki Fujimoto', '1');
  await page.reload();
  await expect(page.getByText('Chainsaw Man, vol. 1')).toBeVisible();

  await context.setOffline(false);
});

test('uses the bundled fonts, so text looks the same offline', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family));
  expect(loaded.join(' ')).toContain('Atkinson Hyperlegible');
  expect(loaded.join(' ')).toContain('Bricolage Grotesque Variable');
});

test('deletes an item after the owner confirms', async ({ page }) => {
  await page.goto('./');
  await addManga(page, 'Chainsaw Man', 'Tatsuki Fujimoto', '2');
  page.once('dialog', (dialog) => {
    expect(dialog.message()).toBe('Delete "Chainsaw Man, vol. 2"?');
    void dialog.accept();
  });
  await page.getByRole('button', { name: 'Delete Chainsaw Man, vol. 2' }).click();
  await expect(page.getByText('Your shelf is empty.')).toBeVisible();
});
