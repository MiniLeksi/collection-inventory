// Slice 6a in a real browser: Export downloads one backup file; importing it into a brand-new browser profile
// (like a new device) brings back the items and their photos (F17).
import { expect, test } from '@playwright/test';

test('export, then import into a fresh device, keeps items and photos', async ({ page, browser, isMobile }) => {
  // The phone hands the file to the share sheet, which can't be automated; the laptop downloads it.
  test.skip(isMobile, 'Share sheet on phones is checked by hand');
  await page.goto('./');

  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 30;
    canvas.height = 40;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#2f3e8f';
    ctx.fillRect(0, 0, 30, 40);
    return canvas.toDataURL('image/png').split(',')[1]!;
  });
  await page.getByRole('button', { name: 'Add your first item' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Chainsaw Man');
  await page.getByLabel('Author', { exact: true }).fill('Tatsuki Fujimoto');
  await page.getByLabel(/^Volume/).fill('4');
  await page.getByLabel('Add photos').setInputFiles({ name: 'cover.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') });
  await expect(page.getByRole('img', { name: 'Photo 1' })).toBeVisible();
  await page.getByRole('button', { name: 'Add manga' }).click();
  await expect(page.getByText('Added “Chainsaw Man, vol. 4”.')).toBeVisible();
  await page.getByRole('button', { name: 'Close form' }).click();

  await page.getByRole('button', { name: 'Settings' }).click();
  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup' }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^shelf-backup-\d{4}-\d{2}-\d{2}\.zip$/);
  const path = test.info().outputPath('backup.zip');
  await download.saveAs(path);

  // A new, empty browser profile: like opening Shelf on a new device.
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.goto(page.url());
  await expect(other.getByText('Your shelf is empty.')).toBeVisible();
  await other.getByRole('button', { name: 'Settings' }).click();
  await other.getByLabel('Choose a backup file').setInputFiles(path);
  await expect(other.getByText(/: 1 item, 1 photo\.$/)).toBeVisible();
  await other.getByRole('button', { name: 'Import', exact: true }).click();
  await expect(other.getByText('Imported 1 item and 1 photo.')).toBeVisible();

  await other.getByRole('button', { name: 'All 1' }).click();
  const card = other.getByRole('list', { name: 'Your items' }).getByRole('button', { name: /Chainsaw Man, vol\. 4/ });
  await expect(card.locator('img')).toBeVisible();
  await fresh.close();
});
