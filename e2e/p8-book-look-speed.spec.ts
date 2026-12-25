// How quickly a change of a book's look shows (package P8, spec K10): with 2,000 books in a saved room, from letting go
// of a colour or a thickness, and from the Roman tick on a series, to the drawn frame that shows it. The budget is a
// step's (decision 138). The numbers are written to the test's log.
import { expect, test, type Page } from '@playwright/test';
import { openWithManyBooks } from './helpers/manyBooks';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

/** Decision 138 and spec K10: a change of a book's look shows within the same 300 ms as a step. */
const STEP_MS = 300;
const BOOKS = 2000;
const TRIES = 5;
/** Volume 6 of the first invented series: it stands upright, near the window. */
const BOOK = 'm5';

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });

/**
 * Opens the Library with 2,000 books never arranged, saves the whole first arrangement with one step, not timed (as the
 * carpentry's speed test does, and for the same reason), and opens the panel of one book.
 */
async function open(page: Page): Promise<void> {
  test.setTimeout(180_000);
  await openWithManyBooks(page, { n: BOOKS, saved: false });
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(region(page).locator('[data-book]')).toHaveCount(BOOKS);
  const last = region(page).locator('[data-bookcase]').last();
  await last.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.library [role="status"]')).toHaveText('Moved, with everything on it.');
  await page.keyboard.press('Escape'); // the panel the plate opened
  await region(page).locator(`[data-book="${BOOK}"]`).focus();
  await page.getByRole('button', { name: 'This book', exact: true }).click();
  await page.getByRole('button', { name: 'Change its look' }).click();
  await expect(page.locator('#wood-title')).toHaveText('Berserk 1 6');
  await addStopwatch(page);
}

function report(name: string, times: readonly number[]): void {
  const words = `first ${Math.round(times[0]!)} ms; all ${inWords(times)} ms`;
  test.info().annotations.push({ type: 'K10', description: `${name}: ${words}` });
  console.log(`K10 ${BOOKS} books, ${name}: ${words}`);
  expect(judged(times)).toBeLessThan(STEP_MS);
}

test(`K10: with ${BOOKS} books, a colour picked shows quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  const times = await page.evaluate(
    async ({ id, tries }) => {
      const picker = () => [...document.querySelectorAll<HTMLLabelElement>('.wood__colour')].find((l) => l.textContent === 'Book colour')!.querySelector('input')!;
      const body = () => document.querySelector<HTMLElement>(`[data-book="${id}"] .book__body`)!;
      const out: number[] = [];
      for (let i = 0; i < tries; i++) {
        const [hex, rgb] = i % 2 ? ['#104010', 'rgb(16, 64, 16)'] : ['#401010', 'rgb(64, 16, 16)'];
        const pick = () => {
          picker().value = hex!;
          picker().dispatchEvent(new Event('change', { bubbles: true }));
        };
        out.push(await window.stopwatch.time(pick, () => body().style.backgroundColor === rgb));
      }
      return out;
    },
    { id: BOOK, tries: TRIES },
  );
  report('a new colour', times);
});

test(`K10: with ${BOOKS} books, a new thickness shows quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  const times = await page.evaluate(
    async ({ id, tries }) => {
      const slider = () => [...document.querySelectorAll<HTMLLabelElement>('.wood__range')].find((l) => l.textContent!.startsWith('Thickness'))!.querySelector('input')!;
      const book = () => document.querySelector<HTMLElement>(`[data-book="${id}"]`)!;
      const out: number[] = [];
      for (let i = 0; i < tries; i++) {
        const want = i % 2 ? 26 : 20; // thinner than it came, so there is always room
        const letGo = () => {
          slider().value = String(want);
          slider().dispatchEvent(new Event('change', { bubbles: true }));
        };
        out.push(await window.stopwatch.time(letGo, () => book().style.width === `${want}px`));
      }
      return out;
    },
    { id: BOOK, tries: TRIES },
  );
  report('a new thickness', times);
});

test(`K10: with ${BOOKS} books, the Roman tick shows quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  const times = await page.evaluate(
    async ({ id, tries }) => {
      const tick = () => document.querySelector<HTMLInputElement>('.wood__check input')!;
      const label = () => document.querySelector<HTMLElement>(`[data-book="${id}"]`)!.getAttribute('aria-label')!;
      const out: number[] = [];
      for (let i = 0; i < tries; i++) out.push(await window.stopwatch.time(() => tick().click(), () => label().startsWith(i % 2 ? 'Berserk 1 6,' : 'Berserk 1 VI,')));
      return out;
    },
    { id: BOOK, tries: TRIES },
  );
  report('the Roman tick', times);
});

test(`K11, K12: with ${BOOKS} books, the same colours on a whole series or row show quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  const times = await page.evaluate(
    async ({ id, tries }) => {
      const press = (name: string) => [...document.querySelectorAll<HTMLButtonElement>('.wood button')].find((b) => b.textContent!.startsWith(name))!;
      const picker = () => [...document.querySelectorAll<HTMLLabelElement>('.wood__colour')].find((l) => l.textContent === 'Book colour')!.querySelector('input')!;
      const colour = (id: string) => document.querySelector<HTMLElement>(`[data-book="${id}"] .book__body`)!.style.backgroundColor;
      const beside = document.querySelector<HTMLElement>(`[data-book="${id}"]`)!.nextElementSibling as HTMLElement;
      const out: { series: number[]; row: number[] } = { series: [], row: [] };
      for (let i = 0; i < tries * 2; i++) {
        const [hex, rgb] = [`#10${i}040`, `rgb(16, ${i * 16}, 64)`];
        await window.stopwatch.time(() => {
          picker().value = hex;
          picker().dispatchEvent(new Event('change', { bubbles: true }));
        }, () => colour(id) === rgb);
        const [kind, name] = i % 2 ? (['row', 'This whole row'] as const) : (['series', 'All of'] as const);
        out[kind].push(await window.stopwatch.time(() => press(name).click(), () => colour(beside.dataset.book!) === rgb));
      }
      return out;
    },
    { id: BOOK, tries: TRIES },
  );
  report('one colour on a whole series', times.series);
  report('one colour on a whole row', times.row);
});
