// RD8: a photo of a real spine set on one laptop reaches another one that shows the rooms, through a pretend Dropbox.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { fakeDropbox } from './helpers/fakeDropbox';

/** A laptop with the new rooms switched on, connected to the pretend Dropbox. */
async function laptop(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto('./');
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('button', { name: 'Connect Dropbox' }).click();
  await expect(page.getByText('Dropbox is connected. Your collection now syncs by itself.')).toBeVisible();
  return page;
}

const spine = (page: Page) => page.getByRole('region', { name: 'The Library' }).locator('[data-book] img');

test('RD8: a spine photo set on one laptop is shown on another that has the rooms on', async ({ browser, isMobile }) => {
  test.skip(isMobile, 'The Library is never on the phone');
  const box = fakeDropbox();
  const size = { viewport: { width: 1280, height: 800 } };
  const first = await browser.newContext(size);
  const second = await browser.newContext(size);
  await box.attach(first);
  await box.attach(second);

  const one = await laptop(first);
  await one.getByRole('button', { name: /Add item/ }).first().click();
  await one.getByLabel('Name', { exact: true }).fill('Chainsaw Man');
  await one.getByLabel('Author', { exact: true }).fill('Tatsuki Fujimoto');
  await one.getByLabel(/^Volume/).fill('7');
  await one.getByRole('button', { name: 'Add manga' }).click();
  await expect(one.getByText('Added “Chainsaw Man, vol. 7”.')).toBeVisible();
  await one.getByRole('button', { name: 'Library', exact: true }).click();
  await one.getByRole('button', { name: /Chainsaw Man/ }).focus();
  await one.getByRole('button', { name: 'This book', exact: true }).click();
  await one.getByRole('button', { name: 'Change its look' }).click();
  const png = await one.evaluate(() => {
    const c = Object.assign(document.createElement('canvas'), { width: 160, height: 900 });
    c.getContext('2d')!.fillRect(0, 0, 160, 900);
    return c.toDataURL('image/png').split(',')[1]!;
  });
  const chooser = one.waitForEvent('filechooser');
  await one.locator('.wood').getByRole('button', { name: 'Use a photo of its real spine' }).click();
  await (await chooser).setFiles({ name: 'spine.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(spine(one)).toBeVisible();
  await expect.poll(() => [...box.files.keys()].some((p) => p.startsWith('/photos/')), { timeout: 15_000 }).toBe(true);

  const two = await laptop(second);
  await two.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(spine(two)).toBeVisible({ timeout: 15_000 });
  await first.close();
  await second.close();
});
