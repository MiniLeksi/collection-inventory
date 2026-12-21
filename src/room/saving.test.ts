// @vitest-environment node
// Saving both rooms as the parts of package P4a and opening them again (package P4c, check R10, decision 127): what is
// reopened is the same home; an unchanged home saves nothing; details the rules do not know are kept; a room saved
// by an older version, or broken parts, open without a crash.
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from '../data/db';
import { loadRoom, saveRooms } from '../data/roomRepo';
import type { Home } from './home';
import { BOX_ID, lookId, placeId, roomEdits, type RoomPart } from './parts';
import { book, prototypeStart, wallOf } from './reference/homes';
import { pictureOf } from './reference/picture';
import { homeFrom, partsOf, withLooks } from './saving';

const base = (id: string) => book(id);

/** A small home: a stepped bookcase with a divider and two books, one leaning; a wall shelf; a poster; a look. */
function small(): Home {
  const looks = { b2: { w: 40, colour: '#552233' } };
  const thing = withLooks(base, looks);
  const rows = [
    { id: 's1', height: 150, thickness: 14, left: 120 },
    { id: 's2', height: 152, thickness: 20, right: 90, side: 'left' as const },
  ];
  return {
    here: {
      wall: wallOf('lib', [{ id: 'c1', x: 100, name: 'Oak', width: 760, rows, dividers: [{ id: 'c1d1', x: 300, thickness: 12, from: 's1', to: 's2', height: 60 }], shape: 'glass' }], [
        { id: 'w1', x: 1400, y: 400, w: 300, name: 'Wall shelf 1', thickness: 30 },
        { id: 'p1', x: 1800, y: 690, w: 170, name: 'Plinth', plinth: true },
      ]),
      state: { spots: { b1: { on: 'c1:s2', x: 10, pose: 'stand', angle: -8 }, b2: { on: 'c1:s2', x: 80.25, pose: 'flat', flipped: true } }, box: ['b3'], looks, push: 'b1-1' },
      hangings: [{ id: 'h1', kind: 'raven', x: 2300, y: 100, size: 1 }, { id: 'h2', kind: 'sbat', x: 0, y: 0, size: 0.9, tilt: -12, on: { id: 'b1', side: 'spine', u: 10, v: 40 } }],
      thing,
    },
    there: { wall: { ...wallOf('crypt', [{ id: 'k1', x: 50, name: 'Coffin', shape: 'coffin' }]), built: { bay: 40, box: -20 } }, state: { spots: {}, box: ['b3'], looks }, hangings: [], thing },
  };
}

const reopened = (home: Home, parts: readonly RoomPart[]) => homeFrom(parts, { here: home.here.wall.room, base });
const noPush = (home: Home) => {
  const p = pictureOf(home);
  return p;
};

