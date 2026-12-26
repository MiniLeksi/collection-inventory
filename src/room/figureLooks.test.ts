// Figures and Pops as the owner wants them (spec FP2 to FP7), without a screen: any size, in or out of the box, and back
// to how they came; the others on the shelf make room, and nothing leaves its shelf, falls or is covered.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Item } from '../domain/item';
import { layoutFor } from './carpentry';
import type { Act } from './editing';
import { boxAll, scaleAll } from './figureLooks';
import type { Home } from './home';
import { thingOfItem } from './itemThings';
import { libraryHome } from './library';
import { plainAll } from './looksTogether';
import { BOX_ID, lookId, placeId, type RoomPart } from './parts';
import { brokenPromises } from './reference/promises';
import { partsOf } from './saving';
import { sideOf } from './stickers';
import { rectOf, rootOf } from './support';

const thing = (id: string): Item => ({ id, type: id.startsWith('p') ? 'Funko Pop' : id.startsWith('b') ? 'Manga' : 'Figure', names: [id], status: 'Owned', createdAt: '', updatedAt: '' });
/** Two rows 720 wide, 240 and 170 high, well clear of the window. */
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 3000, name: 'Oak', width: 720, rows: [{ id: 's1', height: 240, thickness: 14 }, { id: 's2', height: 170, thickness: 14 }] };
const at = (id: string, x: number, more: { on?: string; view?: number; pose?: string } = {}): RoomPart => ({ id: placeId(id), kind: 'place', at: { room: 'lib', on: 'c1:s1', pose: 'stand', x, ...more } });
const look = (id: string, more: object): RoomPart => ({ id: lookId(id), kind: 'look', ...more });

/** What each home was read from: a changed one is saved and read back, as in the app. */
const from = new WeakMap<Home, { items: readonly Item[]; parts: readonly RoomPart[] }>();
function read(items: readonly Item[], parts: readonly RoomPart[]): Home {
  const home = libraryHome(items, parts).shown;
  from.set(home, { items, parts });
  return home;
}
const idsOf = (parts: readonly RoomPart[]) => parts.flatMap((p) => (p.kind === 'place' ? [p.id.slice('place:'.length)] : p.kind === 'box' ? (p.order as string[]) : []));
const homeOf = (parts: readonly RoomPart[]): Home => read([...new Set(idsOf(parts))].map(thing), [oak, ...parts]);
const spots = (h: Home) => h.here.state.spots;
const looks = (h: Home) => h.here.state.looks ?? {};
const rect = (h: Home, id: string) => rectOf(layoutFor(h.here), spots(h), id);
const shelf = (h: Home, id: string) => rootOf(layoutFor(h.here), spots(h), id)[0];
function run(h: Home, act: Act) {
  const { home, say, changed } = act(h, () => '', []);
  const { items, parts } = from.get(h)!;
  const again = read(items, partsOf(home, parts));
  expect(spots(again)).toEqual(spots(home)); // reading it back moves nothing: all of it may stand there
  return { home: again, say, changed };
}
const xwh = (h: Home, ids: readonly string[]) => ids.map((id) => [spots(h)[id]!.x, rect(h, id).w, rect(h, id).h]);
const bases = (h: Home) => new Map(from.get(h)!.items.map((i) => [i.id, thingOfItem(i)]));
const scale = (h: Home, ids: readonly string[], to: number | { percent: number; ratio?: number }) => {
  const { percent, ratio } = typeof to === 'number' ? { percent: to, ratio: undefined } : to;
  return run(h, scaleAll({ ids, percent, bases: bases(h), ratioOf: () => ratio }));
};
const everything = (h: Home) => new Set([...Object.keys(spots(h)), ...h.here.state.box]);
const sound = (h: Home, was: Home) => {
  expect(brokenPromises(h, everything(was))).toEqual([]);
  for (const id of Object.keys(spots(was))) expect([id, shelf(h, id)]).toEqual([id, shelf(was, id)]);
};

