// The look of several chosen books changed at once (spec K13 to K16), without a screen: one size, one pose and one pair
// of colours for all of them; what touched still touches, the others make room, and nothing leaves its shelf, falls or
// is covered.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { layoutFor } from './carpentry';
import type { Act } from './editing';
import type { Home } from './home';
import { thingOfItem } from './itemThings';
import { libraryHome } from './library';
import { flipAll, NONE_HERE, paintAll, plainAll, poseAll, resizeAll } from './looksTogether';
import { BOX_ID, lookId, placeId, type RoomPart } from './parts';
import { brokenPromises } from './reference/promises';
import { partsOf } from './saving';
import { rectOf, rootOf } from './support';
import type { Pose } from './things';

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Manga', names: [id], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
/** Two rows 720 wide, 240 and 170 high, well clear of the window. */
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 3000, name: 'Oak', width: 720, rows: [{ id: 's1', height: 240, thickness: 14 }, { id: 's2', height: 170, thickness: 14 }] };
const coffin: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 3000, name: 'Coffin', width: 520, shape: 'coffin', rows: [1, 2, 3, 4].map((n) => ({ id: `s${n}`, height: 190, thickness: 14 })) };
const at = (thing: string, on: string, more: { x: number; pose?: string; angle?: number; flipped?: boolean }): RoomPart => ({ id: placeId(thing), kind: 'place', at: { room: 'lib', on, pose: 'stand', ...more } });
const size = (id: string, w: number, h: number): RoomPart => ({ id: lookId(id), kind: 'look', w, h });
const order = (ids: readonly string[]): RoomPart => ({ id: BOX_ID, kind: 'box', order: [...ids] });
const names = (n: number) => Array.from({ length: n }, (_, i) => `b${i + 1}`);
const books = (ids: readonly string[]) => ids.map((id) => item(id));
/** What each home was read from: a changed one is saved and read back, as in the app, as only then its things have their new sizes. */
const from = new WeakMap<Home, { items: readonly Item[]; parts: readonly RoomPart[] }>();
function read(items: readonly Item[], parts: readonly RoomPart[]): Home {
  const home = libraryHome(items, parts).shown;
  from.set(home, { items, parts });
  return home;
}
const homeOf = (items: readonly Item[], parts: readonly RoomPart[]): Home => read(items, parts.some((p) => p.id === 'c1') ? parts : [oak, ...parts]);
const spots = (h: Home) => h.here.state.spots;
const looks = (h: Home) => h.here.state.looks ?? {};
const rect = (h: Home, id: string) => rectOf(layoutFor(h.here), spots(h), id);
const shelf = (h: Home, id: string) => rootOf(layoutFor(h.here), spots(h), id)[0];
const everything = (h: Home) => new Set([...Object.keys(spots(h)), ...h.here.state.box]);
function run(h: Home, act: Act) {
  const { home, say, changed } = act(h, () => '', []);
  const { items, parts } = from.get(h)!;
  const again = read(items, partsOf(home, parts));
  expect(spots(again)).toEqual(spots(home)); // reading it back moves nothing: all of it may stand there
  return { home: again, say, changed };
}
/** Manga at their first size, 28 by 146, standing one against the other from x. */
const row = (ids: readonly string[], on: string, x = 0) => ids.map((id, i) => at(id, on, { x: x + i * 28 }));
const xw = (h: Home, ids: readonly string[]) => ids.map((id) => [spots(h)[id]!.x, rect(h, id).w]);
const sound = (h: Home, was: Home) => {
  expect(brokenPromises(h, everything(was))).toEqual([]);
  for (const id of Object.keys(spots(was))) expect([id, shelf(h, id)]).toEqual([id, shelf(was, id)]);
};

