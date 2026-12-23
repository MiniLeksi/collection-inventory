// Coming closer keeps the point zoomed to in its place (spec Z3). The rest is tried in a real browser
// (e2e/library-zoom.spec.ts): jsdom has no sizes and does not scroll.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { climbed, scrollFor } from './closer';

const within = (min: number, max: number) => fc.double({ min, max, noNaN: true });

describe('where a zoom scrolls to (Z3)', () => {
  it('keeps what was under the point there', async () => {
    expect(scrollFor({ scroll: 0, at: 300, from: 1, to: 2 })).toBe(300);
    expect(scrollFor({ scroll: 1000, at: 0, from: 0.5, to: 1 })).toBe(2000);
    await fc.assert(
      fc.property(fc.record({ scroll: within(0, 40000), at: within(0, 3000), from: within(0.1, 3), to: within(0.1, 3) }), ({ scroll, at, from, to }) => {
        const next = scrollFor({ scroll, at, from, to });
        expect((next + at) / to).toBeCloseTo((scroll + at) / from, 5);
        expect(scrollFor({ scroll: next, at, from: to, to: from })).toBeCloseTo(scroll, 4);
      }),
    );
  });
});

describe('Shift with the wheel (Z4)', () => {
  const stage = (height: number) => Object.defineProperties(document.createElement('div'), { scrollHeight: { value: height }, clientHeight: { value: 400 } });
  const turn = (init: WheelEventInit) => new WheelEvent('wheel', { cancelable: true, ...init });

  it('goes up and down only while the room is taller than its stage, however the browser tells of it', () => {
    const tall = stage(800);
    expect(climbed(tall, turn({ shiftKey: true, deltaY: 120 }))).toBe(true);
    expect(climbed(tall, turn({ shiftKey: true, deltaX: 30 }))).toBe(true);
    expect(tall.scrollTop).toBe(150);
    expect(climbed(tall, turn({ deltaY: 120 }))).toBe(false);
    expect(climbed(tall, turn({ shiftKey: true, ctrlKey: true, deltaY: 120 }))).toBe(false);
    expect(climbed(stage(400.6), turn({ shiftKey: true, deltaY: 120 }))).toBe(false);
    expect(tall.scrollTop).toBe(150);
  });
});
