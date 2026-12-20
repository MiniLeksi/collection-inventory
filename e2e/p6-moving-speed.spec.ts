// How quickly a book moves with the arrow keys (package P6 stage 1, spec M1, decision 138): from the press to the
// drawn frame that shows the book one step further, with 200, 1,000 and 2,000 books, in a saved room and in one never
// arranged (where the first press saves the whole first arrangement). The numbers are written to the test's log.
import { expect, test, type Page } from '@playwright/test';
import { openWithManyBooks } from './helpers/manyBooks';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

/** Decision 138: a step shows within 300 ms; the first press in a room never arranged, which saves it all, within 2.5 s. */
const STEP_MS = 300;
const FIRST_SAVE_MS = 2500;

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });

/** Milliseconds from pressing → on the last book (it has room on its right) to the frame that shows it moved. */
async function stepping(page: Page, tries: number): Promise<number[]> {
  return page.evaluate(async (tries) => {
    const book = [...document.querySelectorAll<HTMLElement>('[data-book]')].at(-1)!;
    const id = book.dataset.book!;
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
}

for (const saved of [true, false]) {
  for (const n of [200, 1000, 2000]) {
    test(`M1: with ${n} books ${saved ? 'in a saved room' : 'never arranged'}, a press of → shows quickly`, { tag: '@speed' }, async ({ page }) => {
      test.setTimeout(120_000);
      await openWithManyBooks(page, { n, saved });
      await page.getByRole('button', { name: 'Library', exact: true }).click();
      await expect(region(page).locator('[data-book]')).toHaveCount(n);
      await addStopwatch(page);
      const first = await stepping(page, 1);
      const more = await stepping(page, 5);
      const words = `first press ${Math.round(first[0]!)} ms; then ${inWords(more)} ms`;
      test.info().annotations.push({ type: 'M1', description: words });
      console.log(`M1 ${n} books${saved ? ' saved' : ''}: ${words}`);
      expect(first[0]!).toBeLessThan(saved ? STEP_MS : FIRST_SAVE_MS);
      expect(judged(more)).toBeLessThan(STEP_MS);
    });
  }
}
