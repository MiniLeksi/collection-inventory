// @vitest-environment node
// What the owner does to a room gives exactly what the approved prototype gives (package P4b): the prototype and the
// new rules make the same random moves side by side, and after each one where everything stands (in the same order),
// what is in the box, and the sentence shown must be the same. Then every action is tried on every thing in rooms
// random moves seldom reach, and placing is swept across every edge.
import { describe, expect, it } from 'vitest';
import { drop, lean, nudge, pack, pose, settleIn, toBoard, type Outcome, type PoseChange, type RoomState } from './actions';
import { Placer, STANDING, type How } from './place';
import { loadPrototype, ours, type Prototype } from './reference/prototype';
import type { Layout } from './support';
import { posed, type Spots } from './things';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/** A small random number source, the same every run. */
function numbers(seed: number) {
  let a = seed;
  return (n: number) => {
    a = (a * 1103515245 + 12345) % 2147483648;
    return (a >> 8) % n;
  };
}

/** The pose changes the prototype's buttons make, in its words and in ours. */
const POSES: Array<[Any, PoseChange]> = [
  [{ p: 'stand' }, { pose: 'stand' }],
  [{ p: 'flat', a: 0 }, { pose: 'flat', angle: 0 }],
  [{ p: 'face' }, { pose: 'face' }],
  [{ f: true }, { flipped: true }],
  [{ f: false }, { flipped: false }],
];

/** The pose a dropped thing gets: as it stands (null), or another one. */
const DROP_POSES: Array<[Any, How] | null> = [
  null,
  null,
  [{ p: 'stand', a: 0 }, { pose: 'stand' }],
  [{ p: 'flat', a: 0 }, { pose: 'flat' }],
  [{ p: 'face', a: 0 }, { pose: 'face' }],
  [{ p: 'stand', a: 10 }, { pose: 'stand', angle: 10 }],
  [{ p: 'stand', a: -14 }, { pose: 'stand', angle: -14 }],
];

/** The prototype's own `posed`, which it does not export. */
const posedP = (o: Any) => ({ p: o.p, ...(o.a ? { a: o.a } : {}), ...(o.f ? { f: true } : {}), ...(o.v ? { v: o.v } : {}) });

const json1 = (v: unknown) => JSON.stringify(v ?? null);

/** One action, for both sides. */
interface Step {
  what: string;
  theirs: () => void;
  mine: (L: Layout, s: RoomState) => Outcome;
}

/** One random action, as the prototype's unit.mjs makes them. */
function randomStep(proto: Prototype, R: (n: number) => number, mid: number): Step | null {
  const c = proto.c;
  const placed = Object.keys(c.state.P);
  const pool: string[] = R(4) ? placed : c.state.box;
  const id = pool[R(pool.length)];
  if (!id) return null;
  const kind = R(12);
  if (kind < 3) return boardStep(proto, R, { id, pool });
  if (kind < 5) return dropStep(proto, R, id);
  if (!c.state.P[id]) return { what: `settle in ${id}`, theirs: () => c.settleIn(id), mine: (L, s) => settleIn(L, s, { id, middle: mid }) };
  c.state.sel = id;
  return handStep(proto, R, { id, kind });
}

/** Packing, posing, leaning or nudging the thing in hand. */
function handStep(proto: Prototype, R: (n: number) => number, { id, kind }: { id: string; kind: number }): Step {
  const c = proto.c;
  if (kind === 5) return { what: `pack ${id}`, theirs: () => c.pack([id]), mine: (L, s) => pack(L, s, [id]) };
  if (kind < 8) {
    const [theirs, change] = POSES[R(POSES.length)]!;
    return { what: `pose ${id} ${JSON.stringify(change)}`, theirs: () => c.pose(theirs), mine: (L, s) => pose(L, s, { id, change }) };
  }
  if (kind < 10) {
    const angle = R(19) * 2 - 18;
    return { what: `lean ${id} ${angle}`, theirs: () => c.lean(angle), mine: (L, s) => lean(L, s, { id, angle }) };
  }
  const d = R(2) ? 1 : -1;
  const run = R(5) === 0;
  return { what: `nudge ${id} ${d}${run ? ' held' : ''}`, theirs: () => c.nudge(d, run), mine: (L, s) => nudge(L, s, { id, d, run }) };
}

