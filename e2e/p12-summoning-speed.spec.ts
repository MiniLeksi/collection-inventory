// How quickly the Summoning answers (package P12, spec SU7): with 2,000 books, from a name picked to the drawn frame
// that shows it. One series is called (the common case) and a word that matches everything (the 200 most drawn).
// The budget is a room's step (decision 138). The numbers are written to the test's log.
import { expect, test, type Page } from '@playwright/test';
import { manyBooks } from './helpers/manyBooks';
import { seedCollection } from './helpers/seedCollection';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the rooms (spec L1)');

const STEP_MS = 300;
const BOOKS = 2000;
/** The pause before a typed name is answered (the screen's own). */
const PAUSE_MS = 250;

async function open(page: Page): Promise<void> {
  test.setTimeout(120_000);
  await seedCollection(page, manyBooks(BOOKS));
  await page.evaluate(() => localStorage.setItem('shelf-rooms', 'on'));
  await page.reload();
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.getByRole('region', { name: 'The Library' })).toBeVisible();
  await page.getByRole('navigation', { name: 'Rooms' }).getByRole('button', { name: 'The Summoning' }).click();
  await expect(page.getByRole('searchbox', { name: 'Call a name' })).toBeFocused();
  await addStopwatch(page);
}

for (const [what, typed] of [
  ['one series', 'Monster 3'],
  ['a word everything has', 'manga'],
] as const) {
  test(`SU7: with ${BOOKS} books, ${what} shows quickly`, { tag: '@speed' }, async ({ page }) => {
    await open(page);
    const times = await page.evaluate(
      async ({ typed, tries }) => {
        const field = document.querySelector<HTMLInputElement>('.hall__call input')!;
        const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
        const type = (value: string) => {
          set.call(field, value);
          field.dispatchEvent(new Event('input', { bubbles: true }));
        };
        const count = () => document.querySelectorAll('[data-summoned]').length;
        const out: number[] = [];
        for (let i = 0; i < tries; i++) {
          out.push(await window.stopwatch.time(() => type(typed), () => count() > 0));
          await window.stopwatch.time(() => type(''), () => count() === 0);
        }
        return out;
      },
      { typed, tries: 5 },
    );
    const work = times.map((t) => t - PAUSE_MS);
    const words = `first ${Math.round(work[0]!)} ms after the pause; all ${inWords(work)} ms`;
    test.info().annotations.push({ type: 'SU7', description: `${what}: ${words}` });
    console.log(`SU7 ${BOOKS} books, ${what}: ${words}`);
    expect(judged(work)).toBeLessThan(STEP_MS);
  });
}

test(`SU7: with ${BOOKS} books, a press shows where it stands quickly`, { tag: '@speed' }, async ({ page }) => {
  await open(page);
  await page.getByRole('searchbox', { name: 'Call a name' }).fill('Monster 3');
  await expect(page.locator('[data-summoned]').first()).toBeVisible();
  const times = await page.evaluate(async (tries) => {
    const things = [...document.querySelectorAll<HTMLButtonElement>('[data-summoned]')];
    const card = () => document.querySelector('.hall__card [role="status"]')?.textContent ?? '';
    const close = () => [...document.querySelectorAll<HTMLButtonElement>('.hall__card button')].find((b) => b.textContent === 'Close')!.click();
    const out: number[] = [];
    for (let i = 0; i < tries; i++) {
      out.push(await window.stopwatch.time(() => things[i]!.click(), () => card().startsWith('In the')));
      await window.stopwatch.time(close, () => !card());
    }
    return out;
  }, 5);
  const words = `first ${Math.round(times[0]!)} ms; all ${inWords(times)} ms`;
  test.info().annotations.push({ type: 'SU7', description: `where it stands: ${words}` });
  console.log(`SU7 ${BOOKS} books, where it stands: ${words}`);
  expect(judged(times)).toBeLessThan(STEP_MS);
});
