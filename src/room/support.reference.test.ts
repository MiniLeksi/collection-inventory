// @vitest-environment node
// The rules of what stands on what give exactly the approved prototype's answers (package P4b): on both rooms as they
// start, on bookcases with stepped rows, dividers and the coffin, and on every room the prototype's own moves lead to.
import { beforeAll, describe, expect, it } from 'vitest';
import { loadPrototype, ours, type Prototype } from './reference/prototype';
import { boardUnder, gapsOn, isBridge, isStable, leansOn, legsOf, rectOf, restingOn, rootOf, roomFor, settle, loadOf, type Layout } from './support';
import type { Board } from './bookcase';
import type { Spots } from './things';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;

/** One room in both: the prototype's spots and component, and ours. */
interface Pair {
  c: Any;
  P: Any;
  L: Layout;
  spots: Spots;
  mine: (id: string) => string;
}

/** Every answer of the prototype about the room it stands in now, next to ours. Returns the differences. */
function differences(proto: Prototype, P: Any = proto.c.state.P, only?: readonly string[]): string[] {
  const c = proto.c;
  const { L, spots, ids } = ours(proto, P);
  const pair: Pair = { c, P, L, spots, mine: (id) => ids.get(id) ?? id };
  const looked = (board: string) => !only || only.includes(board);
  const out = c.boards().filter((b: Any) => looked(b.id)).flatMap((b: Any) => boardDifferences(pair, b));
  for (const k of Object.keys(P)) if (looked(c.root(P, P[k].s)[0]) && answers(c, P, k)) out.push(...thingDifferences(pair, k));
  return out;
}

/** A shaken room can hold what never happens (a book across others that stand on a pile): then the prototype has no answer. */
function answers(c: Any, P: Any, k: string): boolean {
  try {
    c.stable(P, k);
    c.leans(P, k);
    return true;
  } catch {
    return false;
  }
}

const json = (v: unknown) => JSON.stringify(v ?? []);
const named = (id: string, checks: Array<[string, boolean]>) => checks.filter(([, same]) => !same).map(([name]) => `${id} ${name}`);

function sameCap(b: Any, o: Board): boolean {
  if (!b.cap || !o.cap) return !b.cap === !o.cap;
  return [[b.x, b.x + 30], [b.x + b.w / 3, b.x + b.w / 2], [b.x + b.w - 40, b.x + b.w]].every(([a, z]) => close(b.cap(a, z), o.cap!(a!, z!)));
}

function boardDifferences({ c, P, L, spots, mine }: Pair, b: Any): string[] {
  const id = mine(b.id);
  const o = L.board(id);
  if (!o) return [`board ${id} missing`];
  return named(id, [
    ['x', close(b.x, o.x)],
    ['y', close(b.y, o.y)],
    ['w', close(b.w, o.w)],
    ['c', close(b.c, o.c)],
    ['odd', !b.odd === !o.odd],
    ['gaps', json(c.gaps(P, b)) === json(gapsOn(L, spots, o))],
    ['room', c.room(P, b) === roomFor(L, spots, o)],
    ['dividers', json(b.dv) === json(o.dividers)],
    ['blocked', json(b.no) === json(o.blocked)],
    ['cuts', json(b.cuts) === json(o.cuts)],
    ['open left', !b.ol === !o.openLeft],
    ['open right', !b.or === !o.openRight],
    ['cap', sameCap(b, o)],
  ]);
}

const sameRect = (a: Any, z: Any) => close(a.x, z.x) && close(a.y, z.y) && close(a.w, z.w) && close(a.h, z.h);
const legsList = (l: Any[]) => json(l.map((q) => [q.k, q.x, q.w, q.h]));

/**
 * The prototype's answer for a pile, and for what is left of it when its top is taken off, down to the lowest: the app
 * asks for both (B-049), as the prototype let a pile stand that fell over when its top was taken.
 */
function stableAtEveryHeight(c: Any, P: Any, k: string): boolean {
  let base = k;
  while (P[P[base].s] && !c.br(P, base)) base = P[base].s;
  const pile: string[] = c.tower(P, base);
  return pile.every((_, i) => {
    const gone = new Set(pile.slice(i + 1));
    return c.stable(Object.fromEntries(Object.entries(P).filter(([q]) => !gone.has(q))), base);
  });
}