describe('R10 save and reopen', () => {
  it('a home saved as parts opens as the same home, the owner in the same room', () => {
    const home = small();
    const again = reopened(home, partsOf(home));
    expect(pictureOf(again)).toEqual(noPush(home));
    expect(again.here.wall.room).toBe('lib');
    expect(again.here.thing('b2').w).toBe(40);
  });

  it('the same parts opened again give the same home, each with places of its own (decision 162 reads a place once)', () => {
    const parts = partsOf(small());
    const [first, second] = [homeFrom(parts, { here: 'lib', base }), homeFrom(parts, { here: 'lib', base })];
    expect(pictureOf(second)).toEqual(pictureOf(first));
    const id = Object.keys(first.here.state.spots)[0]!;
    expect(second.here.state.spots[id]).not.toBe(first.here.state.spots[id]);
    (first.here.state.spots[id] as { x: number }).x += 500; // a careless change of one answer does not reach the next
    expect(pictureOf(homeFrom(parts, { here: 'lib', base }))).toEqual(pictureOf(second));
  });

  it('a place that cannot be read stays unread when the same parts are opened again', () => {
    const parts = [...partsOf(small()), { id: placeId('b9'), kind: 'place', at: { room: 'lib', on: 'c1:s1', x: 'far', pose: 'stand' } } as RoomPart];
    for (let i = 0; i < 2; i++) expect(homeFrom(parts, { here: 'lib', base }).here.state.spots.b9).toBeUndefined();
  });

  it('the room the owner is in is the device’s own: the same parts open in the other room', () => {
    const home = small();
    const there = homeFrom(partsOf(home), { here: 'crypt', base });
    expect(pictureOf({ here: there.there, there: there.here })).toEqual(pictureOf(home));
  });

  it('“press again to go past” is not saved: it is only for the press that follows', () => {
    const again = reopened(small(), partsOf(small()));
    expect(again.here.state.push).toBeUndefined();
  });

  it('saved parts are the P4a kinds, with a place and a look per thing', () => {
    const parts = partsOf(small());
    const ids = parts.map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['room:lib', 'room:crypt', 'c1', 'k1', 'w1', 'p1', 'h1', placeId('b1'), placeId('b2'), lookId('b2'), BOX_ID]));
    expect(parts.find((p) => p.id === placeId('b1'))).toEqual({ id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c1:s2', x: 10, pose: 'stand', angle: -8 } });
    expect(parts.find((p) => p.id === 'w1')).toMatchObject({ kind: 'wallShelf', room: 'lib', x: 1400, y: 400, width: 300, thickness: 30 });
  });

  it('a home that did not change saves nothing; a moved book saves only its place', () => {
    const home = small();
    const parts = partsOf(home);
    expect(roomEdits(parts, partsOf(reopened(home, parts), parts))).toEqual([]);
    const moved: Home = { ...home, here: { ...home.here, state: { ...home.here.state, spots: { ...home.here.state.spots, b1: { on: 'c1:s2', x: 12, pose: 'stand', angle: -8 } } } } };
    expect(roomEdits(parts, partsOf(moved, parts))).toEqual([{ kind: 'place', id: placeId('b1'), details: { at: { room: 'lib', on: 'c1:s2', x: 12, pose: 'stand', angle: -8 } } }]);
  });

  it('details and parts the rules do not know are kept: a wall colour, a decoration, a series, a newer kind', () => {
    const home = small();
    const others: RoomPart[] = [
      { id: 'room:lib', kind: 'room', wall: 'stone' },
      { id: 'c1', kind: 'bookcase', wood: 'oak' },
      { id: 'candle1', kind: 'decoration', shape: 'candle', lit: true },
      { id: 'series:berserk', kind: 'series', roman: true },
    ];
    const parts = partsOf(home, others);
    expect(parts.find((p) => p.id === 'room:lib')).toMatchObject({ wall: 'stone', bay: 0 });
    expect(parts.find((p) => p.id === 'c1')).toMatchObject({ wood: 'oak', name: 'Oak' });
    expect(parts).toContainEqual(others[2]);
    expect(parts).toContainEqual(others[3]);
  });

  it('a bookcase taken away, a book packed and a look undone are taken out of the saved parts', () => {
    const home = small();
    const parts = partsOf(home);
    const later: Home = {
      ...home,
      here: { ...home.here, wall: { ...home.here.wall, bookcases: [] }, state: { spots: {}, box: ['b3', 'b1', 'b2'] } },
      there: { ...home.there, state: { spots: {}, box: ['b3', 'b1', 'b2'] } },
    };
    const ids = partsOf(later, parts).map((p) => p.id);
    expect(ids).not.toContain('c1');
    expect(ids).not.toContain(placeId('b1'));
    expect(ids).not.toContain(lookId('b2'));
  });

  it('a room saved by an older version, with only some details, opens with the first sizes', () => {
    const parts: RoomPart[] = [
      { id: 'c0', kind: 'bookcase', room: 'lib', x: 0, name: 'By the window', width: 700, rows: [{ id: 's1', height: 152, thickness: 14 }], dividers: [] },
      { id: 'c9', kind: 'bookcase', room: 'lib', x: 900, name: 'Old' },
      { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'c0:s1', x: 10, pose: 'stand' } },
    ];
    const home = homeFrom(parts, { here: 'lib', base });
    expect(home.here.wall.bookcases).toEqual([
      { id: 'c0', x: 0, name: 'By the window', width: 700, rows: [{ id: 's1', height: 152, thickness: 14 }], dividers: [] },
      { id: 'c9', x: 900, name: 'Old' },
    ]);
    expect(home.here.state).toEqual({ spots: { b1: { on: 'c0:s1', x: 10, pose: 'stand' } }, box: [] });
    expect(home.there.wall).toEqual(wallOf('crypt', []));
  });

  it('a part with a detail it cannot read is left out, and saved again exactly as it was', () => {
    const broken: RoomPart[] = [
      { id: 'c7', kind: 'bookcase', room: 'lib', x: 0, name: 'Odd', rows: 'four' },
      { id: 'c8', kind: 'bookcase', room: 'lib', x: 900, name: 'Marble', shape: 'marble' },
      { id: 'w7', kind: 'wallShelf', room: 'lib', x: 10, y: 400, width: 300, name: 'Shelf', thickness: 'thick' },
      { id: placeId('b7'), kind: 'place', at: { room: 'lib', on: 'floor', x: 10, pose: 'stand', angle: 'a lot' } },
    ];
    const home = homeFrom(broken, { here: 'lib', base });
    expect(home.here.wall.bookcases).toEqual([]);
    expect(home.here.wall.shelves).toEqual([]);
    expect(home.here.state.spots).toEqual({});
    const again = partsOf(home, broken);
    for (const p of broken) expect(again).toContainEqual(p);
    expect(roomEdits(broken, again).filter((e) => broken.some((p) => p.id === e.id))).toEqual([]);
  });

  it('promise: broken or strange parts never crash, and only sound parts are used', async () => {
    const kinds = fc.constantFrom('room', 'bookcase', 'wallShelf', 'place', 'look', 'box', 'hanging', 'decoration', 'later');
    const part = fc.record({ id: fc.oneof(fc.constantFrom('room:lib', 'room:crypt', 'box', 'c1', 'place:b1', 'look:b1'), fc.string()), kind: kinds }).chain((p) =>
      fc.dictionary(fc.constantFrom('room', 'x', 'y', 'name', 'width', 'rows', 'dividers', 'shape', 'at', 'order', 'bay', 'box', 'thickness', 'plinth', 'top', 'w', 'h'), fc.anything()).map((d) => ({ ...d, ...p }) as RoomPart),
    );
    await fc.assert(
      fc.property(fc.array(part, { maxLength: 12 }), fc.constantFrom('lib' as const, 'crypt' as const), (parts, here) => {
        const home = homeFrom(parts, { here, base });
        for (const room of [home.here, home.there]) {
          for (const c of room.wall.bookcases) expect(Number.isFinite(c.x) && typeof c.name === 'string').toBe(true);
          for (const s of Object.values(room.state.spots)) expect(Number.isFinite(s.x) && typeof s.on === 'string').toBe(true);
          expect(room.state.box.every((k) => typeof k === 'string')).toBe(true);
        }
        expect(home.here.wall.room).toBe(here);
        expect(home.there.wall.room).not.toBe(here);
      }),
    );
  });
});

