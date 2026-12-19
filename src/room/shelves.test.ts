// A wall shelf made higher stops below the ceiling (package P4c, bug B-010): found by the random promise runs. The
// prototype's slider never asked for more than 420 above the floor, so its rule never checked the ceiling; the rule
// here takes any height, so it checks: the shelf, and what stands on it, keep the room under the ceiling that a
// shelf's things always have (14, as when they are placed).
import { describe, expect, it } from 'vitest';
import type { Furnished } from './carpentry';
import { moveShelf, putAwayShelf, shelfHeight, shelfLength } from './shelves';
import { book } from './reference/homes';
import { boardsOfWall, CEILING, FLOOR, type Wall } from './wall';

const room: Furnished = {
  wall: { room: 'lib', bookcases: [{ id: 'c', x: 0, name: 'Oak' }], shelves: [{ id: 'w', x: 1300, y: 560, w: 300, name: 'Wall shelf' }], built: { bay: 0, box: 0 } },
  state: { spots: { b: { on: 'w', x: 10, pose: 'stand' } }, box: [] },
  hangings: [],
  thing: (id) => book(id, 30, 140),
};

describe('B-010 a wall shelf made higher', () => {
  it('goes as high as it can with its book under the ceiling, and says what stopped it', () => {
    const r = shelfHeight(room, { id: 'w', want: 1170 });
    const y = r.room.wall.shelves[0]!.y;
    expect(r.changed).toBe(true);
    expect(r.say).toBe('The ceiling is in the way.');
    expect(y - 140).toBeGreaterThanOrEqual(CEILING + 14);
    expect(y - 140).toBeLessThan(CEILING + 16);
  });

  it('an empty shelf stops below the ceiling too', () => {
    const empty = { ...room, state: { spots: {}, box: [] } };
    const r = shelfHeight(empty, { id: 'w', want: 2000 });
    expect(r.room.wall.shelves[0]!.y).toBeGreaterThanOrEqual(CEILING + 14);
  });

  it('within the room a height is kept as asked', () => {
    const r = shelfHeight(room, { id: 'w', want: 400 });
    expect(r.room.wall.shelves[0]!.y).toBe(FLOOR - 400);
    expect(r.say).toBe('Changed.');
  });
});

// A wall shelf put away, moved or made shorter (package P4c, bug B-014): found by the random promise runs. The wall
// ends after its last shelf, and the floor with it; a shelf at the end of the wall taken away, moved or shortened
// pulled the end of the floor in under a book standing there. The prototype checks this only for bookcases. Now
// shelves are checked the same way: the book has to move first.
describe('B-014 the floor under a book stays when a wall shelf changes', () => {
  const wall: Wall = { room: 'lib', bookcases: [{ id: 'c', x: 2400, name: 'Oak' }], shelves: [{ id: 'w', x: 3600, y: 300, w: 300, name: 'Shelf' }], built: { bay: 0, box: 0 } };
  const atEnd: Furnished = { wall, state: { spots: { b: { on: 'floor', x: 3700, pose: 'stand' } }, box: [] }, hangings: [], thing: (id) => book(id) };
  const floorEnd = (r: Furnished) => boardsOfWall(r.wall).filter((b) => b.id === 'floor').map((b) => b.x + b.w)[0]!;
  const bookEnd = 20 + 3700 + 30;

  it('put away: refused while the book stands there', () => {
    expect(putAwayShelf(atEnd, { id: 'w' })).toEqual({ room: atEnd, say: 'Book b stands on the floor at the end of the wall. Move that first.', changed: false });
  });

  it('moved along the wall: refused while the book stands there', () => {
    const r = moveShelf(atEnd, { id: 'w', x: 100, y: 300 });
    expect([r.changed, r.say]).toEqual([false, 'Book b stands on the floor at the end of the wall. Move that first.']);
  });

  it('made shorter: only as far as the floor still reaches past the book', () => {
    const r = shelfLength(atEnd, { id: 'w', want: 40 });
    expect(floorEnd(r.room)).toBeGreaterThanOrEqual(bookEnd);
    expect(r.say).toBe('Book b is in the way.');
  });
});
