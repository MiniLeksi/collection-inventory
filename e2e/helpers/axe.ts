// The accessibility check (axe) on the screen as the owner sees it: once colour fades have finished. Straight after a
// press, a button is still fading to its new background while its text already has the new colour, and axe then
// reports text that is hard to read for a moment (bug B-020). Every axe check goes through here.
import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';

/** Waits for every running CSS transition to end. Animations are left alone: some never end. */
async function faded(page: Page): Promise<void> {
  await page.evaluate(() => Promise.allSettled(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished)));
}

/** What axe finds now, on the whole page or only inside `include` (a CSS selector). */
export async function scanAxe(page: Page, include?: string) {
  await faded(page);
  const builder = new AxeBuilder({ page });
  return (include ? builder.include(include) : builder).analyze();
}
