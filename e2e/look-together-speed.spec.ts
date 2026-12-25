// How quickly a change of the look of many chosen books shows (spec K16): with 2,000 books in a saved room and 30 of
// them chosen, from letting go of the thickness, and from a colour picked, to the drawn frame that shows it on the last
// of them. The budget is a step's (decision 138). The numbers are written to the test's log.
import { expect, test } from '@playwright/test';
import { openWithManyBooks } from './helpers/manyBooks';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

const [BOOKS, CHOSEN, TRIES] = [2000, 30, 5];

test(`K16: with ${BOOKS} books, a change to ${CHOSEN} chosen ones shows quickly`, { tag: '@speed' }, async ({ page }) => {
  test.setTimeout(120_000);
  await openWithManyBooks(page, { n: BOOKS, saved: true });
  await addStopwatch(page);
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  const books = page.getByRole('region', { name: 'The Library' }).locator('[data-book]');
  await expect(books).toHaveCount(BOOKS);
  await page.evaluate((count) => {
    for (const b of [...document.querySelectorAll<HTMLElement>('[data-book]')].slice(0, count)) {
      for (const type of ['pointerdown', 'pointerup']) b.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'mouse', bubbles: true }));
      b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
    }
  }, CHOSEN);
  await page.getByRole('button', { name: `${CHOSEN} chosen` }).click();
  await page.getByRole('button', { name: 'Change their look' }).click();
  await expect(page.locator('#wood-title')).toHaveText(`${CHOSEN} chosen`);
  await page.evaluate(() => window.stopwatch.quiet());
  const { thick, colours } = await page.evaluate(
    async ({ count, tries }) => {
      const last = () => [...document.querySelectorAll<HTMLElement>('[data-book]')][count - 1]!;
      const change = (el: HTMLInputElement, value: string) => {
        el.value = value;
        el.dispatchEvent(new Event('change', { bubbles: true }));
      };
      const [thick, colours]: [number[], number[]] = [[], []];
      for (let i = 0; i < tries; i++) {
        const w = i % 2 ? 22 : 18;
        thick.push(await window.stopwatch.time(() => change(document.querySelector<HTMLInputElement>('[data-control="w"]')!, String(w)), () => last().style.width === `${w}px`));
        const [hex, rgb] = i % 2 ? ['#104010', 'rgb(16, 64, 16)'] : ['#401010', 'rgb(64, 16, 16)'];
        const picker = [...document.querySelectorAll<HTMLLabelElement>('.wood__colour')].find((l) => l.textContent === 'Book colour')!.querySelector('input')!;
        colours.push(await window.stopwatch.time(() => change(picker, hex!), () => last().querySelector<HTMLElement>('.book__body')?.style.backgroundColor === rgb));
      }
      return { thick, colours };
    },
    { count: CHOSEN, tries: TRIES },
  );
  console.log(`K16 ${BOOKS} books, ${CHOSEN} chosen: thickness ${inWords(thick)} ms; colour ${inWords(colours)} ms`);
  expect(judged(thick)).toBeLessThan(300);
  expect(judged(colours)).toBeLessThan(300);
});