describe('FP2 a figure of any size', () => {
  it('grows and shrinks around its middle, and says so', () => {
    const h = homeOf([at('f1', 100)]);
    const big = scale(h, ['f1'], 150);
    expect(big).toMatchObject({ changed: true, say: 'Changed.' });
    expect(xwh(big.home, ['f1'])).toEqual([[85, 90, 150]]);
    expect(looks(big.home).f1).toEqual({ k: 1.5 });
    expect(xwh(scale(big.home, ['f1'], 50).home, ['f1'])).toEqual([[115, 30, 50]]);
  });

  it('those that touch it still touch it and make room, there and back', () => {
    const h = homeOf([at('f1', 0), at('f2', 60), at('f3', 120), at('f4', 400)]);
    const big = scale(h, ['f2'], 150).home;
    expect(xwh(big, ['f1', 'f2', 'f3', 'f4']).map(([x, w]) => [x, w])).toEqual([[0, 60], [60, 90], [150, 60], [400, 60]]);
    expect(xwh(scale(big, ['f2'], 100).home, ['f1', 'f2', 'f3', 'f4'])).toEqual(xwh(h, ['f1', 'f2', 'f3', 'f4']));
    sound(big, h);
  });

  it('under a low shelf it goes as far as it can, and says what stopped it; asked again it says it cannot', () => {
    const h = homeOf([at('f1', 100, { on: 'c1:s2' })]);
    const big = scale(h, ['f1'], 200);
    expect(big).toMatchObject({ changed: true, say: 'It went as far as it could: the shelf above it is in the way.' });
    expect(rect(big.home, 'f1').h).toBeGreaterThan(140);
    expect(rect(big.home, 'f1').h).toBeLessThanOrEqual(170);
    expect(scale(big.home, ['f1'], 200)).toMatchObject({ changed: false, say: 'It cannot go any further: the shelf above it is in the way.' });
  });

  it('on a full shelf it stays as it is and says why', () => {
    const ids = Array.from({ length: 12 }, (_, i) => `f${i + 1}`);
    const h = homeOf(ids.map((id, i) => at(id, i * 60)));
    expect(scale(h, ['f6'], 150)).toMatchObject({ changed: false, say: 'It cannot go any further: there is no more room on its shelf.' });
    expect(scale(h, ['f6'], 50)).toMatchObject({ changed: true });
  });

  it('is kept between 50 and 200 percent, in steps of 5; asked for what it is, nothing happens', () => {
    const h = homeOf([at('f1', 100)]);
    expect(looks(scale(h, ['f1'], 3).home).f1!.k).toBe(0.5);
    expect(looks(scale(h, ['f1'], 900).home).f1!.k).toBe(2);
    expect(looks(scale(h, ['f1'], 122).home).f1!.k).toBe(1.2);
    expect(scale(h, ['f1'], 101)).toMatchObject({ changed: false, say: '' });
  });

  it('what it stands on still carries it: it never gets wider than the box under it', () => {
    const h = homeOf([at('p1', 100), at('f1', 1, { on: 'p1' })]);
    const big = scale(h, ['f1'], 150);
    expect(big.say).toBe('It cannot go any further: it would not stand firm any more.');
    const less = scale(h, ['f1'], 70).home;
    expect(spots(less).f1!.on).toBe('p1');
    expect(rect(less, 'f1').x + rect(less, 'f1').w / 2).toBeCloseTo(rect(less, 'p1').x + 31, 0);
    expect(scale(less, ['p1'], 60).say).toBe('It went as far as it could: it would not stand firm any more.');
  });

  it('gone a moment ago, nothing changes', () => {
    expect(scale(homeOf([at('f1', 100)]), ['f9'], 150).changed).toBe(false);
  });
});

describe('FP3 only as big as it looks', () => {
  it('a wide, low figure takes the room of its picture, and is not stopped by the empty space over it', () => {
    const h = homeOf([at('f1', 100, { on: 'c1:s2' })]);
    const big = scale(h, ['f1'], { percent: 200, ratio: 2 }).home;
    expect(xwh(big, ['f1'])).toEqual([[70, 120, 60]]); // twice 60 by 30, its middle still at 130
    expect(looks(big).f1).toEqual({ k: 2, ratio: 2 });
  });

  it('a slim one gets slimmer than its first frame; a Pop keeps the frame of its box', () => {
    const h = homeOf([at('f1', 100), at('p1', 300)]);
    expect(xwh(scale(h, ['f1'], { percent: 110, ratio: 0.4 }).home, ['f1'])[0]!.slice(1)).toEqual([44, 110].map((v) => expect.closeTo(v, 5)));
    expect(looks(scale(h, ['p1'], { percent: 110, ratio: 0.4 }).home).p1).toEqual({ k: 1.1 });
  });

  it('a saved shape that is no shape is left out', () => {
    for (const ratio of [0, -1, 'wide', null]) {
      expect(xwh(homeOf([at('f1', 100), look('f1', { k: 1.5, ratio })]), ['f1'])).toEqual([[100, 90, 150]]);
    }
  });
});