describe('K14 one thickness for all', () => {
  it('those that touch still touch, thinner and thicker', () => {
    const h = homeOf(books(names(5)), row(names(5), 'c1:s1', 100));
    const thin = run(h, resizeAll({ ids: names(5), key: 'w', want: 20 }));
    expect(thin).toMatchObject({ say: 'All 5 are changed.', changed: true });
    expect(xw(thin.home, names(5))).toEqual([[100, 20], [120, 20], [140, 20], [160, 20], [180, 20]]);
    const thick = run(thin.home, resizeAll({ ids: names(5), key: 'w', want: 40 }));
    expect(xw(thick.home, names(5))).toEqual([[100, 40], [140, 40], [180, 40], [220, 40], [260, 40]]);
    sound(thick.home, h);
  });

  it('one that is not chosen between them slides along and keeps its own size', () => {
    const h = homeOf(books(names(4)), row(names(4), 'c1:s1'));
    const done = run(h, resizeAll({ ids: ['b1', 'b2', 'b4'], key: 'w', want: 48 })).home;
    expect(xw(done, names(4))).toEqual([[0, 48], [48, 48], [96, 28], [124, 48]]);
    expect(looks(done).b3).toBeUndefined();
  });

  it('they grow into the free place beside them before anything after it moves', () => {
    const h = homeOf(books(names(4)), [...row(['b1', 'b2'], 'c1:s1'), ...row(['b3', 'b4'], 'c1:s1', 100)]);
    expect(xw(run(h, resizeAll({ ids: ['b1', 'b2'], key: 'w', want: 45 })).home, names(4))).toEqual([[0, 45], [45, 45], [100, 28], [128, 28]]);
    expect(xw(run(h, resizeAll({ ids: ['b1', 'b2'], key: 'w', want: 60 })).home, names(4))).toEqual([[0, 60], [60, 60], [120, 28], [148, 28]]);
  });

  it('at the right end of the shelf the others slide left', () => {
    const h = homeOf(books(names(3)), row(names(3), 'c1:s1', 720 - 84));
    const done = run(h, resizeAll({ ids: names(3), key: 'w', want: 50 })).home;
    expect(xw(done, names(3))).toEqual([[570, 50], [620, 50], [670, 50]]);
    sound(done, h);
  });

  it('a full shelf: all on it go as far as all of them can, those on the other shelf all the way, and the room says so', () => {
    const [full, two] = [names(24), ['b25', 'b26']];
    const h = homeOf(books([...full, ...two]), [...row(full, 'c1:s1'), ...row(two, 'c1:s2')]);
    const done = run(h, resizeAll({ ids: [...full, ...two], key: 'w', want: 40 }));
    expect(done).toMatchObject({ changed: true, say: '2 of 26 are changed. The others went as far as they could: there is no more room on their shelf.' });
    expect(new Set(full.map((id) => rect(done.home, id).w))).toEqual(new Set([30])); // 24 times 30 is the whole 720
    expect(two.map((id) => rect(done.home, id).w)).toEqual([40, 40]);
    sound(done.home, h);
    const again = run(done.home, resizeAll({ ids: full, key: 'w', want: 40 }));
    expect(again).toMatchObject({ changed: false, say: 'They cannot go any further: there is no more room on their shelf.' });
  });

  it('a book cover out gets the thickness for when it is upright, and keeps its place', () => {
    const h = homeOf(books(names(3)), [at('b1', 'c1:s1', { x: 0 }), at('b2', 'c1:s1', { x: 28, pose: 'face' }), at('b3', 'c1:s1', { x: 127 })]);
    const done = run(h, resizeAll({ ids: names(3), key: 'w', want: 20 })).home;
    expect(looks(done).b2).toMatchObject({ w: 20 });
    expect(xw(done, names(3))).toEqual([[0, 20], [20, 99], [119, 20]]);
  });

  it('those in the box are changed too; one that is gone is left out; with none left, it says so', () => {
    const h = homeOf(books(names(3)), [at('b1', 'c1:s1', { x: 0 }), order(['b2', 'b3'])]);
    const done = run(h, resizeAll({ ids: ['b1', 'b2', 'gone'], key: 'w', want: 20 }));
    expect(done.say).toBe('Both are changed.');
    expect([looks(done.home).b1?.w, looks(done.home).b2?.w, looks(done.home).b3, looks(done.home).gone]).toEqual([20, 20, undefined, undefined]);
    expect(run(h, resizeAll({ ids: ['gone'], key: 'w', want: 20 }))).toMatchObject({ changed: false, say: NONE_HERE });
  });

  it('all of them that size already: nothing changes and nothing is said', () => {
    const h = homeOf(books(names(2)), row(names(2), 'c1:s1'));
    expect(run(h, resizeAll({ ids: names(2), key: 'w', want: 28 }))).toMatchObject({ changed: false, say: '' });
  });

  it('a pile: what lies on a chosen one stays on it, in the middle; the pile is higher', () => {
    const h = homeOf(books(names(3)), [at('b1', 'c1:s1', { x: 0, pose: 'flat' }), at('b2', 'b1', { x: 0, pose: 'flat' }), at('b3', 'c1:s1', { x: 146 })]);
    const done = run(h, resizeAll({ ids: ['b1', 'b2'], key: 'w', want: 40 })).home;
    expect(spots(done)).toMatchObject({ b1: { x: 0 }, b2: { on: 'b1', x: 0 }, b3: { x: 146 } });
    expect(rect(done, 'b1').y - rect(done, 'b2').y).toBe(40);
    const low = run(h, resizeAll({ ids: ['b1'], key: 'h', want: 120 })).home;
    expect(spots(low)).toMatchObject({ b1: { x: 13 }, b2: { x: -13 }, b3: { x: 146 } }); // b2 is as wide as before, so the pile is too
    sound(low, h);
  });

  it('two side by side on a lying book make room for each other there', () => {
    const h = homeOf(books(names(3)), [at('b1', 'c1:s1', { x: 0, pose: 'flat' }), size('b2', 28, 100), size('b3', 28, 100), at('b2', 'b1', { x: 40 }), at('b3', 'b1', { x: 68 })]);
    const done = run(h, resizeAll({ ids: ['b2', 'b3'], key: 'w', want: 40 })).home;
    expect(rect(done, 'b2').x + 40).toBeLessThanOrEqual(rect(done, 'b3').x);
    expect([rect(done, 'b2').w, rect(done, 'b3').w]).toEqual([40, 40]);
    sound(done, h);
  });

  it('a book lying across their tops keeps lying there, or they stay as they are', () => {
    const h = homeOf(books(names(6)), [...row(names(5), 'c1:s1'), at('b6', 'b1', { x: 0, pose: 'flat' })]);
    expect(spots(h).b6!.on).toBe('b1');
    for (const want of [14, 20, 40, 64]) sound(run(h, resizeAll({ ids: names(5), key: 'w', want })).home, h);
    for (const want of [90, 120, 150]) sound(run(h, resizeAll({ ids: ['b1', 'b3'], key: 'h', want })).home, h);
  });
});

