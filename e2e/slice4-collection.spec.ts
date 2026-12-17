// Slice 4 in a real browser: every type, photos (resized by the real browser), search, wishlist.
import { expect, test } from '@playwright/test';

test.skip(({ isMobile }) => isMobile, 'The phone only looks (decision 118): adding and editing are checked at laptop size; the phone is checked in p2a-phone.spec.ts');

// A real 40×30 PNG, made in the page with a canvas, so the browser's own image code reads and shrinks it.
async function pngBytes(page: import('@playwright/test').Page, color: string): Promise<Buffer> {
  const base64 = await page.evaluate((fill) => {
    const canvas = document.createElement('canvas');
    canvas.width = 40;
    canvas.height = 30;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, 40, 30);
    return canvas.toDataURL('image/png').split(',')[1]!;
  }, color);
  return Buffer.from(base64, 'base64');
}

test('adds a wishlist Funko Pop with two photos, finds it with a typo, and marks it as bought', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Add your first item' }).click();
  await page.getByRole('radio', { name: 'Funko Pop' }).check();
  await page.getByLabel('Name', { exact: true }).fill('Pochita');
  await page.getByLabel(/^Series/).fill('Chainsaw Man');
  await page.getByLabel(/^Number/).fill('1677');
  await page.getByRole('radio', { name: 'Wishlist' }).check();
  await page.getByLabel(/^Most I'd pay/).fill('12');
  await page.getByLabel('Add photos').setInputFiles([
    { name: 'front.png', mimeType: 'image/png', buffer: await pngBytes(page, '#e85d04') },
    { name: 'back.png', mimeType: 'image/png', buffer: await pngBytes(page, '#1d3557') },
  ]);
  await expect(page.getByRole('img', { name: /^Photo \d$/ })).toHaveCount(2);
  await page.getByRole('button', { name: 'Add Funko Pop' }).click();
  await page.getByRole('button', { name: 'Close form' }).click();

  // The cover is the first photo, shrunk and stored as JPEG on the device.
  const stored = await page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const open = indexedDB.open('collection-inventory');
        open.onsuccess = () => {
          const req = open.result.transaction('photos').objectStore('photos').getAll();
          req.onsuccess = () => resolve(req.result.map((r: { type: string }) => r.type));
        };
      }),
  );
  expect(stored).toEqual(['image/jpeg', 'image/jpeg']);

  await page.getByLabel('Search names, series, authors').fill('pochta');
  const card = page.getByRole('list', { name: 'Your items' }).getByRole('button', { name: /Pochita/ });
  await expect(card).toContainText('On wishlist · max 12 €');
  await expect(card.locator('img')).toBeVisible();

  await card.click();
  await expect(page.getByRole('list', { name: 'More photos' }).getByRole('img')).toHaveCount(1);
  await page.getByRole('button', { name: 'Mark as bought' }).click();
  await expect(page.getByText('Moved to Owned. Nice find!')).toBeVisible();
  // On the phone the details cover the list, so close them first (as the owner would).
  await page.getByRole('button', { name: 'Close details' }).click();
  await expect(card).toContainText('Owned');
});

test('every type can be added and shows up under its own tab', async ({ page }) => {
  await page.goto('./');
  const add = async (type: string, name: string, creator?: [string, string]) => {
    if (!(await page.getByRole('radio', { name: type }).isVisible())) await page.getByRole('button', { name: 'Add item' }).click();
    await page.getByRole('radio', { name: type }).check();
    await page.getByLabel('Name', { exact: true }).fill(name);
    if (creator) await page.getByLabel(creator[0], { exact: true }).fill(creator[1]);
    await page.getByRole('button', { name: new RegExp(`^Add (${type}|manga)$`) }).click();
    await expect(page.getByText(`Added “${name}`)).toBeVisible();
  };
  await add('Manga', 'Dandadan', ['Author', 'Yukinobu Tatsu']);
  await add('CD', 'Stray Sheep', ['Artist', 'Kenshi Yonezu']);
  await add('Figure', 'Satoru Gojo');
  await add('Funko Pop', 'Yuji Itadori');
  await add('Book', 'Norwegian Wood', ['Author', 'Haruki Murakami']);
  await page.getByRole('button', { name: 'Close form' }).click();

  const items = page.getByRole('list', { name: 'Your items' }).getByRole('listitem');
  await expect(items).toHaveCount(5);
  for (const [tab, name] of [['CDs 1', 'Stray Sheep'], ['Figures 1', 'Satoru Gojo'], ['Funko Pops 1', 'Yuji Itadori'], ['Books 1', 'Norwegian Wood'], ['Manga 1', 'Dandadan']]) {
    await page.getByRole('button', { name: tab! }).click();
    await expect(items).toHaveCount(1);
    await expect(items.first()).toContainText(name!);
  }
});
