// Several chosen things moved at once (spec MT1 to MT8) without a screen: they land side by side in the order they
// stood, with what lies on them; what does not fit is told; nothing is ever lost, doubled or covered.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { crateOf } from './aim';
import { layoutFor } from './carpentry';
import type { Act } from './editing';
import type { Home } from './home';
import { libraryHome, libraryOf } from './library';
import { BOX_ID, lookId, placeId, type RoomPart } from './parts';
import { brokenPromises } from './reference/promises';
import { aimRow } from './row';
import { rectOf } from './support';
import { dropTogether, holderOf, ONE_GONE, packTogether, pickUpAll, putTogether, togetherQuestion, upTo } from './together';
import { SHELF_GONE } from './unpacking';

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Book', names: [id], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
/** Two high rows, well clear of the window. */
const tall: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 3000, name: 'Oak', width: 720, rows: [{ id: 's1', height: 240, thickness: 14 }, { id: 's2', height: 240, thickness: 14 }] };
const at = (thing: string, on: string, more: { x: number; pose?: string; angle?: number }): RoomPart => ({ id: placeId(thing), kind: 'place', at: { room: 'lib', on, pose: 'stand', ...more } });
const size = (id: string, w: number, h: number): RoomPart => ({ id: lookId(id), kind: 'look', w, h });
const order = (ids: readonly string[]): RoomPart => ({ id: BOX_ID, kind: 'box', order: [...ids] });
const names = (n: number, start = 'b') => Array.from({ length: n }, (_, i) => `${start}${i + 1}`);
const homeOf = (items: readonly Item[], parts: readonly RoomPart[]): Home => libraryHome(items, [...(parts.some((p) => p.id === tall.id) ? [] : [tall]), ...parts]).shown;
const spots = (h: Home) => h.here.state.spots;
const state = (h: Home) => ({ spots: h.here.state.spots, box: h.here.state.box });
const boxed = (h: Home) => h.here.state.box;
const rect = (h: Home, id: string) => rectOf(layoutFor(h.here), spots(h), id);
const owned = (h: Home) => new Set([...Object.keys(spots(h)), ...boxed(h)]);
const board = (h: Home, id: string) => layoutFor(h.here).board(id)!;
const run = (h: Home, act: Act) => act(h, () => '', []);
/** Books 28 wide standing from x on a row. */
const row = (ids: readonly string[], on: string, x = 0) => ids.flatMap((id, i) => [size(id, 28, 120), at(id, on, { x: x + i * 28 })]);
const books = (ids: readonly string[]) => ids.map((id) => item(id));
const xs = (h: Home, ids: readonly string[]) => ids.map((id) => [spots(h)[id]?.on, spots(h)[id]?.x]);

