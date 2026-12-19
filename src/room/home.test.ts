// The two rooms share the owner's looks, as they share the unpacking box (package P4c, bug B-008): a book made wider
// in the Library and carried to the Crypt is just as wide there. The prototype keeps looks for both rooms (its
// `look` is not one of the things each room keeps for itself).
import { describe, expect, it } from 'vitest';
import type { RoomState } from './actions';
import type { Furnished } from './carpentry';
import { actedHere, carry, newId, walk, type Home } from './home';
import { resize } from './size';
import { layoutOf } from './support';
import { looked, type Thing } from './things';
import type { RoomName, Wall } from './wall';

const BOOK: Thing = { id: 'b1', shape: 'book', name: 'Dune', w: 30, h: 140 };
const base = (id: string): Thing => ({ ...BOOK, id });

function roomOf(room: RoomName, state: RoomState): Furnished {
  const wall: Wall = { room, bookcases: [{ id: `${room}-c`, x: 100, name: 'Oak' }], shelves: [], built: { bay: 0, box: 0 } };
  return { wall, state, hangings: [], thing: (id) => looked(base(id), state.looks?.[id]) };
}

function start(): Home {
  return {
    here: roomOf('lib', { spots: { b1: { on: 'lib-c:s4', x: 10, pose: 'stand' } }, box: [] }),
    there: roomOf('crypt', { spots: {}, box: [] }),
  };
}

/** The book made 50 wide in the Library. */
function widened(home: Home): Home {
  const L = layoutOf(home.here.wall, home.here.thing);
  const o = resize(L, home.here.state, { id: 'b1', key: 'w', want: 50, base: BOOK });
  expect(o.changed).toBe(true);
  return actedHere(home, o.state);
}

describe('B-008 the owner’s looks go through the door', () => {
  it('a look made here is seen in the other room too', () => {
    const home = widened(start());
    expect(home.there.state.looks?.b1).toEqual({ w: 50 });
  });

  it('a book made wider and carried to the other room is as wide there', () => {
    const home = carry(widened(start()), ['b1']).home;
    expect(home.here.wall.room).toBe('crypt');
    expect(home.here.state.box).toEqual(['b1']);
    expect(home.here.state.looks?.b1).toEqual({ w: 50 });
  });

  it('walking keeps the looks in both rooms', () => {
    const home = walk(walk(widened(start())));
    expect(home.here.state.looks).toEqual(home.there.state.looks);
  });
});

// A new bookcase or wall shelf needs a name neither room uses (found by the random promise runs, P4c): both rooms
// are saved side by side under these names, so a plinth made in each room with the same name kept only one when
// saved. The prototype names them by the clock and chance; the app counts up past every name in both rooms.
describe('a name for a new bookcase or wall shelf', () => {
  it('is not used in either room: one more than the highest with that start', () => {
    const home = start();
    const both: Home = {
      here: { ...home.here, wall: { ...home.here.wall, shelves: [{ id: 'w1', x: 1300, y: 400, w: 300, name: 'Shelf' }] } },
      there: { ...home.there, wall: { ...home.there.wall, bookcases: [{ id: 'w3', x: 0, name: 'Tall' }] } },
    };
    expect(newId(both, 'w')).toBe('w4');
    expect(newId(start(), 'w')).toBe('w1');
    expect(newId(both, 'c')).toBe('c1');
  });
});
