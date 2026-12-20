// How long a change takes to reach the screen, for the speed tests (spec F6, P6, P8; decision 133, B-015). A test
// starts from a quiet page, stops at the first drawn frame that shows the change and takes several tries. Judged are
// the first try (what the owner feels the first time) and the middle one (so that one later hiccup of the machine does
// not fail it). Such tests carry the tag @speed, so playwright.config.ts runs them alone.
import type { Page } from '@playwright/test';

/** Lives in the page, as `window.stopwatch`, once `addStopwatch` has run. */
export interface Stopwatch {
  /** Puts `value` into the field at `selector`, as typing would. */
  type(selector: string, value: string): void;
  /** Waits until earlier work (loading, drawing, a change before this one) is over. */
  quiet(): Promise<void>;
  /** Milliseconds from `act` to the end of drawing the first frame in which `shown` is true; fails after 5 s. */
  time(act: () => void, shown: () => boolean): Promise<number>;
}

declare global {
  interface Window {
    stopwatch: Stopwatch;
  }
}

/** Puts the stopwatch into the open page. Call it again after a reload. */
export async function addStopwatch(page: Page): Promise<void> {
  await page.evaluate(() => {
    const GIVE_UP_MS = 5000;
    const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    // A message posted during a frame is delivered only after that frame has been laid out and drawn.
    const drawn = () =>
      new Promise<void>((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = () => resolve();
        channel.port2.postMessage(null);
      });
    const stopwatch: Stopwatch = {
      type(selector, value) {
        const field = document.querySelector<HTMLInputElement>(selector)!;
        // React only notices a value set through the input's own setter, followed by the event typing would send.
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value);
        field.dispatchEvent(new Event('input', { bubbles: true }));
      },
      async quiet() {
        await document.fonts.ready;
        // The app may put a long list on the page a while after the change that asked for it, and drawing it comes
        // later still. So: rounds of "idle, then two drawn frames" until one passes with nothing changed on the page.
        let changed = true;
        const watcher = new MutationObserver(() => (changed = true));
        watcher.observe(document.body, { subtree: true, childList: true, attributes: true, characterData: true });
        while (changed) {
          changed = false;
          await new Promise<void>((resolve) => requestIdleCallback(() => resolve(), { timeout: GIVE_UP_MS }));
          for (let i = 0; i < 2; i++) {
            await nextFrame();
            await drawn();
          }
        }
        watcher.disconnect();
      },
      async time(act, shown) {
        await stopwatch.quiet();
        const start = performance.now();
        act();
        do {
          await nextFrame();
          if (performance.now() - start > GIVE_UP_MS) throw new Error('the change never showed on the screen');
        } while (!shown());
        await drawn();
        return performance.now() - start;
      },
    };
    window.stopwatch = stopwatch;
  });
}

/**
 * The time the limit is held against, in milliseconds: the first try or the middle one (the upper middle for an even
 * number of them), whichever is slower.
 */
export function judged(tries: readonly number[]): number {
  const middle = [...tries].sort((a, b) => a - b)[Math.floor(tries.length / 2)]!;
  return Math.max(tries[0]!, middle);
}

/** "41 (tries 40 41 39 80 41)", for the test's log: the GitHub run shows how close to its limit each time is. */
export function inWords(tries: readonly number[]): string {
  return `${Math.round(judged(tries))} (tries ${tries.map(Math.round).join(' ')})`;
}
