// Undo and redo for the rooms (package P4c, check R9, decision 127): back step by step to the start, forward again to
// now, at most 100 steps back, and a new change after an undo forgets what was undone.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { HISTORY_LIMIT, recorded, redone, started, undone, type History } from './history';

const after = (values: readonly number[]) => values.reduce<History<number>>((h, v) => recorded(h, v), started(-1));
const times = <T>(n: number, f: (h: History<T>) => History<T>, h: History<T>) => Array.from({ length: n }).reduce<History<T>>((m) => f(m), h);

describe('R9 undo and redo', () => {
  it('nothing to undo or redo at the start: the same history comes back', () => {
    const h = started('room');
    expect(undone(h)).toBe(h);
    expect(redone(h)).toBe(h);
  });

  it('undo gives the value before, redo the value after', () => {
    const h = after([1, 2, 3]);
    expect(undone(h).now).toBe(2);
    expect(undone(undone(h)).now).toBe(1);
    expect(redone(undone(undone(h))).now).toBe(2);
    expect(redone(redone(undone(undone(h))))).toEqual(h);
  });

  it('the same value again is not a step', () => {
    const h = after([1, 2]);
    expect(recorded(h, h.now)).toBe(h);
  });

  it('a change after an undo forgets what was undone', () => {
    const h = recorded(undone(after([1, 2, 3])), 9);
    expect(h.future).toEqual([]);
    expect(redone(h)).toBe(h);
    expect(undone(h).now).toBe(2);
  });

  it('keeps the last 100 steps: undo stops at the 100th step back', () => {
    const values = Array.from({ length: 150 }, (_, i) => i);
    const h = after(values);
    expect(h.past).toHaveLength(HISTORY_LIMIT);
    const back = times(200, undone, h);
    expect(back.now).toBe(149 - HISTORY_LIMIT);
    expect(times(200, redone, back).now).toBe(149);
    expect(times(200, redone, back).past).toHaveLength(HISTORY_LIMIT);
  });

  it('promise: undo all the way gives the start, redo all the way gives now, for any steps up to 100', async () => {
    await fc.assert(
      fc.property(fc.array(fc.integer(), { maxLength: HISTORY_LIMIT }), fc.integer({ min: 0, max: 120 }), (values, k) => {
        const h = after(values.map((v, i) => v * 1000 + i)); // never the same value twice in a row
        const start = times(values.length, undone, h);
        expect(start.now).toBe(-1);
        expect(times(values.length, redone, start)).toEqual(h);
        // part of the way back and forward again also gives now
        expect(times(k, redone, times(k, undone, h))).toEqual(h);
      }),
    );
  });
});
