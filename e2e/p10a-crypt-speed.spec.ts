// How quickly the Crypt answers (package P10a, spec CR8): with 150 figures and 300 Funko Pops, from the press of the
// door to the drawn frame that shows the Crypt, and from a press of → to the frame that shows a Pop one step further
// (the first press in a Crypt never arranged saves the whole first arrangement). The budgets are the Library's
// (decision 138). The numbers are written to the test's log.
import { expect, test, type Page } from '@playwright/test';
import { seedCollection, type SeedItem } from './helpers/seedCollection';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

const STEP_MS = 300;
const FIRST_SAVE_MS = 2500;
const [FIGURES, POPS] = [150, 300];
const SERIES = ['Jujutsu Kaisen', 'Chainsaw Man', 'Berserk', 'Frieren', 'Dandadan', 'Akira'];

const collection = (): SeedItem[] => [
  ...Array.from({ length: FIGURES }, (_, i) => ({ id: `fig${i}`, type: 'Figure' as const, names: [`Figure ${i}`], series: SERIES[i % SERIES.length]!, status: 'Owned' as const })),
  ...Array.from({ length: POPS }, (_, i) => ({ id: `pop${i}`, type: 'Funko Pop' as const, names: [`Pop ${i}`], series: SERIES[i % SERIES.length]!, number: String(i + 1), status: 'Owned' as const })),
];

async function open(page: Page): Promise<void> {
  test.setTimeout(120_000);
  await seedCollection(page, collection());
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('region', { name: 'The Library' })).toBeVisible();
  await addStopwatch(page);
}

test(`CR8: with ${FIGURES} figures and ${POPS} Pops, the door shows the Crypt quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  const times = await page.evaluate(async (tries) => {
    const region = (name: string) => document.querySelector(`[role="region"][aria-label="${name}"]`);
    const door = (name: string) => document.querySelector<HTMLButtonElement>(`button[aria-label="Door to the ${name}"]`)!;
    const out: number[] = [];
    for (let i = 0; i < tries; i++) {
      out.push(await window.stopwatch.time(() => door('Crypt').click(), () => !!region('The Crypt')?.querySelector('[data-book]')));
      await window.stopwatch.time(() => door('Library').click(), () => !!region('The Library'));
    }
    return out;
  }, 5);
  const words = `first ${Math.round(times[0]!)} ms; all ${inWords(times)} ms`;
  test.info().annotations.push({ type: 'CR8', description: `the door: ${words}` });
  console.log(`CR8 ${FIGURES} figures, ${POPS} Pops, the door: ${words}`);
  expect(judged(times)).toBeLessThan(STEP_MS);
});

test(`CR8: with ${FIGURES} figures and ${POPS} Pops, a press of → shows quickly in the Crypt`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Door to the Crypt' }).click();
  await expect(page.getByRole('region', { name: 'The Crypt' }).locator('[data-book]').first()).toBeVisible();
  const stepping = (tries: number) =>
    page.evaluate(async (tries) => {
      const id = [...document.querySelectorAll<HTMLElement>('[data-book]')].at(-1)!.dataset.book!;
      const at = () => parseFloat(document.querySelector<HTMLElement>(`[data-book="${id}"]`)!.style.left);
      const times: number[] = [];
      for (let i = 0; i < tries; i++) {
        const was = at();
        document.querySelector<HTMLElement>(`[data-book="${id}"]`)!.focus();
        const press = () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        times.push(await window.stopwatch.time(press, () => at() === was + 4));
      }
      return times;
    }, tries);
  const first = await stepping(1);
  const more = await stepping(5);
  const words = `first press ${Math.round(first[0]!)} ms; then ${inWords(more)} ms`;
  test.info().annotations.push({ type: 'CR8', description: words });
  console.log(`CR8 ${FIGURES} figures, ${POPS} Pops, a step: ${words}`);
  expect(first[0]!).toBeLessThan(FIRST_SAVE_MS);
  expect(judged(more)).toBeLessThan(STEP_MS);
});