describe('MT3 dragged together', () => {
  const six = homeOf(books(names(6)), row(names(6), 'c1:s1'));
  const low = board(six, 'c1:s2');

  it('side by side in the order they stood, the one held where it is let go, whatever order they were chosen in', () => {
    const done = run(six, dropTogether({ ids: ['b5', 'b1', 'b3'], held: 'b3', x: low.x + 200, y: low.y - 130 }));
    expect(done).toMatchObject({ say: 'All 3 are on: Oak, bottom shelf.', changed: true });
    expect(xs(done.home, ['b1', 'b3', 'b5'])).toEqual([['c1:s2', 172], ['c1:s2', 200], ['c1:s2', 228]]);
    expect(xs(done.home, ['b2', 'b4', 'b6'])).toEqual(xs(six, ['b2', 'b4', 'b6']));
    expect(brokenPromises(done.home, owned(six))).toEqual([]);
  });

  it('from two shelves: the upper shelf first', () => {
    const h = homeOf(books(names(4)), [...row(['b1', 'b2'], 'c1:s2', 300), ...row(['b3', 'b4'], 'c1:s1', 100)]);
    const done = run(h, dropTogether({ ids: names(4), held: 'b3', x: low.x + 50, y: low.y - 130 }));
    expect(xs(done.home, ['b3', 'b4', 'b1', 'b2']).map(([, x]) => x)).toEqual([50, 78, 106, 134]);
  });

  it('those from the box come last, standing, and leave it', () => {
    const h = homeOf(books(names(5)), [...row(['b1', 'b2'], 'c1:s1'), ...['b3', 'b4', 'b5'].map((id) => size(id, 28, 120)), order(['b4', 'b5', 'b3'])]);
    const done = run(h, dropTogether({ ids: ['b3', 'b4', 'b2'], held: 'b4', x: low.x + 100, y: low.y - 130 }));
    expect(xs(done.home, ['b2', 'b4', 'b3']).map(([, x]) => x)).toEqual([72, 100, 128]);
    expect(boxed(done.home)).toEqual(['b5']);
  });

  it('each keeps how it stands and takes along what lies on it, chosen or not; a leaning one stands straight', () => {
    const h = homeOf(books(names(6)), [
      ...names(6).map((id) => size(id, 28, 120)),
      at('b1', 'c1:s1', { x: 0, pose: 'flat' }),
      at('b2', 'b1', { x: 10 }),
      at('b3', 'b1', { x: 60 }),
      at('b4', 'c1:s1', { x: 130, pose: 'face' }),
      at('b5', 'c1:s1', { x: 300 }),
      at('b6', 'c1:s1', { x: 328, angle: -8 }),
    ]);
    expect(spots(h).b6!.angle).toBe(-8);
    const done = run(h, dropTogether({ ids: ['b1', 'b2', 'b4', 'b6'], held: 'b2', x: low.x + 60, y: low.y - 160 }));
    expect(done.say).toBe('All 5 are on: Oak, bottom shelf.'); // b3 went along on b1
    expect(spots(done.home)).toMatchObject({ b1: { on: 'c1:s2', x: 60, pose: 'flat' }, b2: { on: 'b1', x: 10 }, b3: { on: 'b1', x: 60 }, b4: { on: 'c1:s2', x: 180, pose: 'face' }, b6: { on: 'c1:s2', pose: 'stand' } });
    expect(spots(done.home).b6!.angle ?? 0).toBe(0);
    expect(brokenPromises(done.home, owned(h))).toEqual([]);
  });

  it('they land just where the outline showed them', () => {
    const L = layoutFor(six.here);
    const [ids, x, y] = [['b2', 'b3', 'b4'], low.x + 500, low.y - 100];
    const group = pickUpAll(L, state(six), ids);
    if ('say' in group) throw new Error(group.say);
    const aim = aimRow(L, { ...group, held: 'b2' }, { x, y, crate: crateOf(six.here.wall) });
    if (aim.kind !== 'land') throw new Error(aim.kind);
    const done = run(six, dropTogether({ ids, held: 'b2', x, y })).home;
    for (const id of ids) expect(rectOf(L, aim.spots, id)).toEqual(rect(done, id));
  });

  it('a little along their own shelf they move that little; let go where they stood, nothing changes', () => {
    const [ids, r] = [['b5', 'b6'], rect(six, 'b5')];
    const along = run(six, dropTogether({ ids, held: 'b5', x: r.x + 20, y: r.y }));
    expect(xs(along.home, ids)).toEqual([['c1:s1', 132], ['c1:s1', 160]]);
    const same = run(six, dropTogether({ ids, held: 'b5', x: r.x, y: r.y }));
    expect(same).toMatchObject({ say: '', changed: false });
    expect(state(same.home)).toEqual(state(six));
  });
});

describe('MT4 let go over a lying book', () => {
  /** b1 (120 long) lies on the lower row; four of 28 stand above. */
  const h = homeOf(books(names(6)), [...row(names(6).slice(1), 'c1:s1'), size('b1', 20, 120), at('b1', 'c1:s2', { x: 200, pose: 'flat' })]);
  const over = rect(h, 'b1');

  it('all of them stand on it when they fit', () => {
    const done = run(h, dropTogether({ ids: ['b2', 'b3', 'b4'], held: 'b3', x: over.x + 40, y: over.y - 125 }));
    expect(xs(done.home, ['b2', 'b3', 'b4'])).toEqual([['b1', 12], ['b1', 40], ['b1', 68]]);
    expect(done.say).toBe('All 3 are on: Oak, bottom shelf.');
    expect(brokenPromises(done.home, owned(h))).toEqual([]);
  });

  it('beside one that stands on it already, when there is room for all; else all on the shelf', () => {
    const one = run(h, dropTogether({ ids: ['b2'], held: 'b2', x: over.x, y: over.y - 125 })).home;
    expect(xs(one, ['b2'])).toEqual([['b1', 0]]);
    const three = run(one, dropTogether({ ids: ['b3', 'b4', 'b5'], held: 'b3', x: over.x + 10, y: over.y - 125 })).home;
    expect(xs(three, ['b3', 'b4', 'b5'])).toEqual([['b1', 28], ['b1', 56], ['b1', 84]]);
    const five = run(h, dropTogether({ ids: names(6).slice(1), held: 'b2', x: over.x + 10, y: over.y - 125 })).home;
    expect(new Set(names(6).slice(1).map((id) => spots(five)[id]!.on))).toEqual(new Set(['c1:s2']));
  });
});

