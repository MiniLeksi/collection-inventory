// @vitest-environment node
// The edge cases of the promises (package P4c, decision 127): the hard corners the random runs reach only by luck,
// each tried on purpose. After each one the same promises are checked as in the random runs (nothing floats,
// overlaps or sticks out; nothing lost or doubled), and what the owner sees is checked too.
import { describe, expect, it } from 'vitest';
import { drop, pack, toBoard } from './actions';
import { takeAway } from './along';
import { shapeOf, type Bookcase } from './bookcase';
import { layoutFor, WOOD, type Furnished } from './carpentry';
import { setDivider } from './dividers';
import type { Home } from './home';
import { book, wallOf } from './reference/homes';
import { byBuilt, inRoom, type Done, type Kit } from './reference/moves';
import { brokenPromises } from './reference/promises';
import { placeId, type RoomPart } from './parts';
import { homeFrom, partsOf, withLooks } from './saving';
import { bookcaseHeight, bookcaseWidth, dropRow, rowHeight, rowThickness } from './rows';
import { putAwayShelf } from './shelves';
import { resize } from './size';
import { SIZE_LIMITS, type Spots } from './things';
import type { Wall } from './wall';

const kit: Kit = { base: (id) => book(id) };

/** A home in the Library with this wall and these things; the Crypt is empty. */
function homeOf(wall: Wall, spots: Spots, box: readonly string[] = []): Home {
  const thing = withLooks(kit.base, undefined);
  const room = (w: Wall, s: Spots): Furnished => ({ wall: w, state: { spots: s, box }, hangings: [], thing });
  return { here: room(wall, spots), there: room(wallOf('crypt', []), {}) };
}

/** Every thing in the home: placed in either room or in the box. */
const everything = (h: Home) => new Set([...Object.keys(h.here.state.spots), ...Object.keys(h.there.state.spots), ...h.here.state.box]);

/** The promises hold after it, and nothing the owner has is lost. */
function holds(done: Done, owned: ReadonlySet<string>): Home {
  expect(brokenPromises(done.home, owned)).toEqual([]);
  expect(everything(done.home)).toEqual(new Set(owned));
  return done.home;
}

/** A bookcase of 640 with its first row full of books, 30 wide and 140 tall, and the second row half full. */
const oak: Bookcase = { id: 'c', x: 40, name: 'Oak', width: 640 }; // 760 wide with its sides: left of the window
function fullOak(): { home: Home; owned: Set<string> } {
  const L = layoutFor(homeOf(wallOf('lib', [oak]), {}).here);
  const spots: Record<string, Spots[string]> = {};
  for (const [row, n] of [['s1', 1], ['s2', 0.5]] as const) {
    const w = L.boards.find((b) => b.id === `c:${row}`)!.w;
    for (let i = 0; i < Math.floor((w * n) / 30); i++) spots[`${row}-${i}`] = { on: `c:${row}`, x: i * 30, pose: 'stand' };
  }
  return { home: homeOf(wallOf('lib', [oak]), spots), owned: new Set(Object.keys(spots)) };
}

describe('a bookcase made smaller than its books', () => {
  it('narrower: as far as its books let it, or the books that no longer fit go into the box', () => {
    const { home, owned } = fullOak();
    const done = byBuilt(home, bookcaseWidth(home.here, { id: 'c', want: 0 }), kit);
    const after = holds(done, owned);
    expect(shapeOf(after.here.wall.bookcases[0]!).w).toBeGreaterThanOrEqual(WOOD.w[0]);
  });

  it('lower: no row ends up lower than the books on it', () => {
    const { home, owned } = fullOak();
    holds(byBuilt(home, bookcaseHeight(home.here, { id: 'c', want: 0 }), kit), owned);
  });

  it('a row made lower than its books stops at their height', () => {
    const { home, owned } = fullOak();
    const done = byBuilt(home, rowHeight(home.here, { id: 'c', j: 0, want: 40 }), kit);
    const after = holds(done, owned);
    expect(shapeOf(after.here.wall.bookcases[0]!).rows[0]!.height).toBeGreaterThanOrEqual(140);
  });

  it('a board made thicker than the room above its books allows', () => {
    const { home, owned } = fullOak();
    holds(byBuilt(home, rowThickness(home.here, { id: 'c', j: 1, want: 999 }), kit), owned);
  });
});