describe('FP4 and FP5 a Pop in or out of its box', () => {
  it('taken out it is smaller, on the same spot, and it is saved; put back it is as before', () => {
    const h = homeOf([at('p1', 100), at('p2', 162)]);
    expect(xwh(h, ['p1'])).toEqual([[100, 62, 86]]);
    const out = run(h, boxAll({ ids: ['p1'], out: true }));
    expect(out).toMatchObject({ changed: true, say: 'It is out of its box.' });
    expect(xwh(out.home, ['p1', 'p2'])).toEqual([[105, 52, 60], [162, 62, 86]]);
    expect(spots(out.home).p1!.view).toBe(1);
    const back = run(out.home, boxAll({ ids: ['p1'], out: false }));
    expect(back).toMatchObject({ changed: true, say: 'It is back in its box.' });
    expect(spots(back.home)).toEqual(spots(h));
    expect(run(back.home, boxAll({ ids: ['p1'], out: false }))).toMatchObject({ changed: false, say: '' });
  });

  it('put back, the shelf makes room for its box; with no room it stays out and the room says why', () => {
    const h = homeOf([at('p1', 0, { view: 1 }), at('f1', 52), at('f2', 112)]);
    const back = run(h, boxAll({ ids: ['p1'], out: false }));
    expect(back.changed).toBe(true);
    expect(xwh(back.home, ['p1', 'f1', 'f2']).map(([x, w]) => [x, w])).toEqual([[0, 62], [62, 60], [122, 60]]);
    const ids = Array.from({ length: 11 }, (_, i) => `f${i + 1}`);
    const full = homeOf([at('p1', 0, { view: 1 }), ...ids.map((id, i) => at(id, 55 + i * 60))]);
    expect(run(full, boxAll({ ids: ['p1'], out: false }))).toMatchObject({ changed: false, say: 'There is no room for its box: there is no more room on its shelf.' });
  });

  it('something stands on its box: it stays in until that is gone', () => {
    const h = homeOf([at('p1', 100), at('p2', 0, { on: 'p1' })]);
    expect(run(h, boxAll({ ids: ['p1'], out: true }))).toMatchObject({ changed: false, say: 'Something stands on its box. Move that first.' });
    expect(run(h, boxAll({ ids: ['p2'], out: true })).changed).toBe(true); // the one on top may come out
  });

  it('its own size counts in and out of the box', () => {
    const h = scale(homeOf([at('p1', 100)]), ['p1'], 150).home;
    expect(xwh(h, ['p1'])[0]!.slice(1)).toEqual([93, 129]);
    expect(xwh(run(h, boxAll({ ids: ['p1'], out: true })).home, ['p1'])[0]!.slice(1)).toEqual([78, 90]);
  });

  it('a sticker holds on its box, not on the Pop itself', () => {
    const h = homeOf([at('p1', 100)]);
    const pop = h.here.thing('p1');
    expect(sideOf(pop, spots(h).p1!)).toMatchObject({ side: 'box' });
    expect(sideOf(pop, spots(run(h, boxAll({ ids: ['p1'], out: true })).home).p1!)).toBeNull();
  });

  it('a figure or a book is in no box: nothing happens', () => {
    expect(run(homeOf([at('f1', 100), at('b1', 300)]), boxAll({ ids: ['f1', 'b1'], out: true }))).toMatchObject({ changed: false, say: '' });
  });
});