describe('MT4 one of them too high to stand on it', () => {
  it('all go on the shelf, none is left behind', () => {
    const rows = [{ id: 's1', height: 240, thickness: 14 }, { id: 's2', height: 170, thickness: 14 }];
    const h = homeOf(books(names(3)), [{ ...tall, rows } as RoomPart, size('b1', 30, 120), at('b1', 'c1:s2', { x: 200, pose: 'flat' }), size('b2', 28, 120), at('b2', 'c1:s1', { x: 0 }), size('b3', 28, 145), at('b3', 'c1:s1', { x: 40 })]);
    const over = rect(h, 'b1');
    const alone = run(h, dropTogether({ ids: ['b2'], held: 'b2', x: over.x + 20, y: over.y - 125 })).home;
    expect(spots(alone).b2!.on).toBe('b1');
    const both = run(h, dropTogether({ ids: ['b2', 'b3'], held: 'b2', x: over.x + 20, y: over.y - 125 })).home;
    expect([spots(both).b2!.on, spots(both).b3!.on]).toEqual(['c1:s2', 'c1:s2']);
  });
});

describe('MT5 what does not fit', () => {
  const full = (n: number, patch: Partial<Item> = {}, more: readonly RoomPart[] = []) =>
    homeOf([...books(names(n)), ...books(names(18, 'o')).map((o, i) => (i < 3 ? { ...o, ...patch } : o))], [...row(names(n), 'c1:s2'), ...row(names(18, 'o'), 'c1:s1'), ...more]);
  const inner = board(full(1), 'c1:s2').w;
  const taken = Math.floor(inner / 28) - 3; // room for three

  it('goes in the unpacking box, and the room says how many', () => {
    const h = full(taken);
    const ids = names(5, 'o');
    const done = run(h, putTogether({ ids, board: 'c1:s2' }));
    expect(done).toMatchObject({ say: '3 of 5 are on: Oak, bottom shelf. 2 did not fit and are in the unpacking box.', changed: true });
    expect(boxed(done.home)).toEqual(['o4', 'o5']);
    expect(brokenPromises(done.home, owned(h))).toEqual([]);
  });

  it('nothing moves when a wish or a decoration would have to go in it', () => {
    const wished = full(taken, { status: 'Wishlist' });
    const ids = ['o4', 'o5', 'o6', 'o1'];
    expect(run(wished, putTogether({ ids, board: 'c1:s2' })).changed).toBe(true); // o1 stands first and fits
    const last = run(wished, putTogether({ ids: ['o2', 'o3'], board: 'c1:s2' }));
    expect(last.changed).toBe(true);
    const narrow = full(taken + 2, { status: 'Wishlist' });
    const no = run(narrow, putTogether({ ids: ['o1', 'o2'], board: 'c1:s2' }));
    expect(no).toMatchObject({ say: 'o2 does not fit there, so nothing moved.', changed: false });
    expect(state(no.home)).toEqual(state(narrow));
  });

  it('no room at all, no such shelf, one that is gone, over nothing: nothing moves, and it says why', () => {
    const h = full(taken + 3);
    for (const [act, say] of [
      [putTogether({ ids: ['o1', 'o2'], board: 'c1:s2' }), 'No gap wide enough there, so nothing moved.'],
      [putTogether({ ids: ['o1', 'o2'], board: 'gone' }), SHELF_GONE],
      [putTogether({ ids: ['o1', 'nobody'], board: 'c1:s2' }), ONE_GONE],
      [packTogether({ ids: ['o1', 'nobody'] }), ONE_GONE],
      [dropTogether({ ids: ['o1', 'o2'], held: 'o1', x: 100, y: 5000 }), 'There is nothing under it there, so it went back.'],
    ] as const) {
      const done = run(h, act);
      expect(done).toMatchObject({ say, changed: false });
      expect(state(done.home)).toEqual(state(h));
    }
  });

  it('something lying across books that would fall holds them all', () => {
    const h = homeOf(books(names(4)), [...row(names(3), 'c1:s1', 100), size('b4', 20, 80), at('b4', 'b2', { x: -26, pose: 'flat' })]);
    expect(spots(h).b4!.on).toBe('b2');
    const no = run(h, putTogether({ ids: ['b1', 'b2', 'b3'], board: 'c1:s2' }));
    expect(no).toMatchObject({ say: 'b4 lies across the top and would fall. Move that first.', changed: false });
    const all = run(h, putTogether({ ids: names(4), board: 'c1:s2' })); // chosen too, it goes along and lies beside them
    expect(all.changed).toBe(true);
    expect(brokenPromises(all.home, owned(h))).toEqual([]);
  });
});

