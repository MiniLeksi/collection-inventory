// Where a sitting figure is and how much of it hangs down (spec FP8 to FP10), without a room: its size on the shelf, the
// box its picture is drawn in, and the seat looked for in a picture.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { drawnBox, dropOf, seatIn } from './sitting';
import { looked, pictured, sizeOf, type Thing } from './things';
import { FLOOR } from './wall';

const figure: Thing = { id: 'f', shape: 'figure', name: 'Orlok', w: 60, h: 100 };
const sitting = looked(figure, { sit: 0.4 });

describe('FP8 the room a sitting figure takes', () => {
  it('on a shelf only what is above the edge, as wide as before; its picture keeps its size', () => {
    expect(sizeOf(sitting, { pose: 'stand', on: 'c1:s1' })).toEqual([60, 60]);
    expect(sizeOf(sitting, { pose: 'stand' })).toEqual([60, 60]); // in the hand
    expect(pictured(sitting, {})).toEqual({ w: 60, h: 100 });
    expect(sizeOf(looked(figure, { sit: 0.4, k: 2, ratio: 1 }), { pose: 'stand' })).toEqual([120, 72]);
  });

  it('on the floor, lying or leaning it is whole', () => {
    expect(sizeOf(sitting, { pose: 'stand', on: 'floor' })).toEqual([60, 100]);
    expect(sizeOf(sitting, { pose: 'flat', on: 'c1:s1' })).toEqual([100, 60]);
    expect(sizeOf(sitting, { pose: 'stand', on: 'c1:s1', angle: 10 })).toEqual(sizeOf(figure, { pose: 'stand', angle: 10 }));
  });

  it('only a figure sits: a book, a Pop and a decoration keep their size', () => {
    for (const shape of ['book', 'pop', 'decoration'] as const) expect(sizeOf(looked({ ...figure, shape }, { sit: 0.4 }), { pose: 'stand' })).toEqual([60, 100]);
  });
});

describe('FP8 and FP10 where its picture is drawn', () => {
  const at = (foot: number, h = 100) => ({ box: { x: 10, y: foot - h * 0.6, w: 60, h: h * 0.6 }, size: { w: 60, h } });

  it('hangs down over the edge by its share', () => {
    const { box, size } = at(300);
    const drop = dropOf({ box, size });
    expect(drop).toBe(40);
    expect(drawnBox({ box, size, drop })).toEqual({ x: 10, y: 240, w: 60, h: 100 });
  });

  it('its feet come no lower than the floor in front of the furniture; then it sits higher', () => {
    const { box, size } = at(796, 200);
    const drop = dropOf({ box, size })!;
    const drawn = drawnBox({ box, size, drop });
    expect(drawn.y + drawn.h).toBeGreaterThan(FLOOR);
    expect(drawn.y + drawn.h).toBeLessThan(FLOOR + 32); // where the room's picture ends
    expect(drawn.h).toBe(200);
  });

  it('one that does not sit is drawn where it stands', () => {
    const box = { x: 0, y: 200, w: 60, h: 100 };
    expect(dropOf({ box, size: { w: 60, h: 100 } })).toBeUndefined();
    expect(drawnBox({ box, size: { w: 60, h: 100 } })).toBe(box);
  });
});

describe('FP9 the seat in a picture', () => {
  /** How wide each row is, from the top: so many rows of each width. */
  const rows = (...parts: Array<[number, number]>) => parts.flatMap(([n, wide]) => Array.from({ length: n }, () => wide));

  it('is under the lowest wide place: head, shoulders, lap, then a leg', () => {
    expect(seatIn(rows([15, 20], [25, 45], [18, 70], [42, 25]))).toBeCloseTo(0.42, 2);
  });

  it('two legs side by side are still legs, and a shoe wider than the leg is not a seat', () => {
    expect(seatIn(rows([20, 25], [40, 80], [35, 40], [5, 46]))).toBeCloseTo(0.4, 2);
  });

  it('empty rows round the figure count: they are part of the picture', () => {
    expect(seatIn(rows([10, 0], [40, 70], [30, 20], [20, 0]))).toBeCloseTo(0.5, 2);
  });

  it('has none where nothing hangs, in a photo with its background, or in an empty picture', () => {
    expect(seatIn(rows([20, 30], [80, 60]))).toBeUndefined(); // stands on a wide base
    expect(seatIn(rows([100, 100]))).toBeUndefined();
    expect(seatIn(rows([100, 0]))).toBeUndefined();
    expect(seatIn([])).toBeUndefined();
  });

  it('is always a share a figure can hang by', () => {
    fc.assert(
      fc.property(fc.array(fc.integer({ min: 0, max: 100 }), { maxLength: 120 }), (widths) => {
        const seat = seatIn(widths);
        if (seat !== undefined) expect(seat >= 0.05 && seat <= 0.75).toBe(true);
      }),
    );
  });
});
