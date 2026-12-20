// @vitest-environment node
// The promise checker must not pass a broken room (package P4c): the approved rooms keep every promise, and each
// promise broken on purpose in them is reported, by name. A checker that sees nothing would make every random run
// look green (the principles, section 6: tools that can fail silently get a test that makes them fail).
import { beforeAll, describe, expect, it } from 'vitest';
import type { Bookcase } from '../bookcase';
import type { Furnished } from '../carpentry';
import type { Home } from '../home';
import type { Spot } from '../things';
import { prototypeStart, type Start } from './homes';
import { withLooks } from '../saving';
import { brokenPromises } from './promises';

let lib: Start;
let crypt: Start;
beforeAll(async () => {
  [lib, crypt] = await Promise.all([prototypeStart('lib'), prototypeStart('crypt')]);
}, 60_000);

type Change = (room: Furnished) => Furnished;
const spotsChanged = (f: (s: Record<string, Spot>) => void): Change => (room) => {
  const spots = { ...room.state.spots };
  f(spots);
  return { ...room, state: { ...room.state, spots } };
};
const caseChanged = (id: string, f: (c: Bookcase) => Bookcase): Change => (room) => ({ ...room, wall: { ...room.wall, bookcases: room.wall.bookcases.map((c) => (c.id === id ? f(c) : c)) } });
const here = (start: Start, f: Change): Home => ({ ...start.home, here: f(start.home.here) });
const straightOn = (room: Furnished, board: string) => Object.keys(room.state.spots).filter((k) => room.state.spots[k]!.on === board && room.state.spots[k]!.pose === 'stand' && !room.state.spots[k]!.angle);
const faults = (start: Start, home: Home) => brokenPromises(home, start.owned).join('\n');

