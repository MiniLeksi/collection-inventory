// Moving things to a shelf (package P4c, bug B-009): what the owner has and does not fit goes into the unpacking box,
// but a decoration or a kept place never goes into the box (the plan, P9; decision 84). When one of those would not
// fit, nothing moves and the sentence says why, so nothing is lost and nothing lands where it may not be.
import { describe, expect, it } from 'vitest';
import { drop, toBoard, type RoomState } from './actions';
import { layoutOf } from './support';
import type { Thing } from './things';
import type { Wall } from './wall';

const wall: Wall = { room: 'lib', bookcases: [{ id: 'c', x: 100, name: 'Oak', width: 240 }], shelves: [], built: { bay: 0, box: 0 } };
const things: Record<string, Thing> = {
  full: { id: 'full', shape: 'book', name: 'Wide book', w: 64, h: 140 },
  skull: { id: 'skull', shape: 'decoration', name: 'The skull', w: 60, h: 70 },
  wish: { id: 'wish', shape: 'book', name: 'A kept place', w: 40, h: 140, placeOnly: true },
  mine: { id: 'mine', shape: 'book', name: 'Dune', w: 30, h: 140 },
  more: { id: 'more', shape: 'book', name: 'Emma', w: 40, h: 140 },
};
const L = layoutOf(wall, (id) => things[id] ?? { id, shape: 'book', name: id, w: 60, h: 140 });
/** The top row has room for one more book, 60 wide. The skull, the kept place and two books stand on the row below. */
const state: RoomState = {
  spots: {
    f1: { on: 'c:s1', x: 0, pose: 'stand' },
    f2: { on: 'c:s1', x: 60, pose: 'stand' },
    f3: { on: 'c:s1', x: 120, pose: 'stand' },
    skull: { on: 'c:s2', x: 0, pose: 'stand' },
    wish: { on: 'c:s2', x: 80, pose: 'stand' },
    mine: { on: 'c:s2', x: 120, pose: 'stand' },
    more: { on: 'c:s2', x: 150, pose: 'stand' },
  },
  box: [],
};

describe('B-009 to a full shelf', () => {
  it('what the owner has and does not fit goes into the box', () => {
    const o = toBoard(L, state, { ids: ['mine', 'more'], board: 'c:s1' });
    expect(o.changed).toBe(true);
    expect(o.state.spots.mine?.on).toBe('c:s1');
    expect(o.state.box).toEqual(['more']);
    expect(o.state.spots.more).toBeUndefined();
  });

  it('a decoration that does not fit stays where it is, and nothing moves, not even what would fit', () => {
    const o = toBoard(L, state, { ids: ['mine', 'skull'], board: 'c:s1' });
    expect(o).toEqual({ state, say: 'The skull does not fit on that one, so nothing moved.', changed: false });
  });

  it('a kept place that does not fit stays where it is, and nothing moves', () => {
    const o = toBoard(L, state, { ids: ['mine', 'wish'], board: 'c:s1' });
    expect(o).toEqual({ state, say: 'A kept place does not fit on that one, so nothing moved.', changed: false });
  });
});

// A pile dropped in another pose (package P4c, bug B-011): found by the random promise runs. Dropping the bottom
// thing of a pile with a new pose (a lying book stood up, a boxed Pop taken out of its box) took the pile along
// onto something that cannot carry it, and the pile fell through the shelf. The prototype's own drag always keeps
// a single thing's pose, but its rule allowed it. Now a drop that changes the shape of something with things on
// top is refused, as changing its pose is: "Take off what lies on top first."
describe('B-011 a pile dropped in another pose', () => {
  const pileWall: Wall = { room: 'lib', bookcases: [{ id: 'c', x: 100, name: 'Oak', width: 640 }], shelves: [], built: { bay: 0, box: 0 } };
  const pop: Thing = { id: 'pop', shape: 'pop', name: 'A Pop', w: 100, h: 106, views: [{ w: 100, h: 106, box: true }, { w: 76, h: 90 }] };
  const T: Record<string, Thing> = { pop, low: { id: 'low', shape: 'book', name: 'Low', w: 30, h: 140 }, top: { id: 'top', shape: 'book', name: 'Top', w: 26, h: 120 } };
  const PL = layoutOf(pileWall, (id) => T[id] ?? things[id]!);
  const piled: RoomState = { spots: { low: { on: 'c:s2', x: 20, pose: 'flat' }, top: { on: 'low', x: 4, pose: 'flat' }, pop: { on: 'c:s3', x: 20, pose: 'stand' }, mine: { on: 'pop', x: 30, pose: 'stand' } }, box: [] };

  it('a lying book with a book on it, dropped standing, is refused and nothing moves', () => {
    const o = drop(PL, piled, { id: 'low', how: { pose: 'stand' }, on: 'c:s1', x: 40 });
    expect(o).toEqual({ state: piled, say: 'Take off what lies on top first.', changed: false });
  });

  it('a boxed Pop with something on it, dropped out of its box, is refused', () => {
    const o = drop(PL, piled, { id: 'pop', how: { pose: 'stand', view: 1 }, on: 'c:s1', x: 40 });
    expect(o).toEqual({ state: piled, say: 'Take off what lies on top first.', changed: false });
  });

  it('dropped as it lies, the pile comes along', () => {
    const o = drop(PL, piled, { id: 'low', how: { pose: 'flat' }, on: 'c:s1', x: 40 });
    expect(o.changed).toBe(true);
    expect(o.state.spots.low?.on).toBe('c:s1');
    expect(o.state.spots.top).toEqual(piled.spots.top);
  });
});