describe('K14 one height for all', () => {
  it('as far as the shelf above allows, each shelf by itself, and the room says why', () => {
    const low: RoomPart = { ...oak, rows: [{ id: 's1', height: 240, thickness: 14 }, { id: 's2', height: 130, thickness: 14 }] };
    const h = homeOf(books(names(4)), [low, ...names(4).map((id) => size(id, 28, 100)), ...row(['b1', 'b2'], 'c1:s1'), ...row(['b3', 'b4'], 'c1:s2')]);
    const done = run(h, resizeAll({ ids: names(4), key: 'h', want: 150 }));
    expect(names(4).map((id) => rect(done.home, id).h).slice(0, 2)).toEqual([150, 150]);
    expect(rect(done.home, 'b3').h).toBe(rect(done.home, 'b4').h);
    expect(rect(done.home, 'b3').h).toBeLessThan(150);
    expect(rect(done.home, 'b3').h).toBeGreaterThan(100);
    expect(done.say).toBe('2 of 4 are changed. The others went as far as they could: the shelf above them is in the way.');
    sound(done.home, h);
  });

  it('cover out they are wider when higher, and still touch', () => {
    const h = homeOf(books(names(3)), [...names(3).map((id) => size(id, 28, 100)), ...names(3).map((id, i) => at(id, 'c1:s1', { x: i * 68, pose: 'face' }))]);
    expect(xw(run(h, resizeAll({ ids: names(3), key: 'h', want: 150 })).home, names(3))).toEqual([[0, 102], [102, 102], [204, 102]]);
  });
});