/** One to five things moved to a random board. */
function boardStep(proto: Prototype, R: (n: number) => number, { id, pool }: { id: string; pool: string[] }): Step {
  const c = proto.c;
  const ids = [id];
  for (let n = R(5); n > 0; n--) {
    const k = pool[R(pool.length)]!;
    if (!ids.includes(k) && proto.item(k).k && !proto.item(k).deco) ids.push(k);
  }
  const boards = c.boards();
  const b = boards[R(boards.length)];
  const { ids: names } = ours(proto);
  return { what: `to ${b.id}: ${ids.join(' ')}`, theirs: () => c.toBoard(ids, b.id), mine: (L, s) => toBoard(L, s, { ids, board: names.get(b.id) ?? b.id }) };
}

/** A real drop, as the prototype's drag ends: on a board or a thing, landing or refused with the same words. */
function dropOf(proto: Prototype, { id, on, x, reach, pick }: Drop): Step {
  const c = proto.c;
  const { ids } = ours(proto);
  const theirs = () => {
    const P = c.state.P;
    const R0 = P[id] ? c.take(P, [id]) : P;
    if (!R0) return;
    c.why = '';
    const N = c.put(R0, id, pick ? pick[0] : P[id] ? posedP(P[id]) : { p: 'stand' }, on, x, P[id] ? c.up : {}, reach);
    c.land(N ? { N: { N, done: [id], rest: [] } } : { why: c.why });
  };
  const how = (s: RoomState) => (pick ? pick[1] : s.spots[id] ? posed(s.spots[id]!) : STANDING);
  return { what: `drop ${id} on ${on} at ${x} within ${reach}`, theirs, mine: (L, s) => drop(L, s, { id, how: how(s), on: ids.get(on) ?? on, x, reach }) };
}

/** A random drop: on a thing near it, so books often end up lying across others; on a board anywhere. */
function dropStep(proto: Prototype, R: (n: number) => number, id: string): Step {
  const c = proto.c;
  const P = c.state.P;
  const targets: string[] = [...c.boards().map((b: Any) => b.id), ...Object.keys(P).filter((k) => !P[id] || !c.tower(P, id).includes(k))];
  const on = targets[R(targets.length)]!;
  const x = P[on] ? R(90) - 40 : R(500) - 60;
  return dropOf(proto, { id, on, x, reach: [1e4, 40, 8][R(3)]!, pick: DROP_POSES[R(DROP_POSES.length)] ?? null });
}

interface Drop {
  id: string;
  on: string;
  x: number;
  reach: number;
  pick: [Any, How] | null;
}

/**
 * One drop, the heart of dragging, compared without changing the rooms: the thing (with what lies on it) taken up
 * and put down. Both sides must put it in the same place, or both refuse for the same reason.
 */
function compareDrop(proto: Prototype, R: (n: number) => number) {
  const c = proto.c;
  const P = c.state.P;
  const placed = Object.keys(P);
  const id = (R(3) ? placed : c.state.box)[R(R(3) ? placed.length : c.state.box.length)];
  if (!id) return;
  const carried = P[id] ? c.tower(P, id) : [id];
  const targets = [...c.boards().map((b: Any) => b.id), ...placed.filter((k) => !carried.includes(k))];
  const on = targets[R(targets.length)];
  const x = P[on] ? R(90) - 40 : R(500) - 60;
  compareDropAt(proto, { id, on, x, reach: [1e4, 0, 40, 8][R(4)]!, pick: DROP_POSES[R(DROP_POSES.length)] ?? null });
}

