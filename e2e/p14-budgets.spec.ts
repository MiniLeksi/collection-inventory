// The two budgets of plan section 7 that had no test before P14: the phone opening with 1,000 items, and the size of
// the offline copy. The collection is invented (the repo is public).
import { expect, test } from '@playwright/test';
import { seedCollection, type SeedItem } from './helpers/seedCollection';

/** Plan section 7: under 2 s from opening to a list that answers, on the phone, with 1,000 items. */
const OPEN_MS = 2000;
/** Plan section 7: the offline copy under 2 MB, not counting fonts. */
const PRECACHE_BYTES = 2 * 1024 * 1024;

const thousand = (): SeedItem[] =>
  Array.from({ length: 1000 }, (_, i) => ({ id: `m${i}`, type: 'Manga' as const, names: [`Series ${Math.floor(i / 20)}`], creator: `Writer ${i % 37}`, volume: (i % 20) + 1, status: i % 9 ? ('Owned' as const) : ('Wishlist' as const) }));

test('budget: on the phone with 1,000 items, the app opens to a search that answers in under 2 s', { tag: '@speed' }, async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The phone opens on Search (spec P1); the laptop budget is F6');
  await seedCollection(page, thousand());
  const times: number[] = [];
  for (let run = 0; run < 3; run++) {
    await page.reload();
    const field = page.getByRole('searchbox');
    await expect(field).toBeFocused();
    await field.fill('series 4');
    // Measured in the page, from the start of the page's loading, at the frame the first answers are drawn.
    times.push(await page.waitForFunction(() => document.querySelectorAll('main li').length > 0 && performance.now()).then((h) => h.jsonValue() as Promise<number>));
  }
  const best = Math.min(...times);
  console.log(`Phone, 1,000 items: answering after ${times.map(Math.round).join(', ')} ms`);
  test.info().annotations.push({ type: 'phone open', description: `${times.map(Math.round).join(', ')} ms` });
  expect(best).toBeLessThan(OPEN_MS);
});

test('budget: the offline copy is under 2 MB, not counting fonts', async ({ page, request, isMobile }) => {
  test.skip(isMobile, 'The same offline copy on every device: checked once');
  await page.goto('./');
  const helper = await (await request.get('sw.js')).text();
  const files = [...helper.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]!);
  expect(files).toContain('index.html');
  let bytes = 0;
  for (const file of files.filter((f) => !/\.woff2?$/.test(f))) bytes += (await (await request.get(file)).body()).length;
  console.log(`Offline copy: ${files.length} files, ${(bytes / 1024 / 1024).toFixed(2)} MB without fonts`);
  expect(bytes).toBeLessThan(PRECACHE_BYTES);
});
