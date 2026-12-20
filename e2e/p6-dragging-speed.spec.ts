// How smoothly a book follows the mouse (package P6 stage 2, spec M16, plan section 7): a book is picked up and carried
// along the shelves in small mouse steps, with 200, 1,000 and 2,000 books in a saved room, while every drawn frame is
// timed in the page; then how long letting go takes until the book is drawn in its new place. Numbers go to the log.
import { expect, test, type Page } from '@playwright/test';
import { openWithManyBooks } from './helpers/manyBooks';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

/** Plan section 7: about 60 frames a second with 200 books, at least 45 with 2,000; no frame over 50 ms but one. */
const FRAMES_A_SECOND = { 200: 55, 1000: 45, 2000: 45 } as const;
const LONGEST_FRAME_MS = 50;
/** Letting go is one more change, saved as a step is (decision 138): drawn in its place within 300 ms. */
const LANDED_MS = 300;

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });

/** Starts timing every frame in the page; the returned function stops and gives the times between frames. */
async function frameClock(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { frames_: number[]; framesOn: boolean };
    w.frames_ = [];
    w.framesOn = true;
    const tick = (now: number) => {
      w.frames_.push(now);
      if (w.framesOn) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  return () =>
    page.evaluate(() => {
      const w = window as unknown as { frames_: number[]; framesOn: boolean };
      w.framesOn = false;
      return w.frames_.slice(1).map((t, i) => t - w.frames_[i]!);
    });
}

/** The last book of the wall (the shelves before it are full; it has room on its right), at the far end in view. */
async function lastBook(page: Page) {
  await region(page).evaluate((el) => (el.scrollLeft = el.scrollWidth));
  const book = region(page).locator('[data-book]').last();
  await expect(book.locator('.book__body')).toHaveCount(1);
  return { book, id: (await book.getAttribute('data-book'))! };
}

/** Carries the book over the shelves to the left and back, in steps of a few pixels, ending 30 pixels right of it. */
async function carrying(page: Page) {
  const { book, id } = await lastBook(page);
  const r = (await book.boundingBox())!;
  const at = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  const stop = await frameClock(page);
  await page.mouse.move(at.x - 260, at.y - 30, { steps: 60 });
  await page.mouse.move(at.x - 260, at.y + r.height * 2, { steps: 40 });
  await page.mouse.move(at.x + 30, at.y, { steps: 60 });
  const frames = await stop();
  await expect(page.locator('.drag__outline')).toHaveCount(1);
  return { frames, id, left: await book.evaluate((b) => b.style.left) };
}

/** Milliseconds from letting go to the frame where the book is drawn in its new place, not carried. */
function landing(page: Page, { id, left }: { id: string; left: string }): Promise<number> {
  return page.evaluate(
    ({ id, left }) =>
      window.stopwatch.time(
        () => window.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, pointerType: 'mouse', bubbles: true })),
        () => !document.querySelector('.drag') && document.querySelector<HTMLElement>(`[data-book="${id}"]`)!.style.left !== left,
      ),
    { id, left },
  );
}

for (const n of [200, 1000, 2000] as const) {
  test(`M16: with ${n} books, a carried book follows the mouse smoothly and lands quickly`, { tag: '@speed' }, async ({ page }) => {
    test.setTimeout(120_000);
    await openWithManyBooks(page, { n, saved: true });
    await addStopwatch(page);
    await page.getByRole('button', { name: 'Library', exact: true }).click();
    await expect(region(page).locator('[data-book]')).toHaveCount(n);
    await page.evaluate(() => window.stopwatch.quiet());
    const lands: number[] = [];
    const all: number[] = [];
    for (let i = 0; i < 3; i++) {
      const { frames, id, left } = await carrying(page);
      all.push(...frames);
      lands.push(await landing(page, { id, left }));
      await page.mouse.up();
      await page.keyboard.press('Control+z'); // back where it was for the next try
      await expect.poll(() => page.locator(`[data-book="${id}"]`).evaluate((b) => b.style.left)).toBe(left);
    }
    const seconds = all.reduce((a, b) => a + b, 0) / 1000;
    const [longest, nextLongest] = all.toSorted((a, b) => b - a);
    const words = `carrying ${Math.round(all.length / seconds)} frames a second over ${all.length} frames, longest frames ${Math.round(longest!)} and ${Math.round(nextLongest ?? 0)} ms; landing ${inWords(lands)} ms`;
    test.info().annotations.push({ type: 'M16', description: words });
    console.log(`M16 ${n} books: ${words}`);
    expect(all.length / seconds).toBeGreaterThanOrEqual(FRAMES_A_SECOND[n]);
    expect(nextLongest ?? 0).toBeLessThan(LONGEST_FRAME_MS);
    expect(judged(lands)).toBeLessThan(LANDED_MS);
  });
}