/** Both sides take the thing up (or find it in the box): the rooms without it, and the pose to drop it in. */
function takenUp(proto: Prototype, { id, pick }: Pick<Drop, 'id' | 'pick'>) {
  const c = proto.c;
  const P = c.state.P;
  const { L, spots } = ours(proto);
  const placer = new Placer(L);
  const say = c.state.say;
  const theirs = P[id] ? c.take(P, [id]) : P;
  c.state.say = say; // taking alone says nothing
  const mine = P[id] ? placer.take(spots, [id]).spots : spots;
  const [theirsHow, how] = pick ?? [P[id] ? posedP(P[id]) : { p: 'stand' }, spots[id] ? posed(spots[id]!) : STANDING];
  return { placer, theirs, mine, theirsHow, how, theirsUp: P[id] ? c.up : {} }; // the prototype's `up` is stale for a thing from the box
}

/** One drop, exactly as given, compared on both sides. */
function compareDropAt(proto: Prototype, drop: Drop) {
  const c = proto.c;
  const { id, on, x, reach } = drop;
  const t = takenUp(proto, drop);
  expect(!!t.mine).toBe(!!t.theirs);
  if (!t.theirs) return;
  c.why = '';
  const theirs = c.put(t.theirs, id, t.theirsHow, on, x, t.theirsUp, reach);
  const mine = t.placer.put(t.mine!, { id, how: t.how, on: ours(proto).ids.get(on) ?? on, x, up: t.placer.up, reach });
  const other = theirs && ours(proto, theirs).spots;
  const what = { id, on, x, reach, how: t.how };
  expect({ ...what, ...apart(mine, other), why: t.placer.why }).toEqual({ ...what, ...apart(other, mine), why: c.why });
}

/** The things where `a` differs from `b`, and the order of all of them: enough to see a difference at a glance. */
function apart(a: Spots | null, b: Spots | null) {
  if (!a) return { apart: null, order: null };
  const keys = [...new Set([...Object.keys(a), ...Object.keys(b ?? {})])];
  return { apart: Object.fromEntries(keys.filter((k) => json1(a[k]) !== json1(b?.[k])).map((k) => [k, a[k] ?? null])), order: Object.keys(a).join(' ') };
}

/** Does one step on both sides and compares the rooms, the box and the sentence. Returns our room after it. */
function compareStep(proto: Prototype, state: RoomState, { step, t }: { step: Step; t: number }): { state: RoomState; said: boolean } {
  const c = proto.c;
  const { L } = ours(proto);
  const before = c.state.say;
  step.theirs();
  const got = step.mine(L, state);
  const theirs = { spots: Object.entries(ours(proto).spots), box: c.state.box, say: c.state.say };
  const mine = { spots: Object.entries(got.state.spots), box: got.state.box, say: got.say || before };
  // Compared as text first, as that is fast; the slower deep comparison shows the difference.
  if (JSON.stringify(mine) !== JSON.stringify(theirs)) expect({ t, what: step.what, ...mine }, `step ${t}: ${step.what}`).toEqual({ t, what: step.what, ...theirs });
  return { state: { ...got.state, spots: ours(proto).spots }, said: !!got.say }; // the same object order for the next step
}

/** What things really fill (a leaning book its full height) and where each row ends, on both sides. */
function compareMeasures(proto: Prototype) {
  const c = proto.c;
  const P = c.state.P;
  const { L, spots, ids } = ours(proto);
  const placer = new Placer(L);
  for (const k of Object.keys(P)) expect([k, placer.solid(spots, k)]).toEqual([k, c.solid(P, k)]);
  for (const b of c.boards()) expect([b.id, placer.end(spots, L.board(ids.get(b.id) ?? b.id)!)]).toEqual([b.id, c.end(P, b)]);
}