describe('the promise checker', () => {
  it('finds nothing wrong in the approved rooms, from either room', () => {
    expect(brokenPromises(lib.home, lib.owned)).toEqual([]);
    expect(brokenPromises(crypt.home, crypt.owned)).toEqual([]);
  });

  it('a pile leans as one: a small figure leaning, with a wider one standing on it that touches its neighbour', () => {
    // found by a random run on GitHub: p_gojo made smaller under p_yogo; the app (and the prototype) measure the pile
    const looks = { p_gojo: { k: 0.6 } };
    const room = crypt.home.here;
    const changed = spotsChanged((s) => {
      s.p_gojo = { on: 'k2:s3', pose: 'stand', angle: -18, x: 314.16 };
      s.p_yogo = { on: 'p_gojo', pose: 'stand', x: -15.96 };
    })({ ...room, state: { ...room.state, looks }, thing: withLooks(crypt.base, looks) });
    const there = { ...crypt.home.there, state: { ...crypt.home.there.state, looks }, thing: changed.thing };
    expect(brokenPromises({ here: changed, there }, crypt.owned)).toEqual([]);
    const alone = spotsChanged((s) => delete s.p_yogo)(changed);
    expect(brokenPromises({ here: alone, there }, crypt.owned)).toEqual(['p_yogo is there 0 times', 'crypt: p_gojo leans on nothing']);
  });

  const things: Array<[string, () => [Start, Home], RegExp]> = [
    ['a thing on a board that is gone floats', () => [lib, here(lib, spotsChanged((s) => (s.n24 = { ...s.n24!, on: 'c9:s1' })))], /n24 stands on nothing/],
    ['two books in one place', () => [lib, here(lib, (r) => { const [a, b] = straightOn(r, 'c0:s2'); return spotsChanged((s) => (s[b!] = { ...s[b!]!, x: s[a!]!.x + 5 }))(r); })], /fill the same place/],
    ['a book past the end of its row', () => [lib, here(lib, (r) => spotsChanged((s) => (s[straightOn(r, 'c0:s2')[0]!] = { ...s[straightOn(r, 'c0:s2')[0]!]!, x: -20 }))(r))], /past the end of c0:s2/],
    ['a book off the pile it lies on', () => [lib, here(lib, spotsChanged((s) => (s.fri7 = { ...s.fri7!, x: 200 })))], /fri7 hangs off fri8/],
    // its middle just inside the edge of the book under it: on it, but not balanced
    ['a pile that would tip', () => [lib, here(lib, (r) => spotsChanged((s) => (s.hel4 = { ...s.hel4!, x: r.thing('fri9').h - r.thing('hel4').h / 2 - 2 }))(r))], /hel4 would tip off fri9/],
    ['one name in both rooms', () => [lib, { ...lib.home, there: { ...lib.home.there, wall: { ...lib.home.there.wall, shelves: [...lib.home.there.wall.shelves, { ...lib.home.here.wall.shelves[0]!, x: 4000 }] } } }], /is the name of something in both rooms/],
    // two side by side on one lying book is allowed (the approved design does it); one on top of the other is not
    ['two things on one, in one place', () => [lib, here(lib, spotsChanged((s) => (s.fri6 = { ...s.fri6!, on: 'ber14' })))], /fri6 and n11 fill the same place/],
    ['lying across a leaning book', () => [lib, here(lib, spotsChanged((s) => (s.n20 = { on: 'tg12', x: 0, pose: 'flat' })))], /n20 lies across tg12, which is not a straight book/],
    ['a thing through the ceiling', () => [lib, here(lib, (r) => spotsChanged((s) => (s.n20 = { on: 'w2', x: 10, pose: 'stand' }))({ ...r, wall: { ...r.wall, shelves: r.wall.shelves.map((b) => (b.id === 'w2' ? { ...b, y: -400 } : b)) } }))], /n20 goes through the ceiling/],
    ['books taller than their row', () => [lib, here(lib, caseChanged('c0', (c) => ({ ...c, rows: ['s1', 's2', 's3', 's4'].map((id) => ({ id, height: 100, thickness: 14 })) })))], /sticks into the wood of c0/],
    ['a thing out of the coffin', () => [crypt, here(crypt, (r) => spotsChanged((s) => { const k = Object.keys(s).find((q) => s[q]!.on === 'k1:s1')!; s[k] = { ...s[k]!, x: -40 }; })(r))], /sticks out of the coffin k1/],
    ['a thing on the floor in a bookcase', () => [lib, here(lib, spotsChanged((s) => (s.fri8 = { ...s.fri8!, x: 1100 })))], /fri8 covers bookcase c1/],
    ['a leaning book with nothing to lean on', () => [lib, here(lib, spotsChanged((s) => (s.tg12 = { on: 'sill', x: 10, pose: 'stand', angle: 12 })))], /tg12 leans on nothing/],
  ];
  it.each(things)('R1 to R4: %s', (_, make, says) => {
    const [start, home] = make();
    expect(faults(start, home)).toMatch(says);
  });

  const both = (start: Start, f: (h: Home) => Home) => f(start.home);
  const lost = (h: Home): Home => { const { aot8: _, ...spots } = h.here.state.spots; return { ...h, here: { ...h.here, state: { ...h.here.state, spots } } }; };
  const boxed = (k: string) => (h: Home): Home => ({ here: { ...h.here, state: { ...h.here.state, box: [...h.here.state.box, k] } }, there: { ...h.there, state: { ...h.there.state, box: [...h.there.state.box, k] } } });
  const homes: Array<[string, () => [Start, Home], RegExp]> = [
    ['a thing lost', () => [lib, both(lib, lost)], /aot8 is there 0 times/],
    ['a thing in a room and in the box', () => [lib, both(lib, boxed('aot8'))], /aot8 is there 2 times/],
    ['a kept place in the box', () => [crypt, both(crypt, boxed('f_grif'))], /f_grif is there 2 times/],
    ['the rooms seeing different boxes', () => [lib, both(lib, (h) => ({ ...h, here: { ...h.here, state: { ...h.here.state, box: [] } } }))], /different boxes/],
    ['the rooms seeing different looks', () => [lib, both(lib, (h) => ({ ...h, here: { ...h.here, state: { ...h.here.state, looks: { aot8: { w: 40 } } } } }))], /different looks/],
    ['the same room twice', () => [lib, both(lib, (h) => ({ ...h, there: { ...h.there, wall: { ...h.there.wall, room: 'lib' } } }))], /the same room twice/],
  ];
  it.each(homes)('R6: %s', (_, make, says) => {
    const [start, home] = make();
    expect(faults(start, home)).toMatch(says);
  });

  const walls: Array<[string, () => [Start, Home], RegExp]> = [
    ['a bookcase on another', () => [lib, here(lib, caseChanged('c1', (c) => ({ ...c, x: 300 })))], /bookcase c0 covers bookcase c1/],
    ['a bookcase over the window', () => [lib, here(lib, caseChanged('c1', (c) => ({ ...c, x: 700 })))], /bookcase c1 covers the (built-in part|window)/],
    ['a bookcase through the ceiling', () => [lib, here(lib, caseChanged('c0', (c) => ({ ...c, rows: ['s1', 's2', 's3', 's4'].map((id) => ({ id, height: 400, thickness: 14 })) })))], /c0 goes through the ceiling/],
    ['a board too thick', () => [lib, here(lib, caseChanged('c0', (c) => ({ ...c, rows: ['s1', 's2', 's3', 's4'].map((id) => ({ id, height: 152, thickness: 50 })) })))], /row s1 is past its limits/],
    ['the bottom row cut back', () => [lib, here(lib, caseChanged('c0', (c) => ({ ...c, rows: ['s1', 's2', 's3', 's4'].map((id) => ({ id, height: 152, thickness: 14, ...(id === 's4' ? { left: 50 } : {}) })) })))], /bottom row cut back/],
    ['a divider off its row', () => [crypt, here(crypt, caseChanged('k2', (c) => ({ ...c, dividers: c.dividers!.map((d, i) => (i ? d : { ...d, x: -50 })) })))], /is not on its row/],
    ['a divider in another', () => [crypt, here(crypt, caseChanged('k2', (c) => ({ ...c, dividers: [...c.dividers!, { ...c.dividers![0]!, id: 'zz', x: c.dividers![0]!.x + 2 }] })))], /in another divider/],
    ['a divider out of the coffin', () => [crypt, here(crypt, caseChanged('k1', (c) => ({ ...c, dividers: [{ id: 'k1d1', x: 0, thickness: 14, from: 's1', to: 's4' }] })))], /divider k1d1 sticks out of the coffin/],
    ['a bookcase over a poster', () => [lib, here(lib, caseChanged('c2', (c) => ({ ...c, x: 2500 })))], /poster h3 is covered/],
  ];
  it.each(walls)('R5: %s', (_, make, says) => {
    const [start, home] = make();
    expect(faults(start, home)).toMatch(says);
  });
});
