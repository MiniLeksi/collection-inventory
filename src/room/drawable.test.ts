// @vitest-environment node
// Which saved places can be drawn, with many books (spec L3 and L11, package P5b): the same answer as checking every
// place against every other one, and work that grows with the number of books, not with its square.
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { Bookcase } from './bookcase';
import { drawable } from './drawable';
import { Placer } from './place';
import { shelve } from './shelving';
import { layoutOf, type Layout } from './support';
import type { Pose, Spot, Spots, Thing } from './things';
import type { Wall } from './wall';

/** drawable as P5a wrote it: each place tried against the whole room drawn so far. The answer to match. */
function everyAgainstEvery(L: Layout, spots: Spots): { spots: Spots; hidden: string[] } {
  const depthOf = (id: string) => {
    let on = spots[id]!.on;
    for (let depth = 0; depth < 40; depth++) {
      if (L.board(on)) return depth;
      if (!spots[on]) break;
      on = spots[on]!.on; // looked up just above
    }
    return Infinity;
  };
  const depth = new Map(Object.keys(spots).map((id) => [id, depthOf(id)]));
  const order = [...depth.keys()].sort((a, b) => depth.get(a)! - depth.get(b)! || (a < b ? -1 : 1));
  let shown: Spots = {};
  const hidden: string[] = [];
  for (const id of order) {
    const spot = spots[id]!;
    const held = !!L.board(spot.on) || !!shown[spot.on];
    const trial = { ...shown, [id]: spot };
    if (held && new Placer(L).fits(trial, [id])) shown = trial;
    else hidden.push(id);
  }
  return { spots: shown, hidden };
}

const wallOf = (bookcases: Bookcase[]): Wall => ({ room: 'lib', bookcases, shelves: [{ id: 'w1', x: 300, y: 300, w: 400, name: 'Wall shelf' }], built: { bay: 0, box: 0 } });

const aThing = fc.record({
  shape: fc.constantFrom<Thing['shape']>('book', 'book', 'book', 'figure', 'decoration'),
  w: fc.oneof(fc.integer({ min: 10, max: 90 }), fc.constantFrom(0.5, 1e6, 1e300)),
  h: fc.oneof(fc.integer({ min: 40, max: 170 }), fc.constantFrom(1e6)),
});
const aSpot = (ids: readonly string[]) =>
  fc.record({
    // Mostly on a board, so that many are drawn and many cover each other; some on a thing, or on nothing.
    on: fc.oneof({ arbitrary: fc.constantFrom('c1:s1', 'c1:s2', 'c1:s4', 'c2:s1', 'c2:s3', 'floor', 'w1'), weight: 4 }, { arbitrary: fc.constantFrom(...ids, 'nowhere'), weight: 1 }),
    x: fc.oneof(fc.integer({ min: -60, max: 900 }), fc.double({ min: -1e4, max: 1e4, noNaN: true })),
    pose: fc.constantFrom<Pose>('stand', 'stand', 'face', 'flat'),
    angle: fc.constantFrom(undefined, undefined, -12, 9),
  });

/** A random room: two bookcases (perhaps overlapping), a wall shelf, and up to 40 things anywhere, on anything. */
const aRoom = fc
  .record({ second: fc.integer({ min: 0, max: 2400 }), things: fc.array(aThing, { minLength: 1, maxLength: 40 }) })
  .chain(({ second, things }) => {
    const ids = things.map((_, i) => `t${i}`);
    return fc.record({ second: fc.constant(second), things: fc.constant(things), spots: fc.tuple(...ids.map(() => aSpot(ids))) });
  })
  .map(({ second, things, spots }) => {
    const made = new Map(things.map((t, i): [string, Thing] => [`t${i}`, { id: `t${i}`, name: `t${i}`, ...t, ...(t.shape === 'figure' ? { views: [{ w: t.w, h: t.h }] } : {}) }]));
    const L = layoutOf(wallOf([{ id: 'c1', x: 0, name: 'One' }, { id: 'c2', x: second, name: 'Two' }]), (id) => made.get(id)!);
    const placed = Object.fromEntries(spots.map(({ angle, ...s }, i): [string, Spot] => [`t${i}`, angle ? { ...s, angle } : s]));
    return { L, spots: placed };
  });