function thingDifferences({ c, P, L, spots, mine }: Pair, k: string): string[] {
  const [root, high] = c.root(P, P[k].s);
  const [root2, high2] = rootOf(L, spots, spots[k]!.on);
  const leaning = !!P[k].a && P[k].p !== 'flat';
  return named(k, [
    ['rect', sameRect(c.rect(P, k), rectOf(L, spots, k))],
    ['root', mine(root) === root2 && close(high, high2)],
    ['board', c.state.P !== P || mine(c.board(k).id) === boardUnder(L, spots, k).id],
    ['tower', json(c.tower(P, k)) === json(loadOf(L, spots, k))],
    ['bridge', c.br(P, k) === isBridge(L, spots, k)],
    ['stable', stableAtEveryHeight(c, P, k) === isStable(L, spots, k)],
    ['leans', !leaning || !!c.leans(P, k) === leansOn(L, spots, k)],
    ['legs', !c.br(P, k) || legsList(c.legs(P, k)) === legsList(legsOf(L, spots, k))],
    ['resting on it', json(c.over1(P, k)) === json(restingOn(L, spots, k))],
  ]);
}

/** A small random number source, the same every run. */
function numbers(seed: number) {
  let a = seed;
  return (n: number) => {
    a = (a * 1103515245 + 12345) % 2147483648;
    return (a >> 8) % n;
  };
}

/** The prototype's own moves, as its unit.mjs makes them: to a random board, sometimes posed, leaned or nudged. */
function randomStep(c: Any, R: (n: number) => number): void {
  const pool = R(4) ? Object.keys(c.state.P) : c.state.box;
  const id = pool[R(pool.length)];
  if (!id) return;
  const boards = c.boards();
  c.toBoard([id], boards[R(boards.length)].id);
  if (!c.state.P[id] || R(3)) return;
  c.state.sel = id;
  const w = R(7);
  if (w < 5) c.pose([{ p: 'stand' }, { p: 'flat', a: 0 }, { p: 'face' }, { f: true }, { f: false }][w]);
  else if (w === 5 && c.state.P[id]?.p !== 'flat') c.lean(R(19) * 2 - 18);
  else c.nudge(R(2) ? 1 : -1);
}

describe('the same answers as the prototype', { timeout: 120_000 }, () => {
  let lib: Prototype;
  let crypt: Prototype;
  beforeAll(async () => {
    lib = await loadPrototype('lib');
    crypt = await loadPrototype('crypt');
  });

  it('the Library as it starts: every board, and every thing on it', () => expect(differences(lib)).toEqual([]));
  it('the Crypt as it starts, with its coffin, glass and stone cases, plinths and Pops', () => {
    expect(crypt.c.state.room).toBe('crypt');
    expect(differences(crypt)).toEqual([]);
  });

  it('after 400 of the prototype’s own random moves in the Library, at every step', () => {
    const R = numbers(5);
    for (let t = 0; t < 400; t++) {
      randomStep(lib.c, R);
      const d = differences(lib);
      if (d.length) expect({ step: t, d: d.slice(0, 5) }).toEqual({ step: t, d: [] });
    }
  });

  it('after 300 random moves in the Crypt, at every step', () => {
    const R = numbers(11);
    for (let t = 0; t < 300; t++) {
      randomStep(crypt.c, R);
      const d = differences(crypt);
      if (d.length) expect({ step: t, d: d.slice(0, 5) }).toEqual({ step: t, d: [] });
    }
  });

  it('bookcases with stepped rows, dividers through one row and several, and a short divider', async () => {
    const p = await loadPrototype('lib');
    const c = p.c.state.cases[0];
    const rows = [
      { id: 's1', h: 150, t: 14, l: 120 },
      { id: 's2', h: 200, t: 20, r: 90 },
      { id: 's3', h: 120, t: 10 },
      { id: 's4', h: 152, t: 14 },
    ];
    const div = [
      { id: 'd1', x: 300, t: 12, a: 's2', b: 's3' },
      { id: 'd2', x: 500, t: 8, a: 's4', b: 's4', k: 60 },
    ];
    p.c.state.cases = [{ ...c, w: 760, rows, div }, ...p.c.state.cases.slice(1)];
    expect(differences(p)).toEqual([]);
  });
});