describe('a shelf removed under books', () => {
  it('a row with books asks first, and nothing changes until the owner says yes', () => {
    const { home, owned } = fullOak();
    const asked = byBuilt(home, dropRow(home.here, { id: 'c', j: 0 }), kit);
    expect(asked.changed).toBe(false);
    expect(asked.say).not.toBe('');
    holds(asked, owned);
  });

  it('on yes, its books go into the unpacking box', () => {
    const { home, owned } = fullOak();
    const after = holds(byBuilt(home, dropRow(home.here, { id: 'c', j: 0, yes: true }), kit), owned);
    expect(after.here.state.box).toEqual(expect.arrayContaining([...owned].filter((k) => k.startsWith('s1-'))));
  });

  it('a whole bookcase taken away: on yes, all its books go into the box; the last one always stays', () => {
    const { home: one, owned } = fullOak();
    const home = homeOf(wallOf('lib', [oak, { ...oak, id: 'd', x: 1120 }]), one.here.state.spots);
    const after = holds(byBuilt(home, takeAway(home.here, { id: 'c', yes: true }), kit), owned);
    expect(after.here.wall.bookcases.map((c) => c.id)).toEqual(['d']);
    expect(new Set(after.here.state.box)).toEqual(owned);
    const last = byBuilt(one, takeAway(one.here, { id: 'c', yes: true }), kit);
    expect([last.changed, last.say]).toEqual([false, 'One bookcase has to stay.']);
    holds(last, owned);
  });

  it('a wall shelf with a book on it is not put away', () => {
    const wall = wallOf('lib', [], [{ id: 'w', x: 1300, y: 560, w: 300, name: 'Wall shelf' }]);
    const home = homeOf(wall, { b: { on: 'w', x: 10, pose: 'stand' } });
    const done = byBuilt(home, putAwayShelf(home.here, { id: 'w' }), kit);
    expect(done.changed).toBe(false);
    expect(done.home.here.wall.shelves).toHaveLength(1);
    holds(done, new Set(['b']));
  });
});

describe('a divider moved through a book', () => {
  it('stops beside the book, or does not move: never inside it', () => {
    const c: Bookcase = { ...oak, dividers: [{ id: 'cd1', x: 400, thickness: 14, from: 's2', to: 's2' }] };
    const home = homeOf(wallOf('lib', [c]), { b: { on: 'c:s2', x: 100, pose: 'stand' } });
    const before = home.here.wall.bookcases[0]!.dividers![0]!;
    for (const x of [100, 110, 115, 129]) {
      const done = byBuilt(home, setDivider(home.here, { id: 'c', d: { ...before, x }, key: 'place' }), kit);
      holds(done, new Set(['b']));
    }
  });
});

describe('two things dropped on one spot', () => {
  it('the second lands beside the first, or is refused: they never fill the same place', () => {
    const home = homeOf(wallOf('lib', [oak]), {}, ['a', 'b']);
    const owned = new Set(['a', 'b']);
    const first = holds(inRoom(home, kit, (L, s) => drop(L, s, { id: 'a', how: { pose: 'stand' }, on: 'c:s1', x: 200 })), owned);
    expect(first.here.state.spots.a?.on).toBe('c:s1');
    const second = inRoom(first, kit, (L, s) => drop(L, s, { id: 'b', how: { pose: 'stand' }, on: 'c:s1', x: 200 }));
    holds(second, owned);
  });

  it('two things moved to one shelf at once both find a place', () => {
    const home = homeOf(wallOf('lib', [oak]), {}, ['a', 'b']);
    const done = inRoom(home, kit, (L, s) => toBoard(L, s, { ids: ['a', 'b'], board: 'c:s3' }));
    const after = holds(done, new Set(['a', 'b']));
    expect(after.here.state.box).toEqual([]);
  });
});

