// A figure made to sit on the edge and to stand again (spec FP8 to FP10) in a saved room: what it takes on its shelf, what
// stops it, several at once, and that any order of these changes keeps the rooms' promises.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { moveToBoard } from './bookLooks';
import { layoutFor } from './carpentry';
import type { Home } from './home';
import { hangBy, sitAll } from './figureSits';
import { plainAll } from './looksTogether';
import { brokenPromises } from './reference/promises';
import { at, bases, everything, homeOf, look, looks, rect, run, scale, shelf, sound, spots } from './reference/figureRooms';

const kit = (h: Home, seat?: number, ratio?: number) => ({ bases: bases(h), ratioOf: () => ratio, seatOf: () => seat });
const sit = (h: Home, ids: readonly string[], more: { seat?: number; ratio?: number } = {}) => run(h, sitAll({ ids, sits: true, ...kit(h, more.seat, more.ratio) }));
const stand = (h: Home, ids: readonly string[]) => run(h, sitAll({ ids, sits: false, ...kit(h) }));
const hang = (h: Home, id: string, percent: number) => run(h, hangBy({ id, percent, bases: bases(h) }));
const box = (h: Home, id: string) => {
  const { x, w, h: high } = rect(h, id);
  return [x - layoutFor(h.here).board(spots(h)[id]!.on)!.x, w, +high.toFixed(1)];
};

describe('FP8 sitting and standing', () => {
  it('sits where it stood, with two fifths hanging down; standing again it is as before', () => {
    const h = homeOf([at('f1', 100), at('f2', 160)]);
    const sat = sit(h, ['f1']);
    expect(sat).toMatchObject({ changed: true, say: 'It sits on the edge.' });
    expect(looks(sat.home)).toEqual({ f1: { sit: 0.4 } });
    expect(box(sat.home, 'f1')).toEqual([100, 60, 60]);
    expect(spots(sat.home)).toEqual(spots(h));
    const up = stand(sat.home, ['f1']);
    expect(up).toMatchObject({ changed: true, say: 'It stands again.' });
    expect(looks(up.home)).toEqual({});
    expect(box(up.home, 'f1')).toEqual(box(h, 'f1'));
  });

  it('FP9: the seat found in its picture, and the shape of the picture', () => {
    const sat = sit(homeOf([at('f1', 100)]), ['f1'], { seat: 0.52, ratio: 0.5 });
    expect(looks(sat.home).f1).toEqual({ sit: 0.52, ratio: 0.5 });
    expect(box(sat.home, 'f1')).toEqual([105, 50, 48]);
  });

  it('asked for what it does already, nothing changes', () => {
    const h = homeOf([look('f1', { sit: 0.3 }), at('f1', 100)]);
    expect(sit(h, ['f1'])).toMatchObject({ changed: false, say: '' });
    expect(looks(sit(h, ['f1']).home).f1).toEqual({ sit: 0.3 }); // and keeps how far it hangs
    expect(stand(homeOf([at('f1', 100)]), ['f1'])).toMatchObject({ changed: false, say: '' });
  });

  it('fits under a low shelf only while it sits: then it cannot stand up there', () => {
    const h = homeOf([look('f1', { k: 2, sit: 0.4 }), at('f1', 0, { on: 'c1:s2' })]);
    expect(box(h, 'f1')).toEqual([0, 120, 120]);
    const up = stand(h, ['f1']);
    expect(up).toMatchObject({ changed: false, say: 'There is no room for it to stand: the shelf above it is in the way.' });
    expect(looks(up.home).f1).toEqual({ k: 2, sit: 0.4 });
  });

  it('several at once, a Pop among them left as it is; those without room stay sitting', () => {
    const h = homeOf([at('f1', 0), at('f2', 60), at('p1', 120)]);
    const sat = sit(h, ['f1', 'f2', 'p1']);
    expect(sat.say).toBe('Both sit on the edge.');
    expect(looks(sat.home)).toEqual({ f1: { sit: 0.4 }, f2: { sit: 0.4 } });
    expect(stand(sat.home, ['f1', 'f2']).say).toBe('Both stand again.');
    const tight = homeOf([look('f1', { k: 2, sit: 0.4 }), look('f2', { sit: 0.4 }), look('f3', { sit: 0.4 }), at('f1', 0, { on: 'c1:s2' }), at('f2', 200), at('f3', 300)]);
    const some = stand(tight, ['f1', 'f2', 'f3']);
    expect(some.say).toBe('2 of 3 stand again. There is no room for the other one to stand.');
    expect(looks(some.home)).toEqual({ f1: { k: 2, sit: 0.4 } });
  });

  it('sits on a lying book and on a Pop’s box, and stays so on another shelf', () => {
    const h = homeOf([at('b1', 0, { pose: 'flat' }), at('p1', 200), at('f1', 0, { on: 'b1' }), at('f2', 0, { on: 'p1' })]);
    const sat = sit(h, ['f1', 'f2']).home;
    sound(sat, h);
    expect(rect(sat, 'f1').y + 60).toBeCloseTo(rect(sat, 'b1').y);
    expect(rect(sat, 'f2').y + 60).toBeCloseTo(rect(sat, 'p1').y);
    const moved = run(sat, moveToBoard({ id: 'f1', board: 'c1:s2' })).home;
    expect([shelf(moved, 'f1'), box(moved, 'f1')[2]]).toEqual(['c1:s2', 60]);
  });

  it('Back to how it came makes it stand; without room for that it keeps sitting', () => {
    const h = homeOf([look('f1', { sit: 0.4 }), at('f1', 0)]);
    const back = run(h, plainAll({ ids: ['f1'], bases: bases(h) }));
    expect([back.say, looks(back.home)]).toEqual(['It looks as it did at first.', {}]);
    const low = homeOf([look('f1', { sit: 0.7, k: 0.5 }), at('f1', 0), ...Array.from({ length: 11 }, (_, i) => at(`p${i + 1}`, 34 + i * 62))]);
    expect(looks(run(low, plainAll({ ids: ['f1'], bases: bases(low) })).home).f1).toEqual({ sit: 0.7, k: 0.5 });
  });
});

