// Slice 3b + 6b in real browsers: two devices (separate browser profiles) connect to a pretend Dropbox through the
// real sign-in round trip (Dropbox's page is answered by the test), and an item added on one shows up on the other
// (F16). The real Dropbox is tried by the owner on their own devices.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';

/** A pretend Dropbox shared by both devices: answers the sign-in page, the token call, and the file calls. */
function fakeDropbox() {
  const files = new Map<string, Buffer>();
  async function attach(context: BrowserContext) {
    await context.route('https://www.dropbox.com/oauth2/authorize**', (route) => {
      const url = new URL(route.request().url());
      const back = `${url.searchParams.get('redirect_uri')}?code=CODE&state=${url.searchParams.get('state')}`;
      return route.fulfill({ status: 302, headers: { location: back } });
    });
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST' };
    const json = (body: unknown, status = 200) => ({ status, headers: { ...cors, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    await context.route(/https:\/\/(api|content)\.dropboxapi\.com\/.*/, (route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      const url = request.url();
      const arg = request.headers()['dropbox-api-arg'];
      if (url.endsWith('/oauth2/token')) return route.fulfill(json({ access_token: 'sl.T', expires_in: 14400, refresh_token: 'R' }));
      if (url.endsWith('/files/upload')) {
        files.set(JSON.parse(arg!).path, request.postDataBuffer() ?? Buffer.alloc(0));
        return route.fulfill(json({}));
      }
      if (url.endsWith('/files/download')) {
        const data = files.get(JSON.parse(arg!).path);
        return data ? route.fulfill({ status: 200, headers: cors, body: data }) : route.fulfill(json({ error_summary: 'path/not_found/' }, 409));
      }
      if (url.endsWith('/files/list_folder')) {
        const folder = (JSON.parse(request.postData()!) as { path: string }).path;
        const entries = [...files.keys()].filter((p) => p.startsWith(`${folder}/`)).map((p) => ({ '.tag': 'file', path_display: p }));
        return entries.length ? route.fulfill(json({ entries, cursor: 'c', has_more: false })) : route.fulfill(json({ error_summary: 'path/not_found/' }, 409));
      }
      return route.fulfill(json({}));
    });
  }
  return { files, attach };
}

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
