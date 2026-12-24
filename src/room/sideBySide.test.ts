// Several things side by side on one lying book (B-048, spec R2 and R3): the second one lands beside the first while
// dragging, touching it, for as long as there is room; and the rules look at everything on top, not only the first.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { aimAt, crateOf, pickUp } from './aim';
import { layoutFor } from './carpentry';
import type { Home } from './home';
import { libraryHome } from './library';
import { dropAt } from './moving';
import { lookId, placeId, type RoomPart } from './parts';
import { brokenPromises } from './reference/promises';
import { isStable, pileExtent, rectOf } from './support';

const item = (id: string): Item => ({ id, type: 'Manga', names: ['Berserk'], volume: Number(id.slice(1)), status: 'Owned', createdAt: '', updatedAt: '' });
const at = (thing: string, on: string, more: { x: number; pose?: string }): RoomPart => ({ id: placeId(thing), kind: 'place', at: { room: 'lib', on, pose: 'stand', ...more } });
const size = (id: string, w: number, h: number): RoomPart => ({ id: lookId(id), kind: 'look', w, h });
const rows = (...heights: number[]) => heights.map((height, i) => ({ id: `s${i + 1}`, height, thickness: 14 }));
const tall: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak', rows: rows(170, 300) };

function homeOf(count: number, parts: readonly RoomPart[]): Home {
  return libraryHome(Array.from({ length: count }, (_, i) => item(`b${i + 1}`)), parts).shown;
}
const spots = (h: Home) => h.here.state.spots;
const box = (h: Home, id: string) => rectOf(layoutFor(h.here), spots(h), id);
const owned = (h: Home) => new Set([...Object.keys(spots(h)), ...h.here.state.box]);
/** Lets `id` go with its middle over `over`, `along` from its left end, its foot a little above its top. */
function letGo(h: Home, id: string, { over, along }: { over: string; along: number }): Home {
  const [mine, under] = [box(h, id), box(h, over)];
  return dropAt({ id, x: under.x + along - mine.w / 2, y: under.y - mine.h - 6 })(h).home;
}

/** b1 (120 long) lying on the lower row; the others, 26 wide, standing at the right end of it. */
const lying = (n: number) =>
  homeOf(n, [tall, at('b1', 'c1:s2', { x: 40, pose: 'flat' }), size('b1', 20, 120), ...Array.from({ length: n - 1 }, (_, i) => [size(`b${i + 2}`, 26, 120), at(`b${i + 2}`, 'c1:s2', { x: 200 + i * 26 })]).flat()]);

describe('B-048 more than one on a lying book', () => {
  it('a second book lands beside the first, touching it, on whichever side it is let go', () => {
    const one = letGo(lying(4), 'b2', { over: 'b1', along: 60 });
    expect(spots(one).b2).toMatchObject({ on: 'b1', x: 47 });
    const right = letGo(one, 'b3', { over: 'b1', along: 90 });
    expect(spots(right).b3).toMatchObject({ on: 'b1', x: 73 });
    const left = letGo(right, 'b4', { over: 'b1', along: 32 });
    expect(spots(left).b4).toMatchObject({ on: 'b1', x: 21 });
    expect(brokenPromises(left, owned(left))).toEqual([]);
  });

  it('as many as there is room for: four of 26 on a book of 120, and the fifth goes to the shelf', () => {
    let h = lying(6);
    for (const id of ['b2', 'b3', 'b4', 'b5', 'b6']) h = letGo(h, id, { over: 'b1', along: 13 });
    expect(['b2', 'b3', 'b4', 'b5'].map((id) => [spots(h)[id]!.on, spots(h)[id]!.x])).toEqual([['b1', 0], ['b1', 26], ['b1', 52], ['b1', 78]]);
    expect(spots(h).b6!.on).toBe('c1:s2');
    expect(brokenPromises(h, owned(h))).toEqual([]);
  });

  it('the outline shows it there beforehand', () => {
    const h = letGo(lying(3), 'b2', { over: 'b1', along: 20 });
    const L = layoutFor(h.here);
    const carried = pickUp(L, spots(h), 'b3');
    if ('say' in carried) throw new Error(carried.say);
    const under = box(h, 'b1');
    expect(aimAt(L, carried, { x: under.x + 40, y: under.y - 126, crate: crateOf(h.here.wall) })).toMatchObject({ kind: 'land', on: 'b1' });
  });

  it('on a high pile the top one is still the place, not a book buried under it', () => {
    const pile = Array.from({ length: 6 }, (_, i) => [size(`b${i + 1}`, 14, 120), at(`b${i + 1}`, i ? `b${i}` : 'c1:s2', { x: i ? 0 : 40, pose: 'flat' })]).flat();
    const h = letGo(homeOf(7, [tall, ...pile, size('b7', 26, 110), at('b7', 'c1:s2', { x: 300 })]), 'b7', { over: 'b6', along: 60 });
    expect(spots(h).b7!.on).toBe('b6');
  });
});

