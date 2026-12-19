// Test helpers only (package P4b): the owner's actions as steps both the approved prototype and the new room rules
// can take, chosen at random the way the prototype's own unit.mjs does, or listed one by one; and rooms to try them in.
import { drop, lean, nudge, pack, pose, reshapedUnderLoad, settleIn, toBoard, type Outcome, type PoseChange, type RoomState } from '../actions';
import { STANDING, type How } from '../place';
import type { Layout } from '../support';
import { plain, resize, type SizeKey } from '../size';
import { posed } from '../things';
import { loadPrototype, ours, thingFrom, type Prototype } from './prototype';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/** A small random number source, the same every run. */
export function numbers(seed: number) {
  let a = seed;
  return (n: number) => {
    a = (a * 1103515245 + 12345) % 2147483648;
    return (a >> 8) % n;
  };
}

/** The pose changes the prototype's buttons make, in its words and in ours. */
export const POSES: Array<[Any, PoseChange]> = [
  [{ p: 'stand' }, { pose: 'stand' }],
  [{ p: 'flat', a: 0 }, { pose: 'flat', angle: 0 }],
  [{ p: 'face' }, { pose: 'face' }],
  [{ f: true }, { flipped: true }],
  [{ f: false }, { flipped: false }],
];

/** The pose a dropped thing gets: as it stands (null), or another one. */
export const DROP_POSES: Array<[Any, How] | null> = [
  null,
  null,
  [{ p: 'stand', a: 0 }, { pose: 'stand' }],
  [{ p: 'flat', a: 0 }, { pose: 'flat' }],
  [{ p: 'face', a: 0 }, { pose: 'face' }],
  [{ p: 'stand', a: 10 }, { pose: 'stand', angle: 10 }],
  [{ p: 'stand', a: -14 }, { pose: 'stand', angle: -14 }],
];

/** The prototype's own `posed`, which it does not export. */
export const posedP = (o: Any) => ({ p: o.p, ...(o.a ? { a: o.a } : {}), ...(o.f ? { f: true } : {}), ...(o.v ? { v: o.v } : {}) });

export const json1 = (v: unknown) => JSON.stringify(v ?? null);

/** One action, for both sides. */
export interface Step {
  what: string;
  theirs: () => void;
  mine: (L: Layout, s: RoomState) => Outcome;
}

/** One random action, as the prototype's unit.mjs makes them. */
export function randomStep(proto: Prototype, R: (n: number) => number, mid: number): Step | null {
  const c = proto.c;
  const placed = Object.keys(c.state.P);
  const pool: string[] = R(4) ? placed : c.state.box;
  const id = pool[R(pool.length)];
  if (!id) return null;
  const kind = R(14);
  if (kind < 3) return boardStep(proto, R, { id, pool });
  if (kind < 5) return dropStep(proto, R, id);
  if (!c.state.P[id]) return { what: `settle in ${id}`, theirs: () => c.settleIn(id), mine: (L, s) => settleIn(L, s, { id, middle: mid }) };
  c.state.sel = id;
  return handStep(proto, R, { id, kind });
}

/** Packing, posing, leaning or nudging the thing in hand. */
export function handStep(proto: Prototype, R: (n: number) => number, { id, kind }: { id: string; kind: number }): Step {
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
  if (kind >= 12) return sizeStep(proto, R, { id, again: kind === 13 });
  const d = R(2) ? 1 : -1;
  const run = R(5) === 0;
  return { what: `nudge ${id} ${d}${run ? ' held' : ''}`, theirs: () => c.nudge(d, run), mine: (L, s) => nudge(L, s, { id, d, run }) };
}

/**
 * Bigger or smaller: a book's width or height, anything else's scale, by a little or a lot; or (`again`, when it has
 * a look) back to how it looked at first.
 */
export function sizeStep(proto: Prototype, R: (n: number) => number, { id, again }: { id: string; again: boolean }): Step {
  const c = proto.c;
  const base = thingFrom(proto.base(id));
  if (again && c.state.look[id]) return { what: `plain ${id}`, theirs: () => plainTheirs(proto, id), mine: (L, s) => plain(L, s, { id, base }) };
  const key: SizeKey = proto.item(id).k === 'book' ? (R(2) ? 'w' : 'h') : 'k';
  const now = key === 'k' ? Math.round((c.state.look[id]?.k || 1) * 100) : proto.item(id)[key];
  const want = now + (R(2) ? 1 : -1) * [1, 3, 8, 20, 60][R(5)]! * (key === 'k' ? 5 : 1);
  return { what: `resize ${id} ${key} to ${want}`, theirs: () => c.resize(id, key, want), mine: (L, s) => resize(L, s, { id, key, want, base }) };
}

/**
 * The prototype's "back to the first look". With no room for the first size it forgets a figure's scale, so the
 * figure would change size unchecked; the app keeps the scale (decision 123), and so the prototype is told to, too.
 */
export function plainTheirs(proto: Prototype, id: string) {
  const c = proto.c;
  const k = c.state.look[id]?.k;
  c.plain(id);
  if (k && c.state.look[id]) c.save({ look: { ...c.state.look, [id]: { ...c.state.look[id], k } } }, c.state.say);
}

