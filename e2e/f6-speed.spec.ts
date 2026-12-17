// F6 in a real browser: with 1000 items (the spec's upper bound), typing a letter updates the results within
// 150 ms, with no button press. The items are written straight into the app's database to save time.
import { expect, test } from '@playwright/test';

test.skip(({ isMobile }) => isMobile, 'The phone only looks (decision 118): adding and editing are checked at laptop size; the phone is checked in p2a-phone.spec.ts');

test('F6: with 1000 items, results update within 150 ms of typing', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Add your first item' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Jujutsu Kaisen');
  await page.getByLabel('Author', { exact: true }).fill('Gege Akutami');
  await page.getByLabel(/^Volume/).fill('1');
  await page.getByRole('button', { name: 'Add manga' }).click();
  await expect(page.getByText('Added “Jujutsu Kaisen, vol. 1”.')).toBeVisible();

  // Copy that item 999 times with other names, straight into the database.
  await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const r = indexedDB.open('collection-inventory');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const store = () => db.transaction('items', 'readwrite').objectStore('items');
    const first = await new Promise<Record<string, unknown>>((resolve) => {
      const r = store().getAll();
      r.onsuccess = () => resolve(r.result[0]);
    });
    const words = ['Chainsaw', 'Berserk', 'Monster', 'Vagabond', 'Frieren', 'Dandadan', 'Blame', 'Pluto', 'Akira', 'Hellsing'];
    const tx = db.transaction('items', 'readwrite');
    for (let i = 0; i < 999; i++) {
      tx.objectStore('items').put({ ...first, id: `perf-${i}`, names: [`${words[i % 10]} ${Math.floor(i / 10)}`], volume: (i % 30) + 1 });
    }
    await new Promise((resolve) => (tx.oncomplete = resolve));
    db.close();
  });
  await page.reload();
  await expect(page.getByText('1000 items')).toBeVisible();

  const search = page.getByLabel('Search names, series, authors');
  await search.click();
  // Time from the key press until the list on screen has changed.
  const ms = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const input = document.querySelector<HTMLInputElement>('input[type="search"]')!;
        const list = document.querySelector('[aria-label="Your items"]')!;
        const before = list.children.length;
        const start = performance.now();
        const check = () => {
          const now = document.querySelector('[aria-label="Your items"]');
          if (now && now.children.length !== before) resolve(performance.now() - start);
          else requestAnimationFrame(check);
        };
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', bubbles: true }));
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        setter.call(input, 'j');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        requestAnimationFrame(check);
      }),
  );
  test.info().annotations.push({ type: 'F6 time', description: `${Math.round(ms)} ms` });
  console.log(`F6: results updated ${Math.round(ms)} ms after typing`);
  expect(ms).toBeLessThan(150);
});