/** Ways to shake one thing, without the prototype's checks: off centre, leaned, cover out, gone, nudged, another pose. */
const SHAKES: Array<(P: Any, k: string, w: { R: (n: number) => number; i: Any }) => void> = [
  (P, k, { R }) => (P[k] = { ...P[k], x: P[k].x + R(81) - 40 }),
  (P, k, { R, i }) => i.k === 'book' && (P[k] = { ...P[k], p: 'stand', a: (R(2) ? 1 : -1) * (2 + R(17)) }),
  (P, k, { i }) => i.k === 'book' && (P[k] = { ...P[k], p: 'face', a: undefined }),
  (P, k) => !Object.keys(P).some((q) => P[q].s === k) && delete P[k],
  (P, k, { R }) => (P[k] = { ...P[k], x: P[k].x + (R(2) ? 1 : -1) * (1 + R(12)) }),
  (P, k, { R, i }) => i.vs && (P[k] = { ...P[k], v: R(i.vs.length) }),
];

/** A room shaken up: three things shaken in random ways. */
function shaken(P: Any, R: (n: number) => number, item: (id: string) => Any): Any {
  const N = { ...P };
  const ks = Object.keys(N);
  for (let n = 0; n < 3; n++) {
    const k = ks[R(ks.length)]!;
    if (N[k]) SHAKES[R(SHAKES.length)]!(N, k, { R, i: item(k) });
  }
  return N;
}

describe('the same answers as the prototype on rooms its own checks would never allow', { timeout: 120_000 }, () => {
  for (const [home, seed] of [['lib', 3], ['crypt', 7]] as const)
    it(`${home === 'lib' ? 'the Library' : 'the Crypt'}: 600 shaken rooms`, async () => {
      const p = await loadPrototype(home);
      const R = numbers(seed);
      let P = p.c.state.P;
      for (let t = 0; t < 600; t++) {
        P = shaken(t % 50 === 0 ? p.c.state.P : P, R, p.item);
        const d = differences(p, P);
        if (d.length) expect({ step: t, d: d.slice(0, 5) }).toEqual({ step: t, d: [] });
      }
    });
});

describe('books that lose what they lean on', { timeout: 120_000 }, () => {
  it('stand straight, as in the prototype, keeping their foot in place', async () => {
    const p = await loadPrototype('lib');
    const { L, spots } = ours(p);
    const leaning = Object.keys(spots).filter((k) => spots[k]!.angle);
    expect(leaning.length).toBeGreaterThan(0);
    for (const k of leaning) {
      // take away everything near it on its board, so nothing is left to lean on
      const P = { ...p.c.state.P };
      for (const q of Object.keys(P)) if (q !== k && P[q].s === P[k].s && Math.abs(P[q].x - P[k].x) < 120) delete P[q];
      const kept = Object.fromEntries(Object.entries(P).filter(([q]) => !Object.keys(P).some((z) => z !== q && P[q].s === z && !P[z])));
      const expected = p.c.as({ P: kept }, () => p.c.settle(kept));
      const got = settle(L, ours(p, kept).spots);
      expect(got[1]).toEqual(expected[1]);
      expect(got[0]).toEqual(ours(p, expected[0]).spots);
    }
    void L;
  });
});

/** The room with nothing on the given boards, and without the given things and what stood on them. */
function cleared(c: Any, P: Any, { boards, things }: { boards: readonly string[]; things: readonly string[] }): Any {
  const gone = new Set(things);
  for (let more = true; more; ) {
    more = false;
    for (const k of Object.keys(P).filter((q) => !gone.has(q) && (gone.has(P[q].s) || boards.includes(c.root(P, P[q].s)[0])))) {
      gone.add(k);
      more = true;
    }
  }
  return Object.fromEntries(Object.keys(P).filter((k) => !gone.has(k)).map((k) => [k, P[k]]));
}

