// @vitest-environment node
// The end of the floor (package P4c, bug B-012): found by the random promise runs. The floor ends where the wall
// ends, but the check that nothing stands where the wall would end measured the room with its posters, which can
// reach further. So with a poster past the end, a bookcase stepped left shortened the floor under a book standing
// at its very end, and the book stood past it. The prototype measures the same way. Now the check measures the
// floor itself.
import { describe, expect, it } from 'vitest';
import { stepBookcase } from './along';
import { closeGaps } from './gaps';
import { prototypeStart } from './reference/homes';
import { byBuilt } from './reference/moves';
import { brokenPromises } from './reference/promises';
import type { Furnished } from './carpentry';
import { book } from './reference/homes';
import { boardsOfWall, wallWidth, type Wall } from './wall';

const wall: Wall = { room: 'lib', bookcases: [{ id: 'c', x: 2400, name: 'Oak' }], shelves: [], built: { bay: 0, box: 0 } };
const floorEnd = wallWidth(wall) - 20;
/** A book standing at the very end of the floor, and a poster further on. */
const room: Furnished = {
  wall,
  state: { spots: { b: { on: 'floor', x: floorEnd - 20 - 31, pose: 'stand' } }, box: [] },
  hangings: [{ id: 'p', name: 'Poster', top: 100, box: { x: floorEnd, y: 100, w: 200, h: 300 } }],
  thing: (id) => book(id),
};

describe('B-012 the end of the floor', () => {
  it('a bookcase does not step where the floor would end under a book', () => {
    const r = stepBookcase(room, { id: 'c', dx: -4 });
    expect(r.changed).toBe(false);
    expect(r.say).toBe('Book b is in the way.');
  });

  it('with nothing at the end of the floor, it steps', () => {
    const r = stepBookcase({ ...room, state: { spots: {}, box: [] } }, { id: 'c', dx: -4 });
    expect(r.changed).toBe(true);
    expect(r.room.wall.bookcases[0]!.x).toBe(2396);
  });

  it('the floor still reaches past the book before the step', () => {
    const floor = boardsOfWall(wall).find((b) => b.id === 'floor')!;
    expect(floor.x + floor.w).toBe(floorEnd);
  });
});

// Gaps closed on the floor (package P4c, bug B-013): found by the random promise runs. The prototype closes gaps only
// on a bookcase's row; the app's rule takes any board, the floor too. The floor has places where nothing may stand
// (under bookcases, the window, the box), and the rule expected them from left to right, which on the floor they
// are not: things slid under the bookcases. Now they are taken in order along the floor.
describe('B-013 gaps closed on the floor', () => {
  it('everything on the floor of the approved Library slides together, never under a bookcase', async () => {
    const lib = await prototypeStart('lib');
    const done = byBuilt(lib.home, closeGaps(lib.home.here, { board: 'floor' }), { base: lib.base });
    expect(done.changed).toBe(true);
    expect(brokenPromises(done.home, lib.owned)).toEqual([]);
  }, 60_000);
});