describe('drawable with many books (L11)', () => {
  it('L3, L11: gives exactly what checking every place against every other gives, on any room', async () => {
    await fc.assert(
      fc.property(aRoom, ({ L, spots }) => {
        expect(drawable(L, spots)).toEqual(everyAgainstEvery(L, spots));
      }),
      { numRuns: 400 },
    );
  });

  it('L3, L11: two books saved on one spot of a crowded wall: the first by id stays, the other is left out', () => {
    const { L, spots } = shelved(300);
    const [first, second] = Object.keys(spots).toSorted();
    const crowded = { ...spots, [second!]: spots[first!]! };
    const { hidden } = drawable(L, crowded);
    expect(hidden).toEqual([second]);
    expect(drawable(L, crowded)).toEqual(everyAgainstEvery(L, crowded));
  });

  it('L11: a thing of a size no book has (damaged data) is still checked against everything, and everything against it', () => {
    // One long clear board and nothing else on the wall, so that a very wide thing can be drawn at all.
    const board = { id: 'long', x: 0, y: 500, w: 1e7, c: 1000, name: 'Long board' };
    const sizes: Record<string, number> = { wide: 20000, book: 30 };
    const L: Layout = { boards: [board], board: (id) => (id === 'long' ? board : undefined), thing: (id) => ({ id, shape: 'book', name: id, w: sizes[id.replace(/^\w-/, '')]!, h: 100 }), obstacles: [], posters: [] };
    const stand = (x: number): Spot => ({ on: 'long', x, pose: 'stand' });
    // The wide one drawn first and the book over its far end, then the book first and the wide one over it.
    expect(drawable(L, { 'a-wide': stand(0), 'b-book': stand(15000) }).hidden).toEqual(['b-book']);
    expect(drawable(L, { 'a-book': stand(15000), 'b-wide': stand(0) }).hidden).toEqual(['b-wide']);
    expect(drawable(L, { 'a-book': stand(25000), 'b-wide': stand(0) }).hidden).toEqual([]);
  });

  it('L3: a leaning book counts with its full height against what is tried after it (decision 162 keeps its box)', () => {
    // A thin book leaning on a low board: its leaning box ends at y 333.3, its full height at 330. Something standing
    // on a board just above (y 332) covers the full height by 2 units, and the leaning box not at all.
    const low = { id: 'low', x: 0, y: 500, w: 1000, c: 1000, name: 'Low board' };
    const high = { id: 'high', x: 0, y: 332, w: 100, c: 1000, name: 'High board' };
    const sizes: Record<string, [number, number]> = { a: [2, 170], b: [20, 50] };
    const L: Layout = {
      boards: [low, high],
      board: (id) => [low, high].find((b) => b.id === id),
      thing: (id) => ({ id, shape: 'book', name: id, w: sizes[id]![0], h: sizes[id]![1] }),
      obstacles: [],
      posters: [],
    };
    const spots: Spots = { a: { on: 'low', x: 0, pose: 'stand', angle: 12 }, b: { on: 'high', x: 5, pose: 'stand' } };
    expect(drawable(L, spots).hidden).toEqual(['b']);
    expect(drawable(L, spots)).toEqual(everyAgainstEvery(L, spots));
  });

  it('L11: the work per book stays the same from 200 to 2,000 books (it grew with the square before)', () => {
    const perBook = (n: number) => {
      const { L, spots } = shelved(n);
      let lookups = 0;
      const counted: Layout = { ...L, thing: (id) => (lookups++, L.thing(id)) };
      const { hidden } = drawable(counted, spots);
      expect(hidden).toEqual([]);
      return lookups / n;
    };
    const [few, many] = [perBook(200), perBook(2000)];
    expect(many).toBeLessThan(few * 1.5);
    expect(many).toBeLessThan(200);
  });
});

/** `n` books as a first Library puts them on its bookcases, as a saved room. */
function shelved(n: number): { L: Layout; spots: Spots } {
  const things = new Map(Array.from({ length: n }, (_, i): [string, Thing] => [`b${i}`, { id: `b${i}`, shape: 'book', name: `b${i}`, w: 26 + (i % 7), h: 120 + (i % 20) }]));
  const { bookcases, spots } = shelve([...things.values()].map((thing, i) => ({ thing, faceOut: i % 30 === 0 })));
  return { L: layoutOf(wallOf(bookcases), (id) => things.get(id)!), spots };
}
