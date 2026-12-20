// How quickly carpentry shows (package P7a, spec W11): with 2,000 books in a saved room, from the press to the drawn
// frame that shows it — a bookcase moved with → on its plate, a row's space above it changed with its slider, and a
// row added. The budget is a step's (decision 138). The numbers are written to the test's log.
import { expect, test, type Page } from '@playwright/test';
import { openWithManyBooks } from './helpers/manyBooks';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

/** Decision 138 and spec W11: a piece of carpentry shows within the same 300 ms as a step. */
const STEP_MS = 300;
const BOOKS = 2000;
const TRIES = 5;

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });

/**
 * Opens the Library with 2,000 books never arranged, and saves the whole first arrangement with one step of the last
 * bookcase, not timed (P6 measures that first save). Why not the saved room of helpers/manyBooks.ts: it writes the parts
 * straight into the table, without the change log every real part has, and a part is rebuilt from its log when it
 * changes, so a bookcase written there would lose its name and room at its first change. Returns the last bookcase.
 */
async function open(page: Page): Promise<string> {
  test.setTimeout(180_000);
  await openWithManyBooks(page, { n: BOOKS, saved: false });
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(region(page).locator('[data-book]')).toHaveCount(BOOKS);
  const last = region(page).locator('[data-bookcase]').last(); // room on its right
  const id = (await last.getAttribute('data-bookcase'))!;
  await last.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.library [role="status"]')).toHaveText('Moved, with everything on it.');
  await expect(page.locator(`[data-bookcase="${id}"]`)).toBeVisible(); // still there, saved with everything
  await page.keyboard.press('Escape'); // the panel the plate opened: each test opens what it needs
  await addStopwatch(page);
  return id;
}

function report(name: string, times: readonly number[]): void {
  const words = `first ${Math.round(times[0]!)} ms; all ${inWords(times)} ms`;
  test.info().annotations.push({ type: 'W11', description: `${name}: ${words}` });
  console.log(`W11 ${BOOKS} books, ${name}: ${words}`);
  expect(judged(times)).toBeLessThan(STEP_MS);
}

test(`W11: with ${BOOKS} books, → on a bookcase's plate shows quickly`, { tag: '@speed' }, async ({ page }) => {
  const id = await open(page);
  const times = await page.evaluate(
    async ({ id, tries }) => {
      const plate = () => document.querySelector<HTMLElement>(`[data-bookcase="${id}"]`)!;
      const out: number[] = [];
      for (let i = 0; i < tries; i++) {
        plate().focus();
        const was = parseFloat(plate().style.left);
        const press = () => plate().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
        out.push(await window.stopwatch.time(press, () => parseFloat(plate().style.left) === was + 6));
      }
      return out;
    },
    { id, tries: TRIES },
  );
  report('a bookcase step', times);
});

test(`W11: with ${BOOKS} books, a row's space above it, let go, shows quickly`, { tag: '@speed' }, async ({ page }) => {
  const id = await open(page);
  await page.locator(`[data-bookcase="${id}"]`).click();
  await page.locator('.wood').getByRole('button', { name: /^Top shelf, / }).click();
  await expect(page.locator('.wood').getByRole('heading', { name: 'Top shelf' })).toBeVisible();
  const times = await page.evaluate(async (tries) => {
    const slider = () => [...document.querySelectorAll<HTMLLabelElement>('.wood__range')].find((l) => l.textContent!.startsWith('Space above it'))!.querySelector('input')!;
    const out: number[] = [];
    for (let i = 0; i < tries; i++) {
      const was = slider();
      const want = String(Number(was.value) + (i % 2 ? -8 : 8));
      const letGo = () => {
        was.value = want;
        was.dispatchEvent(new Event('change', { bubbles: true }));
      };
      out.push(await window.stopwatch.time(letGo, () => slider() !== was && slider().value === want)); // drawn again from what is stored
    }
    return out;
  }, TRIES);
  report('a row space change', times);
});

test(`W11: with ${BOOKS} books, Add a row shows quickly`, { tag: '@speed' }, async ({ page }) => {
  const id = await open(page);
  await page.locator(`[data-bookcase="${id}"]`).click();
  const title = page.locator('#wood-title');
  const times: number[] = [];
  for (let i = 0; i < TRIES; i++) {
    await expect(title).toHaveText('Bookcase');
    times.push(
      await page.evaluate(async () => {
        const add = () => [...document.querySelectorAll<HTMLButtonElement>('.wood button')].find((b) => b.textContent === 'Add a row at the bottom')!.click();
        // The new row is drawn, and chosen: the panel is now the row's, drawn in the same frame as the room.
        return window.stopwatch.time(add, () => document.querySelector('#wood-title')!.textContent === 'Bottom shelf');
      }),
    );
    await page.keyboard.press('Control+z'); // back to four rows, so the bookcase never grows too tall; the panel goes back to it
  }
  report('an added row', times);
});