describe('FP9 how far it hangs down', () => {
  it('to the percent, from 5 to 75, and it stays when its size changes', () => {
    const h = homeOf([look('f1', { sit: 0.4 }), at('f1', 0)]);
    const deep = hang(h, 'f1', 52);
    expect(deep).toMatchObject({ changed: true, say: 'Changed.' });
    expect([looks(deep.home).f1, box(deep.home, 'f1')]).toEqual([{ sit: 0.52 }, [0, 60, 48]]);
    expect(looks(hang(h, 'f1', 99).home).f1).toEqual({ sit: 0.75 });
    expect(looks(hang(h, 'f1', 0).home).f1).toEqual({ sit: 0.05 });
    const big = scale(deep.home, ['f1'], 200).home;
    expect([looks(big).f1, box(big, 'f1').slice(1)]).toEqual([{ sit: 0.52, k: 2 }, [120, 96]]);
  });

  it('raised under a low shelf it goes as far as there is room, and says so', () => {
    const h = homeOf([look('f1', { k: 2, sit: 0.4 }), at('f1', 0, { on: 'c1:s2' })]);
    const up = hang(h, 'f1', 5);
    expect(up.say).toBe('It went as far as it could: the shelf above it is in the way.');
    expect(box(up.home, 'f1')[2]).toBeLessThanOrEqual(170);
    expect(box(up.home, 'f1')[2]).toBeGreaterThan(166);
    expect(hang(up.home, 'f1', 5)).toMatchObject({ changed: false, say: 'It cannot go any further: the shelf above it is in the way.' });
  });

  it('one that stands does not hang', () => {
    expect(hang(homeOf([at('f1', 0)]), 'f1', 50)).toMatchObject({ changed: false, say: '' });
  });
});