// Every detail read back from storage is checked (decision 130: StrykerJS showed these checks were barely tested).
// Each sound part is read exactly; each part with one detail spoiled is left out and saved again untouched.
const soundRow = { id: 's1', height: 150, thickness: 14, left: 10, right: 20, side: 'left' };
const soundDivider = { id: 'd1', x: 300, thickness: 12, from: 's1', to: 's1', height: 60 };
const SOUND = {
  bookcase: { id: 'c1', kind: 'bookcase', room: 'lib', x: 100, name: 'Oak', width: 700, shape: 'glass', rows: [soundRow], dividers: [soundDivider] },
  wallShelf: { id: 'w1', kind: 'wallShelf', room: 'lib', x: 10, y: 400, width: 300, name: 'Shelf', thickness: 30, plinth: true },
  place: { id: placeId('b1'), kind: 'place', at: { room: 'lib', on: 'floor', x: 10, pose: 'face', angle: 5, flipped: true, view: 2 } },
  hanging: {
    id: 'h1', kind: 'hanging', room: 'lib', shape: 'mine', at: { x: 1, y: 2 }, size: 0.9, flipped: true, tilt: -12, w: 3, h: 4, picture: 'abc',
    holds: { edge: 'w1', along: 5 }, on: { id: 'chest', side: '', u: 6, v: 7, wall: true },
  },
} satisfies Record<string, RoomPart>;