describe('FP7 several at once', () => {
  it('one size for all, also for those waiting in the unpacking box', () => {
    const h = homeOf([at('f1', 0), at('p1', 60), at('f2', 300), { id: BOX_ID, kind: 'box', order: ['f3'] }]);
    const done = scale(h, ['f1', 'p1', 'f2', 'f3'], 120);
    expect(done.say).toBe('All 4 are changed.');
    expect(Object.fromEntries(Object.entries(looks(done.home)).map(([k, l]) => [k, l.k]))).toEqual({ f1: 1.2, p1: 1.2, f2: 1.2, f3: 1.2 });
    sound(done.home, h);
  });

  it('the Pops among them come out together; one with something on it stays in, and the room says how many', () => {
    const h = homeOf([at('p1', 0), at('p2', 100), at('p3', 200), at('f1', 0, { on: 'p3' }), at('f2', 300)]);
    const done = run(h, boxAll({ ids: ['p1', 'p2', 'p3', 'f2'], out: true }));
    expect(done).toMatchObject({ changed: true, say: '2 of 3 are out of their boxes. Something stands on the others.' });
    const back = run(done.home, boxAll({ ids: ['p1', 'p2', 'p3'], out: false }));
    expect(back.say).toBe('All 3 are back in their boxes.');
    expect(spots(back.home)).toEqual(spots(h));
  });

  it('back to how they came', () => {
    const h = homeOf([at('f1', 0), at('f2', 60), at('p1', 300)]);
    const big = scale(scale(h, ['f1', 'f2'], { percent: 140, ratio: 0.5 }).home, ['p1'], 80).home;
    const back = run(big, plainAll({ ids: ['f1', 'f2', 'p1'], bases: bases(h) }));
    expect(back).toMatchObject({ changed: true, say: 'They look as they did at first.' });
    expect(looks(back.home)).toEqual({});
    expect(xwh(back.home, ['f1', 'f2', 'p1']).map(([, w, t]) => [w, t])).toEqual([[60, 100], [60, 100], [62, 86]]);
    expect(run(scale(h, ['p1'], 80).home, plainAll({ ids: ['p1'], bases: bases(h) })).say).toBe('It looks as it did at first.');
  });

  it('with no room for the first size one keeps its size and the shape of its picture', () => {
    const ids = Array.from({ length: 11 }, (_, i) => `p${i + 1}`);
    const h = homeOf([look('f1', { k: 0.5, ratio: 1 }), at('f1', 0), ...ids.map((id, i) => at(id, 34 + i * 62))]);
    const back = run(h, plainAll({ ids: ['f1'], bases: bases(h) }));
    expect(looks(back.home).f1).toEqual({ k: 0.5, ratio: 1 });
    expect(back.say).toBe('It keeps its size: there is no room for its old one.');
  });
});

describe('any figures and Pops, any changes', () => {
  it('nothing is lost, falls, is covered or leaves its shelf', () => {
    const one = fc.record({ kind: fc.constantFrom('f', 'p'), gap: fc.integer({ min: 0, max: 40 }), view: fc.constantFrom(0, 1), low: fc.boolean() });
    const change = fc.record({ out: fc.option(fc.boolean(), { nil: undefined }), percent: fc.integer({ min: 40, max: 220 }), ratio: fc.option(fc.double({ min: 0.3, max: 3, noNaN: true }), { nil: undefined }), who: fc.array(fc.nat(11), { minLength: 1, maxLength: 5 }) });
    fc.assert(
      fc.property(fc.array(one, { minLength: 1, maxLength: 12 }), fc.array(change, { minLength: 1, maxLength: 4 }), (things, changes) => {
        const end: Record<string, number> = { 'c1:s1': 0, 'c1:s2': 0 };
        const parts = things.flatMap(({ kind, gap, view, low }, i) => {
          const on = low ? 'c1:s2' : 'c1:s1';
          const x = end[on]! + gap;
          if (x + 62 > 720) return [];
          end[on] = x + 62;
          return [at(`${kind}${i}`, x, { on, ...(kind === 'p' && view ? { view } : {}) })];
        });
        let h = homeOf(parts);
        const ids = Object.keys(spots(h));
        for (const { out, percent, ratio, who } of changes) {
          const chosen = [...new Set(who.map((n) => ids[n % ids.length]!))];
          const before = h;
          h = out === undefined ? scale(h, chosen, { percent, ratio }).home : run(h, boxAll({ ids: chosen, out })).home;
          sound(h, before);
        }
        h = run(h, plainAll({ ids, bases: bases(h) })).home;
        expect(brokenPromises(h, new Set(ids))).toEqual([]);
      }),
      { numRuns: Number(process.env.RUNS ?? 150) },
    );
  });
});