/** Runs `steps` random actions on both sides, comparing after each, with two drops compared before each. */
function lockstep(proto: Prototype, { steps, seed }: { steps: number; seed: number }) {
  const R = numbers(seed);
  const c = proto.c;
  let state: RoomState = { spots: ours(proto).spots, box: [...c.state.box] };
  let said = 0;
  let again: Step | null = null;
  for (let t = 0; t < steps; t++) {
    const v = c.view();
    const step: Step | null = again && R(3) ? again : randomStep(proto, R, (v.x0 + v.x1) / 2);
    again = step && /^(nudge|lean)/.test(step.what) ? step : null; // pressed again: to go past, or to lean further
    if (!step) continue;
    compareDrop(proto, R);
    compareDrop(proto, R);
    const r = compareStep(proto, state, { step, t });
    state = r.state;
    if (r.said) said++;
    compareMeasures(proto);
  }
  return said;
}

/** Every action on one thing. Each run starts from the same room; the steps in a run follow each other (pressed again). */
function everyAction(proto: Prototype, { id, boards }: { id: string; boards: readonly string[] }): Step[][] {
  const c = proto.c;
  const P = c.state.P;
  const { ids } = ours(proto);
  const near = Object.keys(P).filter((k) => !c.tower(P, id).includes(k) && c.root(P, P[k].s)[0] === c.root(P, P[id].s)[0]);
  const sel = (f: () => void) => () => {
    c.state.sel = id;
    f();
  };
  const nudges = ([1, -1] as const).map((d): Step => ({ what: `nudge ${id} ${d}`, theirs: sel(() => c.nudge(d)), mine: (L, s) => nudge(L, s, { id, d }) }));
  const leans = [12, -12, 5, -4].map((angle): Step => ({ what: `lean ${id} ${angle}`, theirs: sel(() => c.lean(angle)), mine: (L, s) => lean(L, s, { id, angle }) }));
  const poses: Array<[Any, PoseChange]> = [...POSES, [{ p: 'stand', a: 10 }, { pose: 'stand', angle: 10 }]];
  return [
    [{ what: `pack ${id}`, theirs: () => c.pack([id]), mine: (L, s) => pack(L, s, [id]) }],
    ...near.slice(0, 3).map((k): Step[] => [{ what: `pack ${id} ${k}`, theirs: () => c.pack([id, k]), mine: (L, s) => pack(L, s, [id, k]) }]),
    ...nudges.map((one) => [one, one, one]),
    ...leans.map((one) => [one, one]),
    ...boards.map((b): Step[] => [{ what: `${id} to ${b}`, theirs: () => c.toBoard([id], b), mine: (L, s) => toBoard(L, s, { ids: [id], board: ids.get(b) ?? b }) }]),
    ...poses.map(([theirs, change]): Step[] => [{ what: `pose ${id} ${JSON.stringify(change)}`, theirs: sel(() => c.pose(theirs)), mine: (L, s) => pose(L, s, { id, change }) }]),
    ...near.flatMap((on) => [-20, 0, 20].map((x) => [dropOf(proto, { id, on, x, reach: 40, pick: DROP_POSES[3]! })])),
  ];
}

/** Tries every action on every thing standing on these boards, each run from the same room, comparing every step. */
function everyActionOn(proto: Prototype, boards: readonly string[]) {
  const c = proto.c;
  const start = { ...c.state, P: { ...c.state.P }, box: [...c.state.box] };
  const here = Object.keys(start.P).filter((k) => boards.includes(c.root(start.P, start.P[k].s)[0]));
  const reset = () => {
    c.state = { ...start, P: { ...start.P }, box: [...start.box] };
    c.push = '';
  };
  let n = 0;
  for (const id of here) {
    reset();
    for (const run of everyAction(proto, { id, boards })) {
      reset();
      let state: RoomState = { spots: ours(proto).spots, box: [...c.state.box] };
      for (const step of run) state = compareStep(proto, state, { step, t: n++ }).state;
    }
  }
  c.state = start;
  return n;
}

