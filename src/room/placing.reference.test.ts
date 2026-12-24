// @vitest-environment node
// Placing at every edge (package P4b): drops swept across rows cut back at the sides, a book leaned at every distance
// from what it leans on, every book at every angle, and a pile slid along every shelf, each compared with the
// approved prototype.
import { describe, expect, it } from 'vitest';
import { pose, type PoseChange } from './actions';
import { Placer } from './place';
import { compareDropAt, compareStep } from './reference/compare';
import { loadPrototype, ours } from './reference/prototype';
import { boardIds, DROP_POSES, stepped, without, type Step } from './reference/steps';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

describe('placing at every edge', { timeout: 300_000 }, () => {
  it('books of every height dropped at every place along rows cut back at the sides', async () => {
    const { p, boards } = await stepped();
    const cut = boards.filter((b) => p.c.boards().find((q: Any) => q.id === b).cuts?.length);
    expect(cut.length).toBeGreaterThan(0);
    p.c.state.P = without(p, cut);
    const books = ['n4', 'ber14', 'n2', 'n19', 'tg10', 'jjk10', 'fma5'];
    const places = cut.flatMap((on) => books.flatMap((id) => Array.from({ length: 66 }, (_, j) => ({ on, id, x: j * 11 - 20 }))));
    for (const at of places) for (const pick of [null, DROP_POSES[5]!, DROP_POSES[6]!, DROP_POSES[3]!]) compareDropAt(p, { ...at, reach: 1e4, pick });
  });

  it('a book leaned towards another, at every distance from it, on both sides', async () => {
    const p = await loadPrototype('lib');
    const c = p.c;
    const shelves = ['c0s2', 'w1'];
    const all = without(p, shelves);
    // What lay on the two books where they stood stays behind with nothing under it, so it goes too: the app lets be what
    // was out of balance already (B-049), where the prototype refuses.
    const hung = Object.keys(all).filter((k) => ['ber14', 'n19'].includes(all[k].s));
    expect(hung.length).toBeGreaterThan(0);
    const start = Object.fromEntries(Object.entries(all).filter(([k]) => !hung.includes(k)));
    const x0 = 200; // where ber14 stands, the book n19 (48 wide) leans towards
    const cases = shelves.flatMap((s) => Array.from({ length: 47 }, (_, j) => j * 3).flatMap((gap) => ([-1, 1] as const).map((side) => ({ s, gap, side }))));
    let n = 0;
    for (const { s, gap, side } of cases) {
      const P = { ...start, ber14: { s, x: x0, p: 'stand' }, n19: { s, x: side < 0 ? x0 + 30 + gap : x0 - 48 - gap, p: 'stand' } };
      const a = 12 * side;
      const leans: Array<[Any, PoseChange, Any]> = [
        [{ p: 'stand', a }, { pose: 'stand', angle: a }, P],
        [{ a }, { angle: a }, P],
        [{ p: 'stand', a }, { pose: 'stand', angle: a }, { ...P, n19: { ...P.n19, p: 'flat' } }], // stood up from lying
      ];
      for (const [theirs, change, from] of leans) {
        c.state = { ...c.state, P: from, sel: 'n19' };
        const step: Step = { what: `lean n19 ${side} at gap ${gap} on ${s} by ${JSON.stringify(change)}`, theirs: () => c.pose(theirs), mine: (L, st) => pose(L, st, { id: 'n19', change }) };
        compareStep(p, { spots: ours(p).spots, box: [...c.state.box], looks: { ...c.state.look } }, { step, t: n++ });
      }
    }
    expect(n).toBeGreaterThan(500);
  });

  it('what every book fills when it leans, at every angle: a thin tall book is taller than its leaning box', async () => {
    const p = await loadPrototype('lib');
    const c = p.c;
    const books: string[] = Object.keys((p as Any).IT).filter((k) => p.item(k).k === 'book');
    let taller = 0;
    for (const { k, a } of books.flatMap((k) => Array.from({ length: 31 }, (_, j) => ({ k, a: j * 2 - 30 })))) {
      const P = { ...without(p, ['w1']), [k]: { s: 'w1', x: 100, p: 'stand', a } };
      const { L, spots } = ours(p, P);
      const mine = new Placer(L).solid(spots, k);
      expect([k, a, mine]).toEqual([k, a, c.solid(P, k)]);
      if (mine.h > c.rect(P, k).h) taller++;
    }
    expect(taller).toBeGreaterThan(10);
  });

  it('the top of a pile stood up, the pile slid along the floor and every shelf: under the sill, shelves and posters', async () => {
    const p = await loadPrototype('lib');
    const c = p.c;
    const boards = boardIds(p, (b) => !b.c0);
    const start = without(p, boards);
    const width = (b: string) => c.boards().find((q: Any) => q.id === b).w;
    const cases = boards.flatMap((s) => Array.from({ length: Math.floor(width(s) / 30) }, (_, j) => ({ s, x: j * 30 })));
    const said = new Set<string>();
    let n = 0;
    for (const { s, x } of cases) {
      const P = { ...start, ber14: { s, x, p: 'flat' }, n4: { s: 'ber14', x: 4, p: 'flat' }, n19: { s: 'n4', x: 2, p: 'flat' } };
      for (const [theirs, change] of [[{ p: 'stand' }, { pose: 'stand' }], [{ p: 'face' }, { pose: 'face' }]] as Array<[Any, PoseChange]>) {
        c.state = { ...c.state, P, sel: 'n19' };
        const step: Step = { what: `stand up the top of a pile at ${x} on ${s}: ${JSON.stringify(change)}`, theirs: () => c.pose(theirs), mine: (L, st) => pose(L, st, { id: 'n19', change }) };
        compareStep(p, { spots: ours(p).spots, box: [...c.state.box], looks: { ...c.state.look } }, { step, t: n++ });
        said.add(c.state.say.replace(/cover .*\./, 'cover …'));
      }
    }
    expect([...said]).toContain('There it would cover …');
  });
});