/** What one room holds of a part, by kind; empty when the part was left out. */
function readBack(parts: readonly RoomPart[]) {
  const { wall, state, hangings } = homeFrom(parts, { here: 'lib', base }).here;
  return { bookcase: wall.bookcases, wallShelf: wall.shelves, place: Object.entries(state.spots), hanging: hangings };
}

const spoilRow = (r: object) => ({ ...SOUND.bookcase, rows: [soundRow, r] });
const spoilDivider = (d: object) => ({ ...SOUND.bookcase, dividers: [d] });
const spoilAt = (at: object) => ({ ...SOUND.place, at: { ...SOUND.place.at, ...at } });
const spoilBox = (at: object) => ({ ...SOUND.hanging, at: { ...SOUND.hanging.at, ...at } });
const SPOILT: [string, RoomPart][] = [
  ...(
    [
      ['in no room', { room: 'attic' }], ['with no room', { room: undefined }], ['at no number', { x: '100' }], ['at NaN', { x: Number.NaN }],
      ['at infinity', { x: Number.POSITIVE_INFINITY }], ['with a number for a name', { name: 7 }], ['with no name', { name: undefined }],
      ['with a word for a width', { width: 'wide' }], ['of marble', { shape: 'marble' }], ['with no rows in a list', { rows: [] }],
      ['with rows that are not a list', { rows: 'four' }], ['with a row of null', { rows: [soundRow, null] }], ['with dividers that are not a list', { dividers: 'two' }],
      ['with a divider of null', { dividers: [null] }],
    ] as const
  ).map(([what, d]): [string, RoomPart] => [`a bookcase ${what}`, { ...SOUND.bookcase, ...d } as RoomPart]),
  ...(
    [
      ['a number for a name', { id: 2 }], ['a word for a height', { height: '150' }], ['no thickness', { thickness: undefined }],
      ['a word for its left step', { left: 'x' }], ['a word for its right step', { right: 'x' }], ['its side on the right', { side: 'right' }],
    ] as const
  ).map(([what, d]): [string, RoomPart] => [`a row with ${what}`, spoilRow({ ...soundRow, ...d }) as RoomPart]),
  ...(
    [
      ['a number for a name', { id: 2 }], ['no place', { x: undefined }], ['a word for a thickness', { thickness: '12' }],
      ['a number for its top row', { from: 1 }], ['a number for its bottom row', { to: 1 }], ['a word for a height', { height: 'x' }],
    ] as const
  ).map(([what, d]): [string, RoomPart] => [`a divider with ${what}`, spoilDivider({ ...soundDivider, ...d }) as RoomPart]),
  ...(
    [
      ['in no room', { room: 'attic' }], ['at no number', { x: 'x' }], ['with a number for a name', { name: 7 }], ['with no height on the wall', { y: '400' }],
      ['with no width', { width: undefined }], ['with a word for a thickness', { thickness: 'thick' }], ['that is a plinth by a word', { plinth: 'yes' }],
      ['that says it is not a plinth', { plinth: false }],
    ] as const
  ).map(([what, d]): [string, RoomPart] => [`a wall shelf ${what}`, { ...SOUND.wallShelf, ...d } as RoomPart]),
  ['a place with a name that is not a place', { ...SOUND.place, id: 'b1' }],
  ['a place with no spot', { ...SOUND.place, at: null }],
  ['a place with a list for a spot', { ...SOUND.place, at: [] }],
  ...(
    [
      ['in no room', { room: 'attic' }], ['on a number', { on: 5 }], ['at a word', { x: '10' }], ['lying', { pose: 'lying' }],
      ['leaning a lot', { angle: 'a lot' }], ['said not to be flipped', { flipped: false }], ['as view 0', { view: 0 }], ['as view 1.5', { view: 1.5 }],
      ['as view −1', { view: -1 }], ['as view "2"', { view: '2' }],
    ] as const
  ).map(([what, d]): [string, RoomPart] => [`a thing ${what}`, spoilAt(d) as RoomPart]),
  ...(
    [
      ['in no room', { room: 'crypt ' }], ['of no kind there is', { shape: 'poster' }], ['with a number for a kind', { shape: 5 }],
      ['with no kind', { shape: undefined }], ['with no place', { at: null }], ['with no size', { size: undefined }], ['of size 0', { size: 0 }],
      ['of a size below 0', { size: -1 }], ['with a word for its size', { size: '1' }], ['said not to be flipped', { flipped: false }],
      ['with a word for its tilt', { tilt: 'left' }], ['with a width of 0', { w: 0 }], ['with a height below 0', { h: -2 }],
      ['with a number for its picture', { picture: 5 }], ['holding on to a number', { holds: { edge: 5, along: 0 } }],
      ['holding on to an edge but not how far along', { holds: { edge: 'w1' } }], ['holding on to a word', { holds: 'w1' }],
      ['stuck on a word, as before P13a', { on: 'w1' }], ['stuck on something with no v', { on: { id: 'c1', side: 'l', u: 1 } }],
      ['stuck on a side by a number', { on: { id: 'c1', side: 1, u: 1, v: 2 } }], ['stuck on the wall said not to be', { on: { id: 'c1', side: 'l', u: 1, v: 2, wall: false } }],
      ['in the old shape before P13a', { shape: undefined, name: 'a poster', at: { x: 1, y: 2, w: 3, h: 4 }, top: 100 }],
    ] as const
  ).map(([what, d]): [string, RoomPart] => [`a decoration ${what}`, { ...SOUND.hanging, ...d } as RoomPart]),
  ...(['x', 'y'] as const).flatMap((k): [string, RoomPart][] => [
    [`a decoration with a word for its ${k}`, spoilBox({ [k]: 'x' }) as RoomPart],
    [`a decoration with no ${k}`, spoilBox({ [k]: undefined }) as RoomPart],
  ]),
];

