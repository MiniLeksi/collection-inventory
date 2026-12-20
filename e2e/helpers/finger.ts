// One finger through the browser's own touch input (Chrome DevTools), so the page sees real touch pointers.
import type { Page } from '@playwright/test';

interface Point {
  x: number;
  y: number;
}

export async function finger(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number, y: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  return {
    /** Puts the finger down at `from`, rests it, and slides it to `to`; it stays down until `lift`. */
    async slide(from: Point, to: Point, { restMs }: { restMs: number }) {
      await send('touchStart', from.x, from.y);
      await page.waitForTimeout(restMs);
      for (let i = 1; i <= 12; i++) await send('touchMove', from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12);
    },
    lift: () => send('touchEnd', 0, 0),
  };
}