/** Lays things from the box flat across books on a board, wherever one will lie across. */
function withBridges(proto: Prototype, board: string): void {
  const c = proto.c;
  for (const id of c.state.box) { // c.state.box is replaced below, never changed, so this goes through the first box
    const P = c.state.P;
    const posts = Object.keys(P).filter((k) => P[k].s === board && proto.item(k).k === 'book' && !P[k].a);
    const N = posts.map((on) => c.put(P, id, { p: 'flat' }, on, 0, {}, 60)).find((M) => M && c.br(M, id));
    if (N) c.state = { ...c.state, P: N, box: c.state.box.filter((k: string) => k !== id) };
  }
}

/** The prototype's room without what stands on these boards, as a new object (it remembers piles per room object). */
function without(proto: Prototype, boards: readonly string[]): Any {
  const P = proto.c.state.P;
  return Object.fromEntries(Object.keys(P).filter((k) => !boards.includes(proto.c.root(P, P[k].s)[0])).map((k) => [k, P[k]]));
}

const boardIds = (proto: Prototype, keep: (b: Any) => boolean): string[] => proto.c.boards().filter(keep).map((b: Any) => b.id);

/** The library with its first bookcase rebuilt with stepped rows and dividers. */
async function stepped(): Promise<{ p: Prototype; boards: string[] }> {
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
  return { p, boards: boardIds(p, (b) => b.id.startsWith(c.id)) };
}

describe('the same moves as the prototype', { timeout: 120_000 }, () => {
  it('600 random moves in the Library: boards, box, drops, poses, leaning, nudging, packing', async () => {
    const said = lockstep(await loadPrototype('lib'), { steps: 600, seed: 5 });
    expect(said).toBeGreaterThan(300);
  });
  it('600 random moves in the Crypt, with figures, Pops on plinths and the coffin', async () => {
    lockstep(await loadPrototype('crypt'), { steps: 600, seed: 9 });
  });
  it('another 600 in the Library, from another start', async () => {
    lockstep(await loadPrototype('lib'), { steps: 600, seed: 77 });
  });
});

describe('every action on every thing, in rooms random moves seldom reach', { timeout: 300_000 }, () => {
  it('books lying across books on the wall shelves', async () => {
    const p = await loadPrototype('lib');
    const shelves = boardIds(p, (b) => !b.c0 && b.y);
    for (const b of shelves) withBridges(p, b);
    expect(Object.keys(p.c.state.P).filter((k) => p.c.br(p.c.state.P, k)).length).toBeGreaterThan(2);
    expect(everyActionOn(p, shelves)).toBeGreaterThan(500);
  });
  it('piles on the sill, the chest and the floor', async () => {
    const p = await loadPrototype('lib');
    expect(everyActionOn(p, ['sill', 'chest', 'floor'])).toBeGreaterThan(300);
  });
  it('figures, Pops and their boxes in the Crypt, and the coffin', async () => {
    const p = await loadPrototype('crypt');
    const odd = boardIds(p, (b) => b.odd);
    expect(odd.length).toBeGreaterThan(0);
    expect(everyActionOn(p, [...odd, ...boardIds(p, (b) => !b.c0)])).toBeGreaterThan(300);
  });
  it('a bookcase with stepped rows (cut back at the sides) and dividers, things moved onto every row', async () => {
    const { p, boards } = await stepped();
    expect(p.c.boards().some((b: Any) => b.cuts?.length)).toBe(true);
    expect(everyActionOn(p, boards)).toBeGreaterThan(300);
  });
});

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
    const start = without(p, shelves);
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
        compareStep(p, { spots: ours(p).spots, box: [...c.state.box] }, { step, t: n++ });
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
        compareStep(p, { spots: ours(p).spots, box: [...c.state.box] }, { step, t: n++ });
        said.add(c.state.say.replace(/cover .*\./, 'cover …'));
      }
    }
    expect([...said]).toContain('There it would cover …');
  });
});
