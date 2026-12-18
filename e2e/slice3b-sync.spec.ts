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
