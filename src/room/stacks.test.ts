// Whole series out of the unpacking box (spec U9 and U10) without a screen: what stacks with what, and where a stack
// stands on a shelf: side by side, in volume order, never one left of the volume before it.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { crateOf } from './aim';
import type { Done } from './editing';
import type { Home } from './home';
import { libraryHome, libraryOf } from './library';
import { BOX_ID, lookId, placeId, type RoomPart } from './parts';
import { layoutFor } from './carpentry';
import { aimStack, dropStack, putStackOn, stackOf, stacksOf, volumesOf } from './stacks';
import { shapeOf } from './bookcase';
import { STANDING } from './place';
import { coffinHalf, coffinOutline, insideOutline } from './reference/geometry';
import { rectOf } from './support';
import { sizeOf } from './things';
import { NOT_IN_BOX, SHELF_GONE } from './unpacking';

const item = (id: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Manga', names: ['Berserk'], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };
const at = (thing: string, on: string, more: { x: number; pose?: string; room?: string }): RoomPart => ({ id: placeId(thing), kind: 'place', at: { room: 'lib', on, pose: 'stand', ...more } });
const order = (ids: readonly string[]): RoomPart => ({ id: BOX_ID, kind: 'box', order: [...ids] });
const volumes = (n: number) => Array.from({ length: n }, (_, i) => item(`b${i + 1}`, { volume: i + 1 }));
const idsOf = (things: ReadonlyArray<{ id: string }>) => things.map((t) => t.id);
const home = (items: readonly Item[], parts: readonly RoomPart[]) => libraryHome(items, parts).shown;
const spotsOf = (h: Home) => h.here.state.spots;

/** The x of each volume on the shelf, in volume order; the promise of U10 is that it only goes up. */
const along = (done: Done, ids: readonly string[]) => ids.filter((id) => spotsOf(done.home)[id]).map((id) => spotsOf(done.home)[id]!.x);
/** The middle of the second row of the first bookcase, in room units. */
const secondRow = (h: Home) => layoutFor(h.here).board('c1:s2')!;

describe('U9 what stacks with what', () => {
  const waiting = [
    item('b10', { volume: 10 }),
    item('d', { type: 'Book', names: ['Dracula'] }),
    item('a1', { names: ['Akira'], volume: 1 }),
    item('b2', { volume: 2, names: ['Beruseruku', 'Berserk'] }),
    item('b9', { volume: 9 }),
    item('g', { type: 'Figure', names: ['Guts'], series: ' berserk ' }),
    item('p', { type: 'Funko Pop', names: ['Griffith'], series: 'Berserk' }),
    item('x', { type: 'Figure', names: ['Nobody'] }),
    item('y', { type: 'Figure', names: ['No one'] }),
    item('e', { type: 'Book', names: ['Dracula'] }),
  ];
  const { box } = libraryOf(waiting, [oak, order(idsOf(waiting))]);

  it('manga by series in volume order, figures and Pops by theirs, anything else by itself, each where its first one waits', () => {
    expect(stacksOf(box).map((s) => [s.name, idsOf(s.things)])).toEqual([
      ['Berserk', ['b9', 'b10']],
      ['Dracula', ['d']],
      ['Akira', ['a1']],
      ['Beruseruku', ['b2']],
      ['berserk', ['g', 'p']],
      ['Nobody', ['x']],
      ['No one', ['y']],
      ['Dracula', ['e']],
    ]);
    expect(stacksOf([])).toEqual([]);
  });

  it('a stack is found by its own name, also after some of it went; a thing’s id finds none', () => {
    const [first] = stacksOf(box);
    expect(stackOf(box, first!.id)).toEqual(first);
    expect(idsOf(stackOf(box.filter((t) => t.id !== 'b9'), first!.id)!.things)).toEqual(['b10']);
    expect(stackOf([], first!.id)).toBeUndefined();
    expect(stackOf(box, 'b9')).toBeUndefined();
    expect(new Set(stacksOf(box).map((s) => s.id)).size).toBe(8);
  });

  it('the volumes in words', () => {
    const words = (...vols: Array<number | undefined>) => volumesOf({ id: '', name: '', things: vols.map((volume, i) => ({ ...box[0]!, item: item(`${i}`, { volume }) })) });
    expect(words(1, 2, 3, 5, 7, 8)).toBe('1 to 3, 5, 7, 8');
    expect(words(0, 1, 1, 2, undefined)).toBe('0 to 2');
    expect(words(undefined)).toBe('');
  });
});

describe('U10 a stack on a shelf', () => {
  it('stands side by side in volume order from where it is let go, and leaves the box', () => {
    const items = volumes(5);
    const h = home(items, [oak, order(['b3', 'b1', 'b5', 'b2', 'b4'])]);
    const b = secondRow(h);
    const ids = idsOf(items);
    const done = dropStack({ ids, name: 'Berserk', x: b.x + 100, y: b.y - 150 })(h);
    expect(done).toMatchObject({ say: 'All 5 of Berserk are on: Oak, second shelf.', changed: true });
    expect(along(done, ids)).toEqual([100, 128, 156, 184, 212]);
    expect(ids.every((id) => spotsOf(done.home)[id]!.on === 'c1:s2')).toBe(true);
    expect(done.home.here.state.box).toEqual([]);
  });

  it('lands where the outline showed it', () => {
    const h = home(volumes(5), [oak, order(idsOf(volumes(5)))]);
    const b = secondRow(h);
    const [ids, x, y] = [idsOf(volumes(5)), b.x + 100, b.y - 150];
    const L = layoutFor(h.here);
    const aim = aimStack(L, { ids, rest: spotsOf(h) }, { x, y, crate: crateOf(h.here.wall) });
    const done = dropStack({ ids, name: 'Berserk', x, y })(h);
    expect(aim).toMatchObject({ kind: 'land', on: 'c1:s2' });
    if (aim.kind === 'land') for (const id of ids) expect(rectOf(L, aim.spots, id)).toEqual(rectOf(L, spotsOf(done.home), id));
  });

  it('let go near the end, it starts further left, where there is room for all', () => {
    const items = volumes(6);
    const h = home(items, [oak, order(idsOf(items))]);
    const b = secondRow(h);
    const done = dropStack({ ids: idsOf(items), name: 'Berserk', x: b.x + b.w - 40, y: b.y - 150 })(h);
    expect(along(done, idsOf(items))[0]).toBeCloseTo(b.w - 6 * 28, 1);
  });

  it('more than the shelf holds: as many as fit, in order, the rest stay in the box; one left is said as one', () => {
    const items = volumes(40);
    const ids = idsOf(items);
    const h = home(items, [oak, order(ids)]);
    const b = secondRow(h);
    const fits = Math.floor(b.w / 28);
    const done = dropStack({ ids, name: 'Berserk', x: b.x + b.w / 2, y: b.y - 150 })(h);
    expect(done.say).toBe(`${fits} of Berserk are on: Oak, second shelf. ${40 - fits} did not fit and are still in the box.`);
    expect(done.home.here.state.box).toEqual(ids.slice(fits));
    expect(along(done, ids)).toEqual(ids.slice(0, fits).map((_, i) => i * 28));
    const one = putStackOn({ ids: ids.slice(0, fits + 1), name: 'Berserk', board: 'c1:s2' })(h);
    expect(one.say).toMatch(/ 1 did not fit and is still in the box\.$/);
  });

  it('round what stands there already: on to the next gap to the right, never back to the left', () => {
    const items = [...volumes(20), item('o', { names: ['Akira'], volume: 1 }), item('q', { names: ['Akira'], volume: 2 })];
    const ids = idsOf(volumes(20));
    const h = home(items, [oak, order(ids), at('o', 'c1:s2', { x: 150 }), at('q', 'c1:s2', { x: 330 })]);
    const b = secondRow(h);
    const done = dropStack({ ids, name: 'Berserk', x: b.x + 200, y: b.y - 150 })(h);
    const xs = along(done, ids);
    expect(xs[0]).toBe(178); // the start of the gap it was let go in
    expect(xs).toEqual([...xs].sort((p, q) => p - q));
    expect(xs.length).toBeGreaterThan(5);
    expect(spotsOf(done.home).o!.x).toBe(150);
    expect(done.home.here.state.box).toEqual(ids.slice(xs.length));
  });

  it('a volume too tall for the shelf stays in the box, and the ones after it still go', () => {
    const low: RoomPart = { ...oak, rows: [{ id: 's1', height: 205, thickness: 18 }, { id: 's2', height: 147, thickness: 18 }] };
    const items = volumes(3);
    const h = home(items, [low, order(idsOf(items)), { id: lookId('b2'), kind: 'look', h: 150 }]);
    const done = putStackOn({ ids: idsOf(items), name: 'Berserk', board: 'c1:s2' })(h);
    expect(done.home.here.state.box).toEqual(['b2']);
    expect(along(done, idsOf(items))).toEqual([0, 28]);
  });

  it('nowhere to stand, over the chest, on a full shelf or a shelf that is gone: nothing changes, and it says why', () => {
    const items = [...volumes(3), ...Array.from({ length: 30 }, (_, i) => item(`o${i}`, { names: ['Akira'], volume: i + 1 }))];
    const ids = idsOf(volumes(3));
    const empty = home(items, [oak, order(ids)]);
    const b = secondRow(empty);
    const full = home(items, [oak, order(ids), ...items.slice(3, 3 + Math.floor(b.w / 28)).map((o, i) => at(o.id, 'c1:s2', { x: i * 28 }))]);
    const crate = crateOf(empty.here.wall);
    for (const [h, act, say] of [
      [empty, dropStack({ ids, name: 'Berserk', x: b.x, y: 5000 }), 'There is nothing under it there, so it went back.'],
      [empty, dropStack({ ids, name: 'Berserk', x: crate.x + 40, y: crate.y }), ''],
      [full, putStackOn({ ids, name: 'Berserk', board: 'c1:s2' }), 'No gap wide enough there, so nothing moved.'],
      [empty, putStackOn({ ids, name: 'Berserk', board: 'gone' }), SHELF_GONE],
      [empty, putStackOn({ ids: ['b1', 'nobody'], name: 'Berserk', board: 'c1:s2' }), NOT_IN_BOX],
    ] as const) {
      const done = act(h);
      expect(done).toMatchObject({ say, changed: false });
      expect(done.home.here.state).toEqual(h.here.state);
    }
  });

  it('let go over a book standing cover out, they stand beside it on its shelf', () => {
    const items = [...volumes(2), item('o', { names: ['Akira'] })];
    const h = home(items, [oak, order(['b1', 'b2']), at('o', 'c1:s2', { x: 100, pose: 'flat' })]);
    const L = layoutFor(h.here);
    const o = rectOf(L, spotsOf(h), 'o');
    const done = dropStack({ ids: ['b1', 'b2'], name: 'Berserk', x: o.x + 20, y: o.y - 146 })(h);
    expect(done.changed).toBe(true);
    expect([spotsOf(done.home).b1!.on, spotsOf(done.home).b2!.on]).toEqual(['c1:s2', 'c1:s2']);
  });

  it('a stack of one goes as it does one by one', () => {
    const h = home(volumes(1), [oak, order(['b1'])]);
    const b = secondRow(h);
    expect(dropStack({ ids: ['b1'], name: 'Berserk', x: b.x + 50, y: b.y - 150 })(h)).toMatchObject({ say: 'Moved.', changed: true });
    expect(putStackOn({ ids: ['b1'], name: 'Berserk', board: 'c1:s2' })(h)).toMatchObject({ say: 'It is on: Oak, second shelf.' });
  });

  it('whatever stands there and wherever it is let go: in order, nothing covered, nothing lost or doubled, nothing else moved', async () => {
    const standing = fc.uniqueArray(fc.integer({ min: 0, max: 17 }), { maxLength: 12 });
    await fc.assert(
      fc.property(fc.integer({ min: 2, max: 25 }), standing, fc.integer({ min: -20, max: 540 }), (n, slots, x) => {
        const others = slots.map((s, i) => ({ thing: item(`o${i}`, { names: ['Akira'], volume: i }), x: s * 28.5 }));
        const items = [...volumes(n), ...others.map((o) => o.thing)];
        const ids = idsOf(volumes(n));
        const h = home(items, [oak, order(ids), ...others.map((o) => at(o.thing.id, 'c1:s2', { x: o.x }))]);
        const b = secondRow(h);
        const done = dropStack({ ids, name: 'Berserk', x: b.x + x, y: b.y - 150 })(h);
        const spots = spotsOf(done.home);
        const xs = along(done, ids);
        const placed = ids.filter((id) => spots[id]);
        expect(xs).toEqual([...xs].sort((p, q) => p - q));
        expect([...placed, ...done.home.here.state.box].sort()).toEqual([...ids].sort());
        for (const { thing } of others) expect(spots[thing.id]).toEqual(spotsOf(h)[thing.id]);
        const row = Object.values(spots).map((s) => s.x).sort((p, q) => p - q);
        row.forEach((at, i) => expect(at - (row[i - 1] ?? -28)).toBeGreaterThanOrEqual(27.98));
        expect(row.at(-1)! + 28).toBeLessThanOrEqual(b.w + 0.02);
      }),
      { numRuns: 150 },
    );
  });
});

describe('B-047 a whole series on a coffin’s shelf, which is narrower higher up', () => {
  const coffin: RoomPart = { ...oak, shape: 'coffin' };
  const across = Array.from({ length: 34 }, (_, i) => -20 + i * 20);
  /** Lets the series go at every point along the top shelf; for each, how many volumes stand there and where from. */
  const letGo = (count: number, parts: readonly RoomPart[] = [coffin]) => {
    const series = volumes(count);
    const ids = idsOf(series);
    const h = home([...series, item('other', { type: 'Book', names: ['Dracula'] })], [...parts, order([...ids, 'other'])]);
    const top = layoutFor(h.here).board('c1:s1')!;
    return across.map((x) => ({ x, on: along(dropStack({ ids, name: 'Berserk', x: top.x + x, y: top.y - 100 })(h), ids) }));
  };

  it('all of it lands wherever it is let go along the shelf, as near as the sides let it', () => {
    const landed = letGo(7).filter(({ on }) => on.length);
    expect(landed.length).toBeGreaterThan(30);
    expect(landed.filter(({ on }) => on.length < 7)).toEqual([]);
    const starts = landed.map(({ on }) => on[0]!);
    expect(starts).toEqual(starts.toSorted((a, b) => a - b)); // further right for further right
    for (const { x, on } of landed.slice(8, 18)) expect(on[0]).toBeCloseTo(x, 0); // in the middle, just where it is let go
  });

  it('too long for the shelf, as many as fit stand there, the same from anywhere', () => {
    const counts = letGo(22).map(({ on }) => on.length).filter(Boolean);
    expect(new Set(counts).size).toBe(1);
    expect(counts[0]).toBeGreaterThan(12);
    expect(counts[0]).toBeLessThan(22);
  });

  it('beside a book that stands there already, in the wider part left', () => {
    const landed = letGo(6, [coffin, at('other', 'c1:s1', { x: 200 })]).filter(({ on }) => on.length);
    expect(landed.filter(({ on }) => on.length < 6)).toEqual([]);
  });

  it('coffins of any width, any shelf, let go anywhere on it: all that the coffin has room for lands, none sticks out', async () => {
    const arb = { width: fc.integer({ min: 360, max: 1200 }), n: fc.integer({ min: 2, max: 25 }), row: fc.integer({ min: 0, max: 3 }), part: fc.double({ min: 0, max: 1, noNaN: true }) };
    await fc.assert(
      fc.property(fc.record(arb), ({ width, n, row, part }) => {
        const c = { ...coffin, width };
        const ids = idsOf(volumes(n));
        const h = home(volumes(n), [c, order(ids)]);
        const L = layoutFor(h.here);
        const b = L.board(`c1:s${row + 1}`)!;
        const [w, tall] = sizeOf(L.thing(ids[0]!), STANDING);
        const half = Math.min(...[b.y - tall, b.y, b.y + 14].map((y) => coffinHalf(width, shapeOf(h.here.wall.bookcases[0]!).rows[0]!.top, y)));
        const x = 60 + width / 2 - half + part * (2 * half - w); // anywhere the first volume is inside the coffin
        const after = dropStack({ ids, name: 'Berserk', x, y: b.y - 100 })(h).home;
        const boxes = ids.filter((id) => spotsOf(after)[id]).map((id) => rectOf(L, spotsOf(after), id));
        // The outline is worked out apart from the room's rules (reference/geometry.ts).
        const outline = coffinOutline(h.here.wall.bookcases[0]!);
        for (const r of boxes) for (const p of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]] as const) expect(insideOutline(outline, p), `${p} in ${JSON.stringify(outline)}`).toBe(true);
        const room = Math.floor((2 * half - 4) / w); // the board's ends and the start are in whole units
        expect(boxes.length).toBeGreaterThanOrEqual(Math.min(n, Math.max(0, n <= room ? n : room - 1)));
      }),
      { numRuns: 200 },
    );
  });
});