describe('K14 in a coffin', () => {
  it('beside its slanted sides they move inwards when that is needed', () => {
    const start = homeOf(books(names(8)), [coffin, ...names(8).map((id) => size(id, 28, 120)), ...row(names(4), 'c1:s2', 60), ...row(names(8).slice(4), 'c1:s4', 150)]);
    expect(Object.keys(spots(start))).toHaveLength(8);
    for (const key of ['w', 'h'] as const)
      for (const want of [14, 24, 36, 50, 64, 90, 130, 150]) {
        const done = run(start, resizeAll({ ids: names(8), key, want }));
        expect(done.changed).toBe(true);
        sound(done.home, start);
      }
  });

  it('a row against the slanted side of the top shelf grows higher as far as it can by moving away from the side', () => {
    const h = homeOf(books(names(3)), [coffin, ...names(3).map((id) => size(id, 28, 90)), ...row(names(3), 'c1:s1', 60)]);
    const done = run(h, resizeAll({ ids: names(3), key: 'h', want: 130 }));
    expect(names(3).map((id) => rect(done.home, id).h)).toEqual([130, 130, 130]);
    sound(done.home, h);
  });
});

describe('K15 how all of them stand', () => {
  it('cover out: from the left as many as there is room for, and the room says how many', () => {
    const h = homeOf(books(names(10)), row(names(10), 'c1:s1'));
    const done = run(h, poseAll({ ids: names(10), pose: 'face' }));
    expect(names(10).map((id) => spots(done.home)[id]!.pose)).toEqual([...Array(6).fill('face'), ...Array(4).fill('stand')]); // 6 of 99 and 4 of 28 are 706
    expect(done.say).toBe('6 of 10 show their covers now. There is no room for the others.');
    sound(done.home, h);
    const back = run(done.home, poseAll({ ids: names(10), pose: 'stand' }));
    expect(back.say).toBe('All 10 stand upright now.');
    expect(xw(back.home, names(10))).toEqual(names(10).map((_, i) => [i * 28, 28]));
  });

  it('room for only one of them: said of one', () => {
    const h = homeOf(books(names(23)), row(names(23), 'c1:s1')); // 76 free, and a cover is 71 wider than a spine
    const say = (pose: Pose) => run(h, poseAll({ ids: names(3), pose })).say;
    expect(say('face')).toBe('1 of 3 shows its cover now. There is no room for the others.');
    expect(say('flat')).toBe('There is no room for that where they stand.');
  });

  it('a pile whose books are all chosen: each stands as asked where it can, none falls', () => {
    const h = homeOf(books(names(3)), [at('b1', 'c1:s1', { x: 0, pose: 'flat' }), at('b2', 'b1', { x: 0, pose: 'flat' }), at('b3', 'c1:s1', { x: 200 })]);
    for (const pose of ['stand', 'face', 'flat'] as const) sound(run(h, poseAll({ ids: names(3), pose })).home, h);
  });

  it('all as asked already: nothing changes; none can: it says why and nothing changes', () => {
    const h = homeOf(books(names(26)).slice(0, 25), row(names(25), 'c1:s1'));
    expect(run(h, poseAll({ ids: names(25), pose: 'stand' }))).toMatchObject({ changed: false, say: '' });
    expect(run(h, poseAll({ ids: names(25), pose: 'face' }))).toMatchObject({ changed: false, say: 'There is no room for that where they stand.' });
  });

  it('upside down: all of them, also those already so among them; again, all the right way up', () => {
    const h = homeOf(books(names(3)), [at('b1', 'c1:s1', { x: 0 }), at('b2', 'c1:s1', { x: 28, flipped: true }), order(['b3'])]);
    const over = run(h, flipAll({ ids: names(3) }));
    expect([over.say, ...['b1', 'b2'].map((id) => spots(over.home)[id]!.flipped)]).toEqual(['They are upside down now.', true, true]);
    const back = run(over.home, flipAll({ ids: names(3) }));
    expect([back.say, ...['b1', 'b2'].map((id) => !!spots(back.home)[id]!.flipped)]).toEqual(['They are the right way up now.', false, false]);
    expect(xw(back.home, ['b1', 'b2'])).toEqual(xw(h, ['b1', 'b2']));
  });
});