/**
 * The prototype's "to a shelf". It puts a decoration or a kept place that does not fit into the box; the app moves
 * nothing then (bug B-009), and so the prototype is told to do the same.
 */
export function toBoardTheirs(proto: Prototype, ids: readonly string[], board: string): void {
  const c = proto.c;
  const before = c.state;
  c.toBoard(ids, board);
  const homeless = (c.state.box as string[]).find((k) => !before.box.includes(k) && (proto.item(k).deco || c.stat(k) !== 'own'));
  if (homeless) c.state = { ...before, say: `${proto.item(homeless).n} does not fit on that one, so nothing moved.` };
}

/** One to five things moved to a random board. */
export function boardStep(proto: Prototype, R: (n: number) => number, { id, pool }: { id: string; pool: string[] }): Step {
  const c = proto.c;
  const ids = [id];
  for (let n = R(5); n > 0; n--) {
    const k = pool[R(pool.length)]!;
    if (!ids.includes(k) && proto.item(k).k && !proto.item(k).deco) ids.push(k);
  }
  const boards = c.boards();
  const b = boards[R(boards.length)];
  const { ids: names } = ours(proto);
  return { what: `to ${b.id}: ${ids.join(' ')}`, theirs: () => toBoardTheirs(proto, ids, b.id), mine: (L, s) => toBoard(L, s, { ids, board: names.get(b.id) ?? b.id }) };
}

/** A real drop, as the prototype's drag ends: on a board or a thing, landing or refused with the same words. */
export function dropOf(proto: Prototype, { id, on, x, reach, pick }: Drop): Step {
  const c = proto.c;
  const { ids } = ours(proto);
  const theirs = () => {
    const P = c.state.P;
    const mirror = ours(proto);
    // B-011: the app refuses to drop a thing with a load in another shape; the prototype's drag never asks it to
    if (pick && reshapedUnderLoad(mirror.L, mirror.spots, { id, how: pick[1] })) {
      c.state = { ...c.state, say: 'Take off what lies on top first.' };
      return;
    }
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
export function dropStep(proto: Prototype, R: (n: number) => number, id: string): Step {
  const c = proto.c;
  const P = c.state.P;
  const targets: string[] = [...c.boards().map((b: Any) => b.id), ...Object.keys(P).filter((k) => !P[id] || !c.tower(P, id).includes(k))];
  const on = targets[R(targets.length)]!;
  const x = P[on] ? R(90) - 40 : R(500) - 60;
  return dropOf(proto, { id, on, x, reach: [1e4, 40, 8][R(3)]!, pick: DROP_POSES[R(DROP_POSES.length)] ?? null });
}

export interface Drop {
  id: string;
  on: string;
  x: number;
  reach: number;
  pick: [Any, How] | null;
}

/** Every action on one thing. Each run starts from the same room; the steps in a run follow each other (pressed again). */
export function everyAction(proto: Prototype, { id, boards }: { id: string; boards: readonly string[] }): Step[][] {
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
    ...boards.map((b): Step[] => [{ what: `${id} to ${b}`, theirs: () => toBoardTheirs(proto, [id], b), mine: (L, s) => toBoard(L, s, { ids: [id], board: ids.get(b) ?? b }) }]),
    ...poses.map(([theirs, change]): Step[] => [{ what: `pose ${id} ${JSON.stringify(change)}`, theirs: sel(() => c.pose(theirs)), mine: (L, s) => pose(L, s, { id, change }) }]),
    ...near.flatMap((on) => [-20, 0, 20].map((x) => [dropOf(proto, { id, on, x, reach: 40, pick: DROP_POSES[3]! })])),
  ];
}

/** Lays things from the box flat across books on a board, wherever one will lie across. */
export function withBridges(proto: Prototype, board: string): void {
  const c = proto.c;
  for (const id of c.state.box) { // c.state.box is replaced below, never changed, so this goes through the first box
    const P = c.state.P;
    const posts = Object.keys(P).filter((k) => P[k].s === board && proto.item(k).k === 'book' && !P[k].a);
    const N = posts.map((on) => c.put(P, id, { p: 'flat' }, on, 0, {}, 60)).find((M) => M && c.br(M, id));
    if (N) c.state = { ...c.state, P: N, box: c.state.box.filter((k: string) => k !== id) };
  }
}

/** The prototype's room without what stands on these boards, as a new object (it remembers piles per room object). */
export function without(proto: Prototype, boards: readonly string[]): Any {
  const P = proto.c.state.P;
  return Object.fromEntries(Object.keys(P).filter((k) => !boards.includes(proto.c.root(P, P[k].s)[0])).map((k) => [k, P[k]]));
}

export const boardIds = (proto: Prototype, keep: (b: Any) => boolean): string[] => proto.c.boards().filter(keep).map((b: Any) => b.id);

/** The library with its first bookcase rebuilt with stepped rows and dividers. */
export async function stepped(): Promise<{ p: Prototype; boards: string[] }> {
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