describe('MT6 into the box', () => {
  const h = homeOf(books(names(7)), [...row(names(4), 'c1:s1'), order(['b5', 'b6', 'b7'])]);
  const crate = crateOf(h.here.wall);

  it('dragged to it or by the button: all of them, after what waits there', () => {
    const dragged = run(h, dropTogether({ ids: ['b3', 'b1'], held: 'b1', x: crate.x + 60, y: crate.y }));
    expect(dragged).toMatchObject({ say: '2 are in the unpacking box.', changed: true });
    expect(boxed(dragged.home)).toEqual(['b5', 'b6', 'b7', 'b1', 'b3']);
    expect(boxed(run(h, packTogether({ ids: ['b3', 'b1'] })).home)).toEqual(['b5', 'b6', 'b7', 'b1', 'b3']);
  });

  it('onto a place in the open box, there; with some from the box itself, all of them there', () => {
    expect(boxed(run(h, packTogether({ ids: ['b2', 'b1'], before: 'b6' })).home)).toEqual(['b5', 'b1', 'b2', 'b6', 'b7']);
    expect(boxed(run(h, packTogether({ ids: ['b1', 'b7'], before: 'b5' })).home)).toEqual(['b1', 'b7', 'b5', 'b6']);
    expect(boxed(run(h, packTogether({ ids: ['b5', 'b6'], before: 'b5' })).home)).toEqual(['b5', 'b6', 'b7']);
    expect(boxed(run(h, packTogether({ ids: ['b5', 'b1'], before: 'b5' })).home)).toEqual(['b1', 'b5', 'b6', 'b7']);
    expect(run(h, packTogether({ ids: ['b5', 'b6'], before: null }))).toMatchObject({ say: 'Moved in the box.', changed: true });
    expect(run(h, packTogether({ ids: ['b5', 'b6'], before: 'b6' }))).toMatchObject({ say: '', changed: false });
    expect(run(h, packTogether({ ids: ['b5', 'b6'] }))).toMatchObject({ say: '', changed: false });
  });

  it('one question for all; none when only kept places go', () => {
    expect(togetherQuestion(h, ['b1', 'b2', 'b5'])).toBe('Put these 2 in the unpacking box?');
    expect(togetherQuestion(h, ['b1', 'b5'])).toBe('Put the one you chose in the unpacking box?');
    expect(togetherQuestion(h, ['b5', 'b6'])).toBeNull();
    const piled = homeOf(books(names(3)), [...names(3).map((id) => size(id, 28, 120)), at('b1', 'c1:s1', { x: 0, pose: 'flat' }), at('b2', 'b1', { x: 40 }), at('b3', 'c1:s1', { x: 200 })]);
    expect(togetherQuestion(piled, ['b1', 'b3'])).toBe('Put these 2 in the unpacking box? What lies on top goes along.');
    expect(boxed(run(piled, packTogether({ ids: ['b1', 'b3'] })).home).toSorted()).toEqual(['b1', 'b2', 'b3']);
    const wishes = homeOf(books(names(2)).map((i) => ({ ...i, status: 'Wishlist' as const })), row(names(2), 'c1:s1'));
    expect(togetherQuestion(wishes, names(2))).toBeNull();
  });
});

