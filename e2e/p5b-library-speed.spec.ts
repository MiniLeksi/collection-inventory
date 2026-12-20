// The Library's speed with many books (package P5b, spec L11, plan section 7): opening it, walking along the wall,
// and jumping to its far end, with 200, 1,000 and 2,000 books, first as nobody has arranged them and then as a saved
// room. Dragging is measured in e2e/p6-dragging-speed.spec.ts. The numbers are written to the test's log.
import { expect, test, type Page } from '@playwright/test';
import { openWithManyBooks } from './helpers/manyBooks';
import { addStopwatch, inWords, judged } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

/** Plan section 7, "the whole wall, 2,000 books": under 0.7 s, held here for opening and for jumping to the far end. */
const WHOLE_WALL_MS = 700;
/** While walking: at least 45 frames a second (the prototype's number), and no frame over 50 ms but one. */
const FRAMES_A_SECOND = 45;
const LONGEST_FRAME_MS = 50;

const region = (page: Page) => page.getByRole('region', { name: 'The Library' });

/** Milliseconds from pressing Library until every book is on the page and the books in view are drawn. Three tries. */
async function opening(page: Page, n: number): Promise<number[]> {
  const tries: number[] = [];
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: /^Series/ }).click();
    await expect(region(page)).toHaveCount(0);
    const time = page.evaluate(
      (n) =>
        window.stopwatch.time(
          () => [...document.querySelectorAll<HTMLButtonElement>('nav button')].find((b) => b.textContent?.trim() === 'Library')!.click(),
          () => document.querySelectorAll('[data-book]').length === n && !!document.querySelector('[data-book] .book__body'),
        ),
      n,
    );
    tries.push(await time);
  }
  return tries;
}

/** The time between frames while the wall is walked along, a tenth of the window each frame, from end to end. */
async function walking(page: Page): Promise<number[]> {
  return page.evaluate(async () => {
    const room = document.querySelector<HTMLElement>('[role="region"][aria-label="The Library"]')!;
    room.scrollLeft = 0;
    await window.stopwatch.quiet();
    const stamps: number[] = [];
    await new Promise<void>((done) => {
      const frame = (now: number) => {
        stamps.push(now);
        if (room.scrollLeft + room.clientWidth >= room.scrollWidth - 1) return done();
        room.scrollLeft += room.clientWidth / 10;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    return stamps.slice(1).map((t, i) => t - stamps[i]!);
  });
}

/** Milliseconds from jumping to the far end of the wall until the last book there is drawn. Three tries. */
async function jumping(page: Page): Promise<number[]> {
  return page.evaluate(async () => {
    const room = document.querySelector<HTMLElement>('[role="region"][aria-label="The Library"]')!;
    const last = () => [...document.querySelectorAll('[data-book]')].at(-1)!;
    const tries: number[] = [];
    for (let i = 0; i < 3; i++) {
      room.scrollLeft = 0;
      // Back at the start, the far end must be undrawn again before the jump, or the jump would cost nothing. With few
      // books the whole wall may be near the window: then it stays drawn (a second at most is waited).
      for (let frame = 0; frame < 60 && last().querySelector('.book__body'); frame++) await new Promise(requestAnimationFrame);
      tries.push(await window.stopwatch.time(() => (room.scrollLeft = room.scrollWidth), () => !!last().querySelector('.book__body')));
    }
    return tries;
  });
}

for (const saved of [false, true]) {
  for (const n of [200, 1000, 2000]) {
    test(`L11: with ${n} books ${saved ? 'in a saved room' : 'not arranged yet'}, the Library opens, walks and jumps quickly`, { tag: '@speed' }, async ({ page }) => {
      test.setTimeout(120_000);
      await openWithManyBooks(page, { n, saved });
      await addStopwatch(page);
      const open = await opening(page, n);
      const frames = await walking(page);
      const jump = await jumping(page);
      const seconds = frames.reduce((a, b) => a + b, 0) / 1000;
      const [longest, nextLongest] = frames.toSorted((a, b) => b - a);
      const words = `open ${inWords(open)} ms; walking ${Math.round(frames.length / seconds)} frames a second, longest frames ${Math.round(longest!)} and ${Math.round(nextLongest ?? 0)} ms; jump ${inWords(jump)} ms`;
      test.info().annotations.push({ type: 'L11', description: words });
      console.log(`L11 ${n} books${saved ? ' saved' : ''}: ${words}`);
      expect(judged(open)).toBeLessThan(WHOLE_WALL_MS);
      expect(judged(jump)).toBeLessThan(WHOLE_WALL_MS);
      expect(frames.length / seconds).toBeGreaterThanOrEqual(FRAMES_A_SECOND);
      expect(nextLongest ?? 0).toBeLessThan(LONGEST_FRAME_MS);
    });
  }
}
