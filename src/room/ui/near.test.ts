// @vitest-environment node
// Which stretch of the wall is drawn (spec L12, package P5b).
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { EVERYWHERE, isNear, NearWatch, NOWHERE, nearSpan, STEP } from './near';

describe('the stretch of wall that is drawn (L12)', () => {
  it('L12: the window, and half a window either side, rounded out to whole steps', () => {
    // 1,000 pixels at half scale is 2,000 units of wall from 3,000: drawn from 2,000 to 6,000.
    expect(nearSpan({ scrollLeft: 1500, clientWidth: 1000, scale: 0.5 })).toEqual({ from: 2000, to: 6000 });
    expect(nearSpan({ scrollLeft: 0, clientWidth: 1000, scale: 1 })).toEqual({ from: -1000, to: 2000 });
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

describe('telling what comes near and what goes (B-033)', () => {
  /** `n` books of 30 units side by side, each keeping what it was told. */
  const watched = (n: number) => {
    const near = new NearWatch();
    const told: Array<[number, boolean]> = [];
    const stop = Array.from({ length: n }, (_, i) => near.watch({ x: i * 30, w: 30, tell: (is) => told.push([i, is]) }));
    const since = () => told.splice(0);
    return { near, stop, since };
  };

  it('B-033: walking tells only the books that come near or go, never the other thousands', () => {
    const { near, since } = watched(2000);
    expect(since().some(([, is]) => is)).toBe(false); // nothing is near before the wall is measured
    near.walkTo({ from: 0, to: 2985 });
    expect(since()).toEqual(Array.from({ length: 100 }, (_, i) => [i, true]));
    near.walkTo({ from: 45, to: 3075 });
    expect(since()).toEqual([[0, false], [100, true], [101, true], [102, true]]);
    near.walkTo({ from: 45, to: 3075 });
    expect(since()).toEqual([]);
  });

  it('a book is told at once where it stands when it starts to watch, and nothing after it stops', () => {
    const { near, stop, since } = watched(1);
    near.walkTo({ from: 0, to: 500 });
    const late: boolean[] = [];
    near.watch({ x: 100, w: 30, tell: (is) => late.push(is) });
    const far: boolean[] = [];
    near.watch({ x: 900, w: 30, tell: (is) => far.push(is) });
    expect([late, far]).toEqual([[true], [false]]);
    since();
    stop[0]!();
    near.walkTo(NOWHERE);
    expect([since(), late]).toEqual([[], [true, false]]);
  });

  it('after any walk every book knows exactly whether it is near', async () => {
    await fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: -500, max: 7000 }), fc.integer({ min: 0, max: 3000 })), { minLength: 1, maxLength: 12 }), (walk) => {
        const near = new NearWatch();
        const knows = Array.from({ length: 200 }, () => false);
        knows.forEach((_, i) => near.watch({ x: i * 30, w: 30, tell: (is) => (knows[i] = is) }));
        for (const [from, w] of walk) {
          near.walkTo({ from, to: from + w });
          expect(knows).toEqual(knows.map((_, i) => isNear({ from, to: from + w }, i * 30, 30)));
        }
      }),
    );
  });
});
