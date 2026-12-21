// How quickly the Choir answers (package P11a, spec CH10): with 50 CDs on the wheel and 2,000 books in the Library,
// from the press of "The Choir" to the drawn frame that shows the wheel, and from a press of "One place later" to the
// frame that says the CD moved. The budgets are the Library's (decision 138). The numbers are written to the test's log.
import { expect, test, type Page } from '@playwright/test';
import { manyBooks } from './helpers/manyBooks';
import { seedCollection, type SeedItem } from './helpers/seedCollection';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the rooms (spec L1)');

const STEP_MS = 300;
const FIRST_SAVE_MS = 2500;
const [CDS, BOOKS] = [50, 2000];

const collection = (): SeedItem[] => [...manyBooks(BOOKS), ...Array.from({ length: CDS }, (_, i) => ({ id: `cd${i}`, type: 'CD' as const, names: [`Album ${i}`], creator: 'Made-up Band', status: 'Owned' as const }))];

async function open(page: Page): Promise<void> {
  test.setTimeout(120_000);
  await seedCollection(page, collection());
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('region', { name: 'The Library' })).toBeVisible();
  await addStopwatch(page);
}

test(`CH10: with ${CDS} CDs and ${BOOKS} books, the rooms bar shows the Choir quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  const times = await page.evaluate(async (tries) => {
    const go = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('nav[aria-label="Rooms"] button')].find((b) => b.textContent === name)!.click();
    const region = (name: string) => document.querySelector(`[aria-label="${name}"]`);
    const out: number[] = [];
    for (let i = 0; i < tries; i++) {
      out.push(await window.stopwatch.time(() => go('The Choir'), () => !!region('The Choir')?.querySelector('[data-caps]')));
      await window.stopwatch.time(() => go('The Library'), () => !!region('The Library'));
    }
    return out;
  }, 5);
  const words = `first ${Math.round(times[0]!)} ms; all ${inWords(times)} ms`;
  test.info().annotations.push({ type: 'CH10', description: `the rooms bar: ${words}` });
  console.log(`CH10 ${CDS} CDs, ${BOOKS} books, to the Choir: ${words}`);
  expect(judged(times)).toBeLessThan(STEP_MS);
});

test(`CH10: with ${CDS} CDs and ${BOOKS} books, One place later shows quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  await page.getByRole('navigation', { name: 'Rooms' }).getByRole('button', { name: 'The Choir' }).click();
  await page.locator('[data-cd="cd1"]').click();
  await expect(page.getByRole('button', { name: 'One place later' })).toBeVisible();
  const moving = (tries: number) =>
    page.evaluate(async (tries) => {
      const button = () => [...document.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'One place later')!;
      const place = () => [...document.querySelectorAll<HTMLElement>('[data-cd]')].findIndex((b) => b.dataset.cd === 'cd1');
      const times: number[] = [];
      for (let i = 0; i < tries; i++) {
        const was = place();
        times.push(await window.stopwatch.time(() => button().click(), () => place() === was + 1));
      }
      return times;
    }, tries);
  const first = await moving(1);
  const more = await moving(5);
  const words = `first press ${Math.round(first[0]!)} ms; then ${inWords(more)} ms`;
  test.info().annotations.push({ type: 'CH10', description: words });
  console.log(`CH10 ${CDS} CDs, ${BOOKS} books, a move: ${words}`);
  expect(first[0]!).toBeLessThan(FIRST_SAVE_MS);
  expect(judged(more)).toBeLessThan(STEP_MS);
});
