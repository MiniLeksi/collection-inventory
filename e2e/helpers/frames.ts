// Every drawn frame timed in the page while something is carried, for the speed tests of dragging (spec M16, MT9).
import type { Page } from '@playwright/test';

/** Starts timing every frame in the page; the returned function stops and gives the times between frames. */
export async function frameClock(page: Page) {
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