describe('the same answers as the prototype at every edge (sliding one step at a time)', { timeout: 120_000 }, () => {
  let p: Prototype;
  beforeAll(async () => {
    p = await loadPrototype('lib');
  });
  const check = (P: Any, what: string, board: string) => {
    const d = differences(p, P, [board]);
    if (d.length) expect({ what, d: d.slice(0, 4) }).toEqual({ what, d: [] });
  };

  it('a book lying across books of 146, 142 and 140 height: where it balances, and which are its legs', () => {
    const base = cleared(p.c, p.c.state.P, { boards: ['c1s2'], things: ['ber14', 'n4', 'n2', 'n20', 'candle-1'] });
    const posts = { ber14: { s: 'c1s2', x: 10, p: 'stand' }, n4: { s: 'c1s2', x: 60, p: 'stand' }, n2: { s: 'c1s2', x: 110, p: 'stand' } };
    for (let x = -150; x <= 150; x++) check({ ...base, ...posts, n20: { s: 'ber14', x, p: 'flat' } }, `across at ${x}`, 'c1s2');
    for (let x = -100; x <= 120; x += 3)
      for (let cx = -40; cx <= 136; cx += 4) check({ ...base, ...posts, n20: { s: 'ber14', x, p: 'flat' }, 'candle-1': { s: 'n20', x: cx, p: 'stand' } }, `across at ${x}, candle at ${cx}`, 'c1s2');
  });

  it('a pile of two lying books with a candle on top: where each balances', () => {
    const base = cleared(p.c, p.c.state.P, { boards: ['c1s3'], things: ['n11', 'n24', 'candle-1'] });
    for (let x = -120; x <= 140; x += 2)
      for (let cx = -46; cx <= 140; cx += 3) check({ ...base, n11: { s: 'c1s3', x: 20, p: 'flat' }, n24: { s: 'n11', x, p: 'flat' }, 'candle-1': { s: 'n24', x: cx, p: 'stand' } }, `pile ${x} candle ${cx}`, 'c1s3');
  });

  it('a leaning book beside piles of one to four lying books, at every distance', () => {
    const base = cleared(p.c, p.c.state.P, { boards: ['c1s4'], things: ['n10', 'n15', 'ber14', 'n21', 'n19'] });
    const pile = ['n10', 'n15', 'ber14', 'n21'];
    for (let n = 1; n <= 4; n++)
      for (let gap = -2; gap <= 12; gap++)
        for (const angle of [-10, -4, 10]) {
          const P: Any = { ...base };
          pile.slice(0, n).forEach((k, j) => (P[k] = { s: j ? pile[j - 1] : 'c1s4', x: j ? 0 : 100, p: 'flat' }));
          P.n19 = { s: 'c1s4', x: 100 + 134 + gap, p: 'stand', a: angle };
          check(P, `pile ${n} gap ${gap} angle ${angle}`, 'c1s4');
        }
  });

  it('a leaning book beside a divider, a full one and a short one, at every distance on both sides', async () => {
    const q = await loadPrototype('lib');
    const c = q.c.state.cases[0];
    q.c.state.cases = [{ ...c, div: [{ id: 'd1', x: 300, t: 12, a: 's2', b: 's3' }, { id: 'd2', x: 400, t: 10, a: 's4', b: 's4', k: 70 }] }, ...q.c.state.cases.slice(1)];
    const base = cleared(q.c, q.c.state.P, { boards: ['c0s2', 'c0s3', 'c0s4'], things: ['n19'] });
    const at = { c0s2: 300, c0s3: 300, c0s4: 400 } as const;
    const cases = (['c0s2', 'c0s3', 'c0s4'] as const).flatMap((s) => [-12, 12].flatMap((a) => Array.from({ length: 16 }, (_, d) => ({ s, a, d: d - 2 }))));
    for (const { s, a, d } of cases) {
      const wide = 48; // a little more than the leaning book takes
      const x = a < 0 ? at[s] + (s === 'c0s4' ? 10 : 12) + d : at[s] - wide - d;
      const r = differences(q, { ...base, n19: { s, x, p: 'stand', a } }, [s]);
      if (r.length) expect({ s, a, d, r: r.slice(0, 4) }).toEqual({ s, a, d, r: [] });
    }
  });

  it('a leaning book at the side of a bookcase, where the row is cut back and where it is not', async () => {
    const q = await loadPrototype('lib');
    const c = q.c.state.cases[0];
    q.c.state.cases = [{ ...c, rows: [{ id: 's1', h: 152, t: 14, l: 120 }, { id: 's2', h: 152, t: 14, r: 90 }, { id: 's3', h: 152, t: 14 }, { id: 's4', h: 152, t: 14 }] }, ...q.c.state.cases.slice(1)];
    const base = cleared(q.c, q.c.state.P, { boards: ['c0s1', 'c0s2', 'c0s3'], things: ['n19'] });
    const cases = ['c0s1', 'c0s2', 'c0s3'].flatMap((s) => [-12, 12].flatMap((a) => Array.from({ length: 11 }, (_, x) => ({ s, a, x }))));
    for (const { s, a, x } of cases) {
      const w = q.c.boards().find((b: Any) => b.id === s).w;
      const P = { ...base, n19: { s, x: a < 0 ? x : w - 48 - x, p: 'stand', a } };
      const d = differences(q, P, [s]);
      if (d.length) expect({ s, x, a, d: d.slice(0, 4) }).toEqual({ s, x, a, d: [] });
    }
  });
});
