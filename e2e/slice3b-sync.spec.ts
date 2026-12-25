// Slice 3b + 6b in real browsers: two devices (separate browser profiles) connect to a pretend Dropbox through the
// real sign-in round trip (Dropbox's page is answered by the test), and an item added on one shows up on the other
// (F16). The real Dropbox is tried by the owner on their own devices.
import { expect, test, type Page } from '@playwright/test';
import { fakeDropbox } from './helpers/fakeDropbox';

async function connect(page: Page) {
  await page.goto('./');
  await page.getByRole('button', { name: 'Settings' }).first().click();
  await page.getByRole('button', { name: 'Connect Dropbox' }).click();
  await expect(page.getByText('Dropbox is connected. Your collection now syncs by itself.')).toBeVisible();
}

/** A photo of one plain colour, as a file. */
async function plainPhoto(page: Page) {
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 30;
    canvas.height = 40;
    canvas.getContext('2d')!.fillRect(0, 0, 30, 40);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  return { name: 'cover.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') };
}

test('B-050: what the laptop got from a backup file shows up on the phone too, with its photo', async ({ browser, page, isMobile }) => {
  test.skip(isMobile, 'The phone hands Export to the share sheet, which cannot be automated');
  // Another device makes the backup. It never syncs itself.
  const away = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await away.goto('./');
  await away.getByRole('button', { name: 'Add your first item' }).click();
  await away.getByLabel('Name', { exact: true }).fill('Chainsaw Man');
  await away.getByLabel('Author', { exact: true }).fill('Tatsuki Fujimoto');
  await away.getByLabel(/^Volume/).fill('4');
  await away.getByLabel('Add photos').setInputFiles(await plainPhoto(away));
  await expect(away.getByRole('img', { name: 'Photo 1' })).toBeVisible();
  await away.getByRole('button', { name: 'Add manga' }).click();
  await expect(away.getByText('Added “Chainsaw Man, vol. 4”.')).toBeVisible();
  await away.getByRole('button', { name: 'Close form' }).click();
  await away.getByRole('button', { name: 'Settings' }).click();
  const downloading = away.waitForEvent('download');
  await away.getByRole('button', { name: 'Export backup' }).click();
  const file = test.info().outputPath('backup.zip');
  await (await downloading).saveAs(file);
  await away.context().close();

  const box = fakeDropbox();
  await page.setViewportSize({ width: 1280, height: 800 });
  await box.attach(page.context());
  await connect(page);
  await page.getByLabel('Choose a backup file').setInputFiles(file);
  await page.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(page.getByText('Imported 1 item and 1 photo.')).toBeVisible();

  const other = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await box.attach(other);
  const phone = await other.newPage();
  await phone.goto('./');
  await expect(phone.getByText('Nothing is on this phone yet.')).toBeVisible();
  await expect.poll(() => [...box.files.keys()].some((p) => p.startsWith('/changes/')), { timeout: 15_000 }).toBe(true);
  await phone.getByRole('button', { name: 'Settings' }).click();
  await phone.getByRole('button', { name: 'Connect Dropbox' }).click();
  await expect(phone.getByText('Dropbox is connected. Your collection now syncs by itself.')).toBeVisible();
  await phone.getByRole('button', { name: '← Back' }).click();
  await expect(phone.getByText('1 thing is on this phone.')).toBeVisible();
  if (process.env.PICTURES) await phone.screenshot({ path: `${process.env.PICTURES}/phone-start.png` });
  await phone.getByRole('navigation', { name: 'Pages' }).getByRole('button', { name: 'Books' }).click();
  const row = phone.getByRole('button', { name: /Chainsaw Man/ }).last();
  await expect(row).toBeVisible();
  await expect(phone.locator('img.ph-thumb--photo')).toBeVisible();
  await other.close();
});

test('an item added on the laptop shows up on the phone through Dropbox (P7)', async ({ browser, page }) => {
  const box = fakeDropbox();
  await page.setViewportSize({ width: 1280, height: 800 });
  await box.attach(page.context());
  await connect(page);

  await page.getByRole('button', { name: /Add item/ }).first().click();
  await page.getByLabel('Name', { exact: true }).fill('Chainsaw Man');
  await page.getByLabel('Author', { exact: true }).fill('Tatsuki Fujimoto');
  await page.getByLabel(/^Volume/).fill('7');
  await page.getByRole('button', { name: 'Add manga' }).click();
  await expect(page.getByText('Added “Chainsaw Man, vol. 7”.')).toBeVisible();
  await expect.poll(() => [...box.files.keys()].some((p) => p.startsWith('/changes/')), { timeout: 15_000 }).toBe(true);

  // The other device is a phone: narrow, so it shows the phone's pages. It connects in its own Settings.
  const other = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await box.attach(other);
  const phone = await other.newPage();
  await phone.goto('./');
  await phone.getByRole('button', { name: 'Settings' }).click();
  await phone.getByRole('button', { name: 'Connect Dropbox' }).click();
  await expect(phone.getByText('Dropbox is connected. Your collection now syncs by itself.')).toBeVisible();
  await phone.getByRole('button', { name: '← Back' }).click();
  await expect(phone.getByText(/^Synced/)).toBeVisible();
  await phone.getByRole('searchbox', { name: /Search everything/ }).fill('chainsaw');
  await expect(phone.locator('.ph-big')).toContainText('You have it');
  await other.close();
});