describe('R10, DE8 every detail read back is checked', () => {
  it('a sound part of each kind is read exactly', () => {
    expect(readBack([SOUND.bookcase]).bookcase).toStrictEqual([{ id: 'c1', x: 100, name: 'Oak', width: 700, rows: [soundRow], dividers: [soundDivider], shape: 'glass' }]);
    expect(readBack([SOUND.wallShelf]).wallShelf).toStrictEqual([{ id: 'w1', x: 10, y: 400, w: 300, name: 'Shelf', thickness: 30, plinth: true }]);
    expect(readBack([SOUND.place]).place).toStrictEqual([['b1', { on: 'floor', x: 10, pose: 'face', angle: 5, flipped: true, view: 2 }]]);
    expect(readBack([SOUND.hanging]).hanging).toStrictEqual([
      { id: 'h1', kind: 'mine', x: 1, y: 2, size: 0.9, flipped: true, tilt: -12, w: 3, h: 4, picture: 'abc', holds: { edge: 'w1', along: 5 }, on: { id: 'chest', side: '', u: 6, v: 7, wall: true } },
    ]);
  });

  it('a bookcase of each shape is read', () => {
    for (const shape of ['wood', 'glass', 'stone', 'coffin']) expect(readBack([{ ...SOUND.bookcase, shape }]).bookcase[0]?.shape).toBe(shape);
  });

  it('a part saved under a name the home also uses is written once, as the home has it', () => {
    const home = homeFrom([SOUND.bookcase], { here: 'lib', base });
    const saved = partsOf(home, [{ ...SOUND.bookcase, rows: 'four' }]).filter((p) => p.id === 'c1');
    expect(saved).toStrictEqual([SOUND.bookcase]);
  });

  it('the fewest details each kind needs are enough', () => {
    const bare = (p: RoomPart, ...drop: string[]) => Object.fromEntries(Object.entries(p).filter(([k]) => !drop.includes(k))) as RoomPart;
    expect(readBack([bare(SOUND.bookcase, 'width', 'shape', 'rows', 'dividers')]).bookcase).toStrictEqual([{ id: 'c1', x: 100, name: 'Oak' }]);
    expect(readBack([{ ...SOUND.bookcase, rows: [{ id: 's1', height: 150, thickness: 14 }], dividers: [{ id: 'd1', x: 3, thickness: 12, from: 's1', to: 's1' }] }]).bookcase).toHaveLength(1);
    expect(readBack([bare(SOUND.wallShelf, 'thickness', 'plinth')]).wallShelf).toStrictEqual([{ id: 'w1', x: 10, y: 400, w: 300, name: 'Shelf' }]);
    expect(readBack([{ ...SOUND.place, at: { room: 'lib', on: 'floor', x: 10, pose: 'flat' } }]).place).toStrictEqual([['b1', { on: 'floor', x: 10, pose: 'flat' }]]);
    expect(readBack([bare(SOUND.hanging, 'flipped', 'tilt', 'w', 'h', 'picture', 'holds', 'on')]).hanging).toStrictEqual([{ id: 'h1', kind: 'mine', x: 1, y: 2, size: 0.9 }]);
  });

  it('a thing saved standing straight (angle 0) opens with no angle', () => {
    expect(readBack([spoilAt({ angle: 0, pose: 'stand' })]).place).toStrictEqual([['b1', { on: 'floor', x: 10, pose: 'stand', flipped: true, view: 2 }]]);
  });

  it.each(SPOILT)('%s is left out, and saved again exactly as it was', (_what, part) => {
    const back = readBack([part]);
    expect([...back.bookcase, ...back.wallShelf, ...back.place, ...back.hanging]).toEqual([]);
    const home = homeFrom([part], { here: 'lib', base });
    expect(partsOf(home, [part]).filter((p) => p.id === part.id)).toStrictEqual([part]);
  });

  it('a sound part the home no longer has is taken out; a spoilt one with the same name is kept', () => {
    const empty = homeFrom([], { here: 'lib', base });
    for (const p of Object.values(SOUND)) expect(partsOf(empty, [p]).map((q) => q.id)).not.toContain(p.id);
    expect(partsOf(empty, [{ id: 'room:lib', kind: 'room', bay: 3 }]).find((p) => p.id === 'room:lib')).toStrictEqual({ id: 'room:lib', kind: 'room', bay: 0, box: 0 });
    for (const p of [{ id: 'look:b1', kind: 'look', w: 9 }, { id: BOX_ID, kind: 'box', order: ['b1'] }] as RoomPart[]) {
      expect(partsOf(empty, [p]).find((q) => q.id === p.id)).not.toStrictEqual(p);
    }
    const strange: RoomPart[] = [{ id: 'room:attic', kind: 'room', bay: 3 }, { id: 'b1', kind: 'look', w: 9 }, { id: 'box2', kind: 'box', order: ['b1'] }];
    for (const p of strange) expect(partsOf(empty, [p])).toContainEqual(p);
  });

  it('a detail taken away is cleared in the saved part, and the details the rules do not know stay', () => {
    const home = homeFrom([{ ...SOUND.bookcase, width: undefined, shape: undefined }, SOUND.wallShelf, SOUND.hanging], { here: 'lib', base });
    const lib = home.here;
    const later: Home = {
      ...home,
      here: { ...lib, wall: { ...lib.wall, shelves: lib.wall.shelves.map(({ plinth: _p, ...s }) => s) }, hangings: lib.hangings.map(({ flipped: _f, on: _o, ...h }) => h) },
    };
    const before: RoomPart[] = [{ ...SOUND.bookcase, wood: 'oak' }, { ...SOUND.wallShelf, colour: 'red' }, { ...SOUND.hanging, glow: 2 }];
    const saved = partsOf(later, before);
    const c1 = saved.find((p) => p.id === 'c1')!;
    expect(c1.wood).toBe('oak');
    expect('width' in c1 || 'shape' in c1).toBe(false);
    const w1 = saved.find((p) => p.id === 'w1')!;
    expect([w1.colour, 'plinth' in w1]).toEqual(['red', false]);
    const h1 = saved.find((p) => p.id === 'h1')!;
    expect([h1.glow, 'flipped' in h1, 'on' in h1, h1.tilt]).toEqual([2, false, false, -12]);
  });

  it('a look is saved whole: details the owner took back are gone', () => {
    const looks = { b2: { w: 40 } };
    const home = homeFrom([{ id: lookId('b2'), kind: 'look', w: 40 }], { here: 'lib', base });
    expect(home.here.state.looks).toEqual(looks);
    const saved = partsOf(home, [{ id: lookId('b2'), kind: 'look', w: 40, colour: '#552233', k: 3 }]);
    expect(saved.find((p) => p.id === lookId('b2'))).toStrictEqual({ id: lookId('b2'), kind: 'look', w: 40 });
  });

  it('a look with a size that is not a size opens with the first size; its other details stay', () => {
    const parts: RoomPart[] = [{ id: lookId('b2'), kind: 'look', w: 0, h: -1, k: 'x', colour: '#552233' }, { id: lookId('b3'), kind: 'look', w: 40, h: 1, k: 2 }];
    expect(homeFrom(parts, { here: 'lib', base }).here.state.looks).toStrictEqual({ b2: { colour: '#552233' }, b3: { w: 40, h: 1, k: 2 } });
  });

  it('the box keeps each name once, only names, in order; room settings that are not numbers are 0', () => {
    const parts: RoomPart[] = [
      { id: 'box2', kind: 'box', order: ['b9'] },
      { id: BOX_ID, kind: 'box', order: ['b2', 7, 'b1', 'b2', null] },
      { id: 'room:lib', kind: 'room', bay: 'wide', box: 12 },
      { id: 'room:crypt', kind: 'room', bay: 40, box: Number.NaN },
    ];
    const home = homeFrom(parts, { here: 'lib', base });
    expect(home.here.state.box).toEqual(['b2', 'b1']);
    expect([home.here.wall.built, home.there.wall.built]).toEqual([{ bay: 0, box: 12 }, { bay: 40, box: 0 }]);
    expect(homeFrom([{ id: BOX_ID, kind: 'box', order: 'b1' }], { here: 'lib', base }).here.state.box).toEqual([]);
  });

  it('bookcases and wall shelves open in order along the wall, the same place in name order, each in its own room', () => {
    const at = (id: string, x: number, room = 'lib') => ({ ...SOUND.bookcase, id, x, room });
    const shelf = (id: string, x: number) => ({ ...SOUND.wallShelf, id, x });
    const home = homeFrom([at('c3', 50), at('c2', 900), at('c1', 900), at('k1', 0, 'crypt'), shelf('w2', 20), shelf('w1', 900), shelf('w0', 900)], { here: 'lib', base });
    expect(home.here.wall.bookcases.map((c) => c.id)).toEqual(['c3', 'c1', 'c2']);
    expect(home.here.wall.shelves.map((s) => s.id)).toEqual(['w2', 'w0', 'w1']);
    expect(home.there.wall.bookcases.map((c) => c.id)).toEqual(['k1']);
    const hung = homeFrom([{ ...SOUND.hanging, room: 'crypt' }, { ...SOUND.place, at: { ...SOUND.place.at, room: 'crypt' } }], { here: 'lib', base });
    expect([hung.here.hangings, hung.here.state.spots]).toEqual([[], {}]);
    expect([hung.there.hangings.length, Object.keys(hung.there.state.spots)]).toEqual([1, ['b1']]);
  });
});

describe('R10 through the database', () => {
  let db: CollectionDb;
  beforeEach(() => {
    db = new CollectionDb(`test-${crypto.randomUUID()}`);
  });
  afterEach(async () => {
    await db.delete();
  });

  it('the approved rooms, saved and read back from the database, are the same rooms', { timeout: 60_000 }, async () => {
    const start = await prototypeStart('lib');
    const parts = partsOf(start.home);
    await saveRooms(db, [], parts);
    const again = homeFrom(await loadRoom(db), { here: 'lib', base: start.base });
    expect(pictureOf(again)).toEqual(pictureOf(start.home));
    expect(roomEdits(await loadRoom(db), partsOf(again, await loadRoom(db)))).toEqual([]);
  });
});
