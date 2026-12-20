// @vitest-environment node
// Which stretch of the wall is drawn (spec L12, package P5b).
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { EVERYWHERE, isNear, NOWHERE, nearSpan, STEP } from './near';

describe('the stretch of wall that is drawn (L12)', () => {
  it('L12: the window, and half a window either side, rounded out to whole steps', () => {
    // 1,000 pixels at half scale is 2,000 units of wall from 3,000: drawn from 2,000 to 6,000.
    expect(nearSpan({ scrollLeft: 1500, clientWidth: 1000, scale: 0.5 })).toEqual({ from: 2000, to: 6000 });
    expect(nearSpan({ scrollLeft: 0, clientWidth: 1000, scale: 1 })).toEqual({ from: -500, to: 1500 });
  });

  it('L12: a window that has no width or scale yet (no layout) draws everything', () => {
    for (const view of [{ clientWidth: 0, scale: 1 }, { clientWidth: 800, scale: 0 }, { clientWidth: Number.NaN, scale: 1 }]) {
      expect(nearSpan({ scrollLeft: 0, ...view })).toEqual(EVERYWHERE);
    }
    expect(isNear(EVERYWHERE, 1e9, 30)).toBe(true);
  });

  it('L12: before it is measured nothing is drawn', () => {
    expect(isNear(NOWHERE, 0, 30)).toBe(false);
    expect(isNear(NOWHERE, -10, 30)).toBe(false);
  });

  it('L12: a thing touching either end of the stretch is drawn; one a unit beyond is not', () => {
    const span = { from: 1000, to: 2000 };
    expect([isNear(span, 970, 30), isNear(span, 2000, 30), isNear(span, 969, 30), isNear(span, 2001, 30)]).toEqual([true, true, false, false]);
  });

  it('L12: whatever is in the window is always drawn, and the stretch changes only at whole steps', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 0, max: 40000 }), fc.integer({ min: 300, max: 3000 }), fc.double({ min: 0.2, max: 1.5, noNaN: true }), (scrollLeft, clientWidth, scale) => {
        const span = nearSpan({ scrollLeft, clientWidth, scale });
        expect(span.from).toBeLessThanOrEqual(scrollLeft / scale);
        expect(span.to).toBeGreaterThanOrEqual((scrollLeft + clientWidth) / scale);
        expect(Math.abs(span.from % STEP)).toBe(0);
        expect(Math.abs(span.to % STEP)).toBe(0);
        // Never more than two windows and two steps: far bookcases are never drawn.
        expect(span.to - span.from).toBeLessThanOrEqual((2 * clientWidth) / scale + 2 * STEP);
      }),
    );
  });
});