describe('the largest and smallest sizes', () => {
  it('a book asked to be bigger or smaller than any book stops at the limits', () => {
    const home = homeOf(wallOf('lib', [oak]), { b: { on: 'c:s1', x: 10, pose: 'stand' } });
    for (const [key, want] of [['w', 9999], ['w', -9999], ['h', 9999], ['h', -9999]] as const) {
      const done = inRoom(home, kit, (L, s) => resize(L, s, { id: 'b', key, want, base: kit.base('b') }));
      const after = holds(done, new Set(['b']));
      const size = after.here.thing('b')[key];
      expect(size).toBeGreaterThanOrEqual(SIZE_LIMITS[key][0]);
      expect(size).toBeLessThanOrEqual(SIZE_LIMITS[key][1]);
    }
  });

  it('a bookcase asked to be wider or taller than any bookcase stops at the limits', () => {
    const { home, owned } = fullOak();
    const wide = holds(byBuilt(home, bookcaseWidth(home.here, { id: 'c', want: 99_999 }), kit), owned);
    expect(shapeOf(wide.here.wall.bookcases[0]!).w).toBeLessThanOrEqual(WOOD.w[1]);
    holds(byBuilt(home, bookcaseHeight(home.here, { id: 'c', want: 99_999 }), kit), owned);
  });
});

describe('2,000 books', () => {
  const ids = Array.from({ length: 2000 }, (_, i) => `n${i}`);
  const owned = new Set(ids);

  it('packed into one room, what does not fit waits in the box, and none is lost', () => {
    const home = homeOf(wallOf('lib', [oak, { ...oak, id: 'd', x: 1120 }]), {}, ids);
    let now: Home = home;
    for (const board of layoutFor(home.here).boards) {
      const done = inRoom(now, kit, (L, s) => toBoard(L, s, { ids: s.box, board: board.id }));
      now = done.home;
    }
    const after = holds({ home: now, changed: true, say: '' }, owned);
    expect(Object.keys(after.here.state.spots).length).toBeGreaterThan(50);
    expect(after.here.state.box.length + Object.keys(after.here.state.spots).length).toBe(2000);
  });

  it('checking, saving and opening them again stays quick', () => {
    const home = homeOf(wallOf('lib', [oak]), {}, ids);
    const placed = inRoom(home, kit, (L, s) => toBoard(L, s, { ids: s.box, board: 'c:s1' })).home;
    const t0 = performance.now();
    expect(brokenPromises(placed, owned)).toEqual([]);
    const again = homeFrom(partsOf(placed), { here: 'lib', base: kit.base });
    expect(again.here.state.box).toEqual(placed.here.state.box);
    const packed = inRoom(again, kit, (L, s) => pack(L, s, Object.keys(s.spots))).home;
    expect(packed.here.state.box).toHaveLength(2000);
    expect(performance.now() - t0).toBeLessThan(5000);
  });
});

describe('a room saved by an older version', () => {
  it('opens with the first sizes and keeps every promise', () => {
    const parts: RoomPart[] = [
      { id: 'c0', kind: 'bookcase', room: 'lib', x: 0, name: 'Old' },
      { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c0:s1', x: 10, pose: 'stand' } },
      { id: placeId('b2'), kind: 'place', at: { room: 'lib', on: 'c0:s4', x: 40, pose: 'flat' } },
    ];
    const home = homeFrom(parts, { here: 'lib', base: kit.base });
    expect(Object.keys(home.here.state.spots).sort()).toEqual(['b1', 'b2']);
    expect(brokenPromises(home, new Set(['b1', 'b2']))).toEqual([]);
  });
});