describe('K13 colours, and back to how they came', () => {
  it('a colour goes on all of them, on shelves and in the box; what else they have stays', () => {
    const h = homeOf(books(names(4)), [...row(['b1', 'b2'], 'c1:s1'), order(['b3', 'b4']), { id: lookId('b1'), kind: 'look', title: 'Own', ink: '#eeeeee' }]);
    const done = run(h, paintAll({ ids: ['b1', 'b2', 'b3'], change: { colour: '#112233' } }));
    expect(done.say).toBe('All 3 are changed.');
    expect(looks(done.home)).toEqual({ b1: { title: 'Own', ink: '#eeeeee', colour: '#112233' }, b2: { colour: '#112233' }, b3: { colour: '#112233' } });
    expect(run(done.home, paintAll({ ids: ['b1', 'b2', 'b3'], change: { colour: '#112233' } }))).toMatchObject({ changed: false, say: '' });
  });

  it('back to how they came: sizes, colours and words; without room, all but the size', () => {
    const ids = names(3);
    const bases = new Map(books(names(27)).map((i) => [i.id, thingOfItem(i)]));
    const h = homeOf(books(ids), [...ids.map((id) => ({ id: lookId(id), kind: 'look', w: 20, colour: '#112233', title: 'Own' }) as RoomPart), ...ids.map((id, i) => at(id, 'c1:s1', { x: i * 20 }))]);
    const done = run(h, plainAll({ ids, bases }));
    expect(done).toMatchObject({ changed: true, say: 'They look as they did at first.' });
    expect(looks(done.home)).toEqual({});
    expect(xw(done.home, ids)).toEqual([[0, 28], [28, 28], [56, 28]]);
    expect(run(done.home, plainAll({ ids, bases }))).toMatchObject({ changed: false, say: '' });
    const many = names(27);
    const full = homeOf(books(many), [...many.map((id) => ({ id: lookId(id), kind: 'look', w: 26, colour: '#112233' }) as RoomPart), ...many.map((id, i) => at(id, 'c1:s1', { x: i * 26 }))]);
    const kept = run(full, plainAll({ ids: many, bases }));
    expect(kept.say).toBe('The old look is back, but 27 keep their size: there is no room for their old one.');
    expect(looks(kept.home).b1).toEqual({ w: 26 });
    sound(kept.home, full);
  });
});

interface Made {
  w: number;
  h: number;
  pose: string;
  place: string;
  gap: number;
  angle: number;
}

/** How wide it stands, leaning or not. */
function wideOf({ w, h, pose }: Made, lean: number): number {
  const t = (Math.abs(lean) * Math.PI) / 180;
  if (pose === 'stand') return w * Math.cos(t) + h * Math.sin(t);
  return pose === 'flat' ? h : Math.round(h * 0.68);
}

/**
 * A room with these things: on the two shelves from the left, on the lying one made before, or in the box. The coffin has
 * its own width; the straight bookcase is as wide as its fullest shelf needs, and `spare` more. `packed` leaves no gaps, so
 * that many a shelf is full and sizes do run out of room.
 */
function madeHome(things: readonly Made[], { slanted, spare, packed }: { slanted: boolean; spare: number; packed: boolean }): Home {
  const next: Record<string, number> = { 'c1:s1': slanted ? 60 : 0, 'c1:s2': slanted ? 20 : 0 };
  const placed = (made: Made, i: number): RoomPart[] => {
    const { pose, place } = made;
    const gap = packed ? 0 : made.gap;
    const [id, before] = [`b${i + 1}`, things[i - 1]];
    if (place === 'on' && before?.pose === 'flat' && before.place !== 'box') return [at(id, `b${i}`, { x: 0, pose })];
    const on = place === 'low' ? 'c1:s2' : 'c1:s1';
    const angle = pose === 'stand' && !gap ? made.angle : 0;
    const x = next[on]! + gap;
    next[on] = x + wideOf(made, angle);
    return [at(id, on, { x, pose, ...(angle ? { angle } : {}) })];
  };
  const parts = things.flatMap((made, i) => [size(`b${i + 1}`, made.w, made.h), ...(made.place === 'box' ? [] : placed(made, i))]);
  const boxed = names(things.length).filter((_, i) => things[i]!.place === 'box');
  const width = Math.min(Math.max(240, Math.ceil(Math.max(...Object.values(next))) + spare), 1400);
  return homeOf(books(names(things.length)), [slanted ? coffin : { ...oak, width }, ...parts, order(boxed)]);
}