describe('FP10 where there is no edge', () => {
  it('on the floor it takes its whole height, and sits again on a shelf', () => {
    const h = homeOf([look('f1', { sit: 0.4 }), at('f1', 1300, { on: 'floor' })]);
    expect(rect(h, 'f1').h).toBe(100);
    const up = run(h, moveToBoard({ id: 'f1', board: 'c1:s1' })).home;
    expect(rect(up, 'f1').h).toBe(60);
    const down = run(up, moveToBoard({ id: 'f1', board: 'floor' })).home;
    expect([rect(down, 'f1').h, looks(down).f1]).toEqual([100, { sit: 0.4 }]);
  });

  it('in the unpacking box it is made to sit without a shelf', () => {
    const h = homeOf([at('f2', 0), { id: 'box', kind: 'box', order: ['f1'] }]);
    expect(looks(sit(h, ['f1']).home)).toEqual({ f1: { sit: 0.4 } });
  });
});

describe('a saved share that cannot be', () => {
  it('is left out, so the figure stands', () => {
    for (const bad of [0, -1, 1, 5, Number.NaN, 'x', null]) expect(looks(homeOf([look('f1', { sit: bad, k: 1.2 }), at('f1', 0)])).f1).toEqual({ k: 1.2 });
  });
});

describe('any figures, sitting, standing, growing and shrinking', () => {
  it('nothing is lost, falls, is covered or leaves its shelf', () => {
    let refused = 0;
    const one = fc.record({ gap: fc.integer({ min: 0, max: 40 }), low: fc.boolean(), k: fc.constantFrom(1, 1.4, 2), sit: fc.constantFrom(0, 0.3, 0.6) });
    const change = fc.record({ what: fc.constantFrom('sit', 'stand', 'stand', 'hang', 'size'), n: fc.integer({ min: 0, max: 220 }), ratio: fc.option(fc.double({ min: 0.3, max: 3, noNaN: true }), { nil: undefined }), who: fc.array(fc.nat(9), { minLength: 1, maxLength: 4 }) });
    fc.assert(
      fc.property(fc.array(one, { minLength: 1, maxLength: 8 }), fc.array(change, { minLength: 1, maxLength: 5 }), (things, changes) => {
        const end: Record<string, number> = { 'c1:s1': 0, 'c1:s2': 0 };
        const parts = things.flatMap(({ gap, low, k, sit: hangs }, i) => {
          const on = low ? 'c1:s2' : 'c1:s1';
          const x = end[on]! + gap;
          if (x + 60 * k > 720 || (low && 100 * k * (1 - hangs) > 170)) return [];
          end[on] = x + 60 * k;
          return [look(`f${i}`, { k, ...(hangs ? { sit: hangs } : {}) }), at(`f${i}`, x, { on })];
        });
        fc.pre(parts.length > 0);
        let h = homeOf(parts);
        const all = everything(h);
        const ids = Object.keys(spots(h));
        for (const { what, n, ratio, who } of changes) {
          const chosen = [...new Set(who.map((i) => ids[i % ids.length]!))];
          const before = h;
          if (what === 'size') h = scale(h, chosen, { percent: n, ratio }).home;
          else if (what === 'hang') h = hang(h, chosen[0]!, n % 80).home;
          else {
            const done = what === 'sit' ? sit(h, chosen, { ratio }) : stand(h, chosen);
            if (/no room/.test(done.say)) refused++;
            h = done.home;
          }
          sound(h, before);
        }
        h = run(h, plainAll({ ids, bases: bases(h) })).home;
        expect(brokenPromises(h, all)).toEqual([]);
      }),
      { numRuns: Number(process.env.RUNS ?? 150) },
    );
    expect(refused).toBeGreaterThan(2);
  });
});