describe('MT1 all from one to another', () => {
  const lib = libraryOf(books(names(9)), [tall, ...row(['b3', 'b1', 'b2', 'b4'], 'c1:s1'), ...row(['b5'], 'c1:s2'), order(['b6', 'b8', 'b7', 'b9'])]);
  it('along the shelf or in the box, either way round; from one to another, only the one pressed', () => {
    expect(upTo(lib, 'b3', 'b2')).toEqual(['b3', 'b1', 'b2']);
    expect(upTo(lib, 'b4', 'b1')).toEqual(['b1', 'b2', 'b4']);
    expect(upTo(lib, 'b8', 'b9')).toEqual(['b8', 'b7', 'b9']);
    expect(upTo(lib, 'b3', 'b5')).toEqual(['b5']);
    expect(upTo(lib, 'b3', 'b8')).toEqual(['b8']);
    expect(upTo(lib, undefined, 'b2')).toEqual(['b2']);
    expect(upTo(lib, 'gone', 'b6')).toEqual(['b6']);
  });
});

describe('whatever is chosen and wherever it is let go', () => {
  const one = fc.record({ w: fc.integer({ min: 14, max: 64 }), h: fc.integer({ min: 90, max: 150 }), pose: fc.constantFrom('stand', 'stand', 'face', 'flat'), place: fc.constantFrom('top', 'low', 'box', 'on') });
  const room = fc.record({ things: fc.array(one, { minLength: 3, maxLength: 16 }), chosen: fc.array(fc.nat(15), { minLength: 1, maxLength: 9 }), held: fc.nat(8), x: fc.integer({ min: -30, max: 700 }), low: fc.boolean(), up: fc.integer({ min: 60, max: 260 }) });

  it('nothing floats, covers, falls or is lost; those not chosen stay; in the order they stood', async () => {
    await fc.assert(
      fc.property(room, ({ things, chosen, held, x, low, up }) => {
        const next: Record<string, number> = { 'c1:s1': 0, 'c1:s2': 0 };
        const parts = things.flatMap(({ w, h, pose, place }, i): RoomPart[] => {
          const [id, look] = [`b${i + 1}`, size(`b${i + 1}`, w, h)];
          if (place === 'box') return [look, order([])];
          if (place === 'on' && i && things[i - 1]!.pose === 'flat' && things[i - 1]!.place !== 'box') return [look, at(id, `b${i}`, { x: 0, pose })];
          const on = place === 'low' ? 'c1:s2' : 'c1:s1';
          const wide = pose === 'flat' ? h : pose === 'face' ? Math.round(h * 0.68) : w;
          next[on]! += wide + 40;
          return [look, at(id, on, { x: next[on]! - wide - 40, pose })];
        });
        const h = homeOf(books(names(things.length)), parts.filter((p, i, all) => p.kind !== 'box' || all.findIndex((q) => q.kind === 'box') === i));
        fc.pre(brokenPromises(h, owned(h)).length === 0);
        const ids = [...new Set(chosen.map((i) => `b${(i % things.length) + 1}`))];
        const b = board(h, low ? 'c1:s2' : 'c1:s1');
        const L = layoutFor(h.here);
        const group = pickUpAll(L, state(h), ids);
        const done = run(h, dropTogether({ ids, held: ids[held % ids.length]!, x: b.x + x, y: b.y - up })).home;
        expect(brokenPromises(done, owned(h))).toEqual([]);
        expect([...owned(done)].sort()).toEqual([...owned(h)].sort());
        if ('say' in group) return expect(state(done)).toEqual(state(h));
        const going = new Set(group.units.flatMap((u) => [u.id, ...Object.keys(u.up)]));
        for (const k of Object.keys(spots(h))) if (!going.has(k)) expect(rect(done, k)).toEqual(rect(h, k));
        const stood = group.units.map((u) => u.id).filter((id) => spots(done)[id]);
        const lefts = stood.map((id) => rect(done, id).x);
        if (state(done).spots !== state(h).spots) expect(lefts).toEqual(lefts.toSorted((p, q) => p - q));
        for (const u of group.units) if (spots(done)[u.id]) for (const k of Object.keys(u.up)) expect(spots(done)[k]).toEqual(u.up[k]);
        expect(holderOf(group, ids[held % ids.length]!)).toBeTruthy();
      }),
      { numRuns: Number(process.env.RUNS ?? 150) },
    );
  });
});