/** The things that were on this shelf, as they stand along it in this room. */
const along = (now: Home, was: Home, on: string) =>
  Object.keys(spots(was))
    .filter((k) => spots(was)[k]!.on === on)
    .toSorted((p, q) => rect(now, p).x - rect(now, q).x);

/** Whether all of them have the size wanted; what the room said must say the same. */
function saidRight({ home, say }: { home: Home; say: string }, ids: readonly string[], { key, want }: { key: 'w' | 'h'; want: number }): boolean {
  const L = layoutFor(home.here);
  const all = ids.every((id) => L.thing(id)[key] === want);
  expect(say).toMatch(all ? /^$|changed\.|^Changed\./ : /as far as (they|it) could|cannot go any further/);
  return all;
}

describe('K14 and K15 in any room', () => {
  const one = fc.record({ w: fc.integer({ min: 14, max: 64 }), h: fc.integer({ min: 90, max: 150 }), pose: fc.constantFrom('stand', 'stand', 'stand', 'face', 'flat'), place: fc.constantFrom('top', 'top', 'low', 'box', 'on'), gap: fc.constantFrom(0, 0, 0, 12, 60), angle: fc.constantFrom(0, 0, 0, 8, -8) });
  const what = fc.oneof(
    fc.record({ key: fc.constant('w' as const), want: fc.oneof(fc.integer({ min: 14, max: 64 }), fc.constant(64)) }),
    fc.record({ key: fc.constant('h' as const), want: fc.oneof(fc.integer({ min: 90, max: 150 }), fc.constant(150)) }),
    fc.record({ pose: fc.constantFrom('stand' as const, 'face' as const, 'flat' as const) }),
  );
  const room = fc.record({ things: fc.array(one, { minLength: 2, maxLength: 24, size: 'max' }), chosen: fc.array(fc.nat(23), { minLength: 1, maxLength: 16, size: 'max' }), what, slanted: fc.boolean(), spare: fc.constantFrom(0, 0, 6, 30, 200), packed: fc.boolean() });

  it('nothing floats, covers, falls, is lost or leaves its shelf; the order along each shelf stays; the sizes are as said', async () => {
    let [changed, short] = [0, 0];
    await fc.assert(
      fc.property(room, ({ things, chosen, what, ...made }) => {
        const h = madeHome(things, made);
        fc.pre(brokenPromises(h, everything(h)).length === 0);
        const ids = [...new Set(chosen.map((i) => `b${(i % things.length) + 1}`))];
        const done = run(h, 'key' in what ? resizeAll({ ids, ...what }) : poseAll({ ids, pose: what.pose }));
        sound(done.home, h);
        expect([...everything(done.home)].sort()).toEqual([...everything(h)].sort());
        for (const on of ['c1:s1', 'c1:s2']) expect(along(done.home, h, on)).toEqual(along(h, h, on));
        for (const k of Object.keys(spots(h))) if (!ids.includes(k)) expect(looks(done.home)[k]).toEqual(looks(h)[k]);
        if ('key' in what && !saidRight(done, ids, what)) short++;
        if (done.changed) changed++;
        else expect(done.home.here.state.spots).toEqual(h.here.state.spots);
      }),
      { numRuns: Number(process.env.RUNS ?? 200) },
    );
    expect(changed).toBeGreaterThan(20); // the rooms made here do try it
    expect(short).toBeGreaterThan(2);
  });
});
