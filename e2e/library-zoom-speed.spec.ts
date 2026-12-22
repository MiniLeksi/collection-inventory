// Zooming in the Library with 2,000 books (spec Z7): a step of the zoom, and walking along the wall close by and from
// afar. The numbers are written to the test's log.
import { expect, test, type Page } from '@playwright/test';
import { openWithManyBooks } from './helpers/manyBooks';
import { addStopwatch, inWords } from './helpers/stopwatch';

test.skip(({ isMobile }) => isMobile, 'The phone never shows the Library (spec L1)');

/** A step is one press: it may take a moment, but not feel like waiting. */
const STEP_MS = 300;
/** Walking close by keeps the numbers of L11. From the furthest, twice as much of the wall is drawn: less is asked. */
const LIMITS = { '200 %': { fps: 45, longest: 50 }, '50 %': { fps: 25, longest: 100 } };

/** Milliseconds until the wall is drawn anew for each press of + (true) or − (false). */
const steps = (page: Page, ways: boolean[]) =>
  page.evaluate(async (ways) => {
    const room = document.querySelector<HTMLElement>('.room')!;
    const tries: number[] = [];
    for (const closer of ways) {
      const was = room.dataset.scale;
      tries.push(await window.stopwatch.time(() => document.querySelector<HTMLButtonElement>(`[aria-label="Zoom ${closer ? 'in' : 'out'}"]`)!.click(), () => room.dataset.scale !== was));
    }
    return tries;
  }, ways);

/** The time between frames along 8,000 pixels of the wall, a tenth of the window each frame. */
const walking = (page: Page) =>
  page.evaluate(async () => {
    const room = document.querySelector<HTMLElement>('.room')!;
    room.scrollLeft = 0;
    await window.stopwatch.quiet();
    const stamps: number[] = [];
    const end = Math.min(8000, room.scrollWidth - room.clientWidth - 1);
    await new Promise<void>((done) => {
      const frame = (now: number) => {
        stamps.push(now);
        if (room.scrollLeft >= end) return done();
        room.scrollLeft += room.clientWidth / 10;
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
    return stamps.slice(1).map((t, i) => t - stamps[i]!);
  });

test('Z7: with 2,000 books each step of the zoom is quick, and walking stays smooth close by and from afar', { tag: '@speed' }, async ({ page }) => {
  test.setTimeout(120_000);
  await openWithManyBooks(page, { n: 2000, saved: true });
  await addStopwatch(page);
  await page.getByRole('button', { name: 'Library', exact: true }).click();
  await expect(page.locator('.room [data-book]')).toHaveCount(2000);
  const close = await steps(page, [true, true, true, true]);
  const near = await walking(page);
  const back = await steps(page, [false, false, false, false, false, false]);
  const walks = { '200 %': near, '50 %': await walking(page) };
  console.log(`Z7 2000 books: closer ${inWords(close)} ms, back ${inWords(back)} ms`);
  for (const at of ['200 %', '50 %'] as const) {
    const frames = walks[at];
    const fps = frames.length / (frames.reduce((a, b) => a + b, 0) / 1000);
    const [longest, nextLongest] = frames.toSorted((a, b) => b - a);
    console.log(`Z7 walking at ${at}: ${Math.round(fps)} frames a second, longest frames ${Math.round(longest!)} and ${Math.round(nextLongest!)} ms`);
    expect(fps).toBeGreaterThanOrEqual(LIMITS[at].fps);
    expect(nextLongest).toBeLessThan(LIMITS[at].longest);
  }
  // One hiccup is allowed, as elsewhere.
  expect([...close, ...back].toSorted((a, b) => b - a)[1]).toBeLessThan(STEP_MS);
});