describe('B-048 everything on top counts, not only the first', () => {
  /** b1 lying with a low book, then a high one, standing on it. */
  const two = homeOf(3, [tall, size('b1', 40, 120), size('b2', 26, 90), size('b3', 26, 140), at('b1', 'c1:s2', { x: 40, pose: 'flat' }), at('b2', 'b1', { x: 0 }), at('b3', 'b1', { x: 60 })]);

  it('a pile is as high and as wide as all of it', () => {
    expect(pileExtent(layoutFor(two.here), spots(two), { id: 'b1', how: spots(two).b1! })).toEqual({ l: 0, r: 120, h: 180 });
  });

  it('carried to a lower row it is refused when the second one is too tall for it', () => {
    const board = layoutFor(two.here).board('c1:s1')!; // 170 high: the low book would fit, the high one not
    const after = dropAt({ id: 'b1', x: board.x + 200, y: board.y - 45 })(two).home;
    expect(spots(after).b1!.on).not.toBe('c1:s1');
    expect(brokenPromises(after, owned(after))).toEqual([]);
  });

  it('B-049 a plain pile stays up too when its top is taken off', () => {
    const wide = { ...tall, x: 3000, width: 1200 };
    const flat = (id: string, on: string, x: number) => at(id, on, { x, pose: 'flat' });
    // b2, b3 and b4 each stick out 19.8 to the left of the one under them; a wide b5 at the right end of b4 held them.
    const h = homeOf(5, [wide, size('b1', 14, 90), size('b2', 14, 90), size('b3', 58, 90), size('b5', 52, 90), size('b4', 14, 90), flat('b1', 'c1:s2', 60), flat('b2', 'b1', -19.8), flat('b3', 'c1:s2', 300), at('b5', 'b3', { x: 38 }), flat('b4', 'c1:s2', 500)]);
    const piled = letGo(h, 'b3', { over: 'b2', along: 25 });
    const board = layoutFor(piled.here).board('c1:s2')!;
    const off = dropAt({ id: 'b5', x: board.x + 700, y: board.y - 96 })(piled).home;
    expect(spots(off).b5!.on).toBe('c1:s2');
    expect(brokenPromises(off, owned(off))).toEqual([]);
  });

  it('a pile saved before this rule, held in balance by what is on it, never stops other books from moving', () => {
    // b3 lies across b1 and b2 with its middle past them; the heavy b4 on its other end holds it.
    const h = homeOf(5, [tall, size('b1', 30, 120), size('b2', 26, 120), size('b3', 14, 110), size('b4', 40, 100), size('b5', 26, 120), at('b1', 'c1:s2', { x: 100 }), at('b2', 'c1:s2', { x: 130 }), at('b3', 'b1', { x: -3, pose: 'flat' }), at('b4', 'b3', { x: 2 }), at('b5', 'c1:s2', { x: 300 })]);
    expect(isStable(layoutFor(h.here), spots(h), 'b3')).toBe(false); // the new rule would not let it be made
    const board = layoutFor(h.here).board('c1:s2')!;
    const moved = dropAt({ id: 'b5', x: board.x + 360, y: board.y - 126 })(h);
    expect(moved.say).toBe('Moved.');
    expect(spots(moved.home).b5).toMatchObject({ on: 'c1:s2', x: 360 });
    expect(spots(moved.home).b3).toEqual(spots(h).b3);
  });

  it('two never only balance each other: where taking one away would tip the rest, the second goes elsewhere', () => {
    // b2 lies on b1 and sticks out 20 to the left, where the heavy b3 stands; b4 goes on its other end, then b4 is taken away.
    const h = homeOf(4, [tall, size('b1', 14, 110), size('b2', 14, 90), size('b3', 30, 150), size('b4', 30, 150), at('b1', 'c1:s2', { x: 60, pose: 'flat' }), at('b2', 'b1', { x: -19, pose: 'flat' }), at('b3', 'b2', { x: 60 }), at('b4', 'c1:s2', { x: 300 })]);
    const both = letGo(h, 'b4', { over: 'b2', along: 15 });
    expect(brokenPromises(both, owned(both))).toEqual([]);
    const board = layoutFor(h.here).board('c1:s2')!;
    const without = dropAt({ id: 'b3', x: board.x + 400, y: board.y - 156 })(both).home;
    expect(spots(without).b3!.on).toBe('c1:s2');
    expect(brokenPromises(without, owned(without))).toEqual([]);
  });

  it('whatever is let go wherever, nothing overlaps, tips or floats', async () => {
    const move = fc.record({ who: fc.nat(6), over: fc.nat(6), along: fc.integer({ min: -20, max: 160 }), up: fc.integer({ min: -30, max: 60 }) });
    const wide = fc.record({ w: fc.integer({ min: 14, max: 64 }), h: fc.integer({ min: 90, max: 150 }), flat: fc.boolean() });
    let together = 0;
    await fc.assert(
      fc.property(fc.array(wide, { minLength: 7, maxLength: 7 }), fc.array(move, { minLength: 10, maxLength: 25 }), (books, moves) => {
        let x = 0;
        const placed = books.flatMap(({ w, h, flat }, i) => {
          const part = at(`b${i + 1}`, 'c1:s2', { x, pose: flat ? 'flat' : 'stand' });
          x += flat ? h : w;
          return [size(`b${i + 1}`, w, h), part];
        });
        let h = homeOf(7, [{ ...tall, x: 3000, width: 1200 }, ...placed]);
        for (const m of moves) {
          const [who, over] = [`b${m.who + 1}`, `b${m.over + 1}`];
          if (who === over || !spots(h)[who] || !spots(h)[over]) continue;
          const [mine, under] = [box(h, who), box(h, over)];
          h = dropAt({ id: who, x: under.x + m.along - mine.w / 2, y: under.y - mine.h - m.up })(h).home;
          expect(brokenPromises(h, owned(h))).toEqual([]);
          const on = Object.values(spots(h)).map((s) => s.on).filter((k) => spots(h)[k]);
          if (new Set(on).size < on.length) together++;
        }
      }),
      { numRuns: 150 },
    );
    expect(together).toBeGreaterThan(50); // it really happened, often
  });
});
