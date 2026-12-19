// Bookcases along the wall (package P4b stage 4b, carried over from the prototype's cases.js: `caseBlocks`,
// `caseStrips`, `wallHolds`, `caseAt`, `slideAll`, `caseSwap`, `tradeGo`, `caseStep`, `caseDrag`/`caseDrop`,
// `wallClumps`, `compact`, `caseDown`, and `caseNew`). Nothing here happens by itself: a bookcase taken away leaves
// its gap until the owner presses Compact.
import { rowBoardId, shapeOf, type Bookcase } from './bookcase';
import { bookcaseIn, emptied, goesWhere, kept, layoutFor, postersOf, refused, roomWidth, sound, tell, thingsOn, withBookcase, type Built, type Furnished, type Made } from './carpentry';
import { onTop, rectOf, rootOf } from './support';
import type { Spot } from './things';
import { CRATE, obstaclesOfWall, ROOMS, type Obstacle } from './wall';

/** What Compact leaves between two things along the wall. */
const AIR = 60;
/** How far past the last thing on the wall a bookcase can go. */
const PAST = 400;

type Block = { a: number; b: number; n: string };

const holeOf = (room: Furnished): Obstacle => {
  const h = ROOMS[room.wall.room].hole;
  return { ...h, x: h.x + room.wall.built.bay };
};

/** Everything solid on the wall, posters too, except this bookcase. */
const fixedOf = (room: Furnished): Obstacle[] => [...obstaclesOfWall(room.wall), ...postersOf(room)];

/** What a bookcase may not stand over, as stretches along the wall: the rest of the wall and the things not in it. */
function blocksFor(room: Furnished, id: string): Block[] {
  const g = shapeOf(bookcaseIn(room.wall, id));
  const [y0, y1] = [61 + g.up, 847];
  const L = layoutFor(room);
  const spots = room.state.spots;
  const things = Object.keys(spots)
    .filter((k) => L.board(rootOfThing(room, k))?.bookcase !== id)
    .map((k) => ({ ...rectOf(L, spots, k), name: room.thing(k).name }));
  return [...fixedOf(room).filter((o) => o.id !== id), holeOf(room), ...things].filter((o) => o.y < y1 && o.y + o.h > y0).map((o) => ({ a: o.x, b: o.x + o.w, n: o.name }));
}

const rootOfThing = (room: Furnished, k: string): string => rootOf(layoutFor(room), room.state.spots, room.state.spots[k]!.on)[0];

/** The free strips of wall wide enough for the bookcase: from and to, for its left side. */
export function stripsFor(room: Furnished, id: string): Array<[number, number]> {
  const q = bookcaseIn(room.wall, id);
  const W = shapeOf(q).W;
  const l = blocksFor(room, id).sort((a, b) => a.a - b.a);
  const last = Math.max(...l.map((o) => o.b), q.x);
  const out: Array<[number, number]> = [];
  let e = 0;
  for (const b of [...l, { a: Math.max(last + PAST, q.x) + W, b: 0 }]) {
    if (b.a - e >= W - 0.5) out.push([e, Math.max(e, b.a - W)]);
    e = Math.max(e, b.b);
  }
  return out;
}

/** The name of what stands on the floor where the wall would end, so the wall cannot end there; '' when nothing. */
function wallHolds(room: Furnished): string {
  const W = roomWidth(room);
  const L = layoutFor(room);
  const spots = room.state.spots;
  const k = onTop(spots, 'floor').find((q) => {
    const r = rectOf(L, spots, q);
    return r.x + r.w > W - 19;
  });
  return k ? room.thing(k).name : '';
}

/** The bookcase moved to x, if it may stand there. */
function bookcaseAt(room: Furnished, { id, x }: { id: string; x: number }): Made<Furnished> {
  const after = { ...room, wall: withBookcase(room.wall, { ...bookcaseIn(room.wall, id), x }) };
  const end = wallHolds(after);
  return end ? { why: end } : sound(room, after, id);
}

/** Everything along the wall moved by f(its middle). What stands on wood goes with the wood. */
function slideAll(room: Furnished, f: (m: number) => number): Furnished {
  const { wall, state } = room;
  const L = layoutFor(room);
  const spots: Record<string, Spot> = { ...state.spots };
  for (const k of onTop(state.spots, 'floor')) {
    const r = rectOf(L, state.spots, k);
    const d = f(r.x + r.w / 2);
    if (d) spots[k] = { ...spots[k]!, x: spots[k]!.x + d };
  }
  const { bay, box } = wall.built;
  return {
    ...room,
    state: { ...state, spots },
    wall: {
      ...wall,
      bookcases: wall.bookcases.map((q) => ({ ...q, x: q.x + f(q.x + shapeOf(q).W / 2) })),
      shelves: wall.shelves.map((b) => ({ ...b, x: b.x + f(b.x + b.w / 2) })),
      built: { bay: bay + f(ROOMS[wall.room].mid + bay), box: box + f(CRATE.x + box + CRATE.w / 2) },
    },
    hangings: room.hangings.map((h) => (h.on ? h : { ...h, box: { ...h.box, x: h.box.x + f(h.box.x + h.box.w / 2) } })),
  };
}

/** Two bookcases trade places. If one is wider, what is between them makes room. */
function swapped(room: Furnished, p: string, q: string): Made<Furnished> {
  const [a, b] = [bookcaseIn(room.wall, p), bookcaseIn(room.wall, q)].sort((m, n) => m.x - n.x) as [Bookcase, Bookcase];
  const [A, B] = [shapeOf(a).W, shapeOf(b).W];
  const d = B - A;
  const o = slideAll(room, (m) => (m < a.x || m > b.x + B ? 0 : m < a.x + A ? b.x + d - a.x : m > b.x ? a.x - b.x : d));
  const end = wallHolds(o);
  if (end) return { why: end };
  const one = sound(room, o, a.id);
  return 'o' in one ? sound(room, one.o, b.id) : one;
}

/** The bookcase trades places with another, everything on both coming along. */
export function trade(room: Furnished, { id, other }: { id: string; other: string }): Built {
  const r = swapped(room, id, other);
  if ('why' in r) return refused(room, `They cannot trade places: ${r.why === 'high' || r.why === 'limit' ? 'there is no room' : `${r.why} is in the way`}.`);
  return kept(r.o, `It traded places with ${bookcaseIn(room.wall, other).name}. Everything came along.`);
}

const stepped = (room: Furnished, say: string): Built => ({ ...refused(room, say), room: { ...room, state: { ...room.state, push: '' } } });
const asked = (room: Furnished, push: string, say: string): Built => ({ room: { ...room, state: { ...room.state, push } }, say, changed: false });

/**
 * One step (dx) left or right. At something in the way it stops and says so; pressed again it goes past, into the
 * next free strip, or trades places with the next bookcase. `run` (a key held down) never stops to ask.
 */
export function stepBookcase(room: Furnished, { id, dx, run }: { id: string; dx: number; run?: boolean }): Built {
  const q = bookcaseIn(room.wall, id);
  const W = shapeOf(q).W;
  const l = stripsFor(room, id);
  const here = l.find(([a, b]) => q.x >= a - 1 && q.x <= b + 1);
  const d = Math.sign(dx);
  const x = here ? Math.max(here[0], Math.min(here[1], q.x + dx)) : q.x;
  if (Math.abs(x - q.x) > 0.4 && (x - q.x) * d > 0) {
    const o = bookcaseAt(room, { id, x });
    if ('why' in o) return refused(room, run ? '' : tell(o.why));
    return kept(pushed(o.o, ''), 'Moved, with everything on it.');
  }
  if (run) return refused(room, '');
  const edge = d > 0 ? q.x + W : q.x;
  const hit = blocksFor(room, id)
    .filter((b) => (d > 0 ? b.a >= edge - 2 : b.b <= edge + 2))
    .sort((m, n) => (d > 0 ? m.a - n.a : n.b - m.b))[0];
  if (!hit) return refused(room, 'That is the end of the wall.');
  if (room.state.push !== id + d) return asked(room, id + d, `It touches ${hit.n}. Press again to go past.`);
  return goPast(pushed(room, ''), { id, d, l });
}

const pushed = (room: Furnished, push: string): Furnished => ({ ...room, state: { ...room.state, push } });

/** Past what it touches: into the next free strip that way, else it trades places with the next bookcase. */
function goPast(room: Furnished, { id, d, l }: { id: string; d: number; l: ReadonlyArray<[number, number]> }): Built {
  const q = bookcaseIn(room.wall, id);
  const on = l.filter(([a, b]) => (d > 0 ? a > q.x + 1 : b < q.x - 1));
  const to = d > 0 ? on[0] : on[on.length - 1];
  const next = room.wall.bookcases.filter((k) => (k.x - q.x) * d > 0).sort((m, n) => (m.x - n.x) * d)[0];
  if (to && (!next || (d > 0 ? to[0] < next.x : to[1] > next.x))) {
    const o = bookcaseAt(room, { id, x: d > 0 ? to[0] : to[1] });
    if ('o' in o) return kept(o.o, 'It went past. Everything on it came along.');
  }
  return next ? trade(room, { id, other: next.id }) : stepped(room, 'No room for it further that way.');
}

/**
 * The bookcase let go with its left side at `want` (dragged by its name plate): over another bookcase they trade
 * places; else it goes to the nearest free strip not far from there, or stays.
 */
export function dropBookcase(room: Furnished, { id, want }: { id: string; want: number }): Built {
  const q = bookcaseIn(room.wall, id);
  const m = want + shapeOf(q).W / 2;
  const over = room.wall.bookcases.find((k) => k.id !== q.id && m > k.x && m < k.x + shapeOf(k).W);
  if (over) return trade(room, { id, other: over.id });
  let x: number | null = null;
  for (const [a, b] of stripsFor(room, id)) {
    const t = Math.max(a, Math.min(b, want));
    if (Math.abs(t - want) < 320 && (x == null || Math.abs(t - want) < Math.abs(x - want))) x = t;
  }
  if (x == null) return refused(room, 'No free wall there, so it stayed.');
  const o = bookcaseAt(room, { id, x });
  return 'o' in o ? kept(o.o, 'Moved, with everything on it.') : refused(room, tell(o.why));
}

/** Stretches of the wall with something on them, each gap of at most AIR joined in. */
function clumps(room: Furnished): Array<[number, number]> {
  const r = ROOMS[room.wall.room];
  const bay = room.wall.built.bay;
  const L = layoutFor(room);
  const spots = room.state.spots;
  const loose = Object.keys(spots).filter((k) => !L.board(rootOfThing(room, k))?.bookcase);
  const l: Array<[number, number]> = [
    ...fixedOf(room).map((o) => [o.x, o.x + o.w] as [number, number]),
    [r.hole.x + bay, r.hole.x + bay + r.hole.w] as [number, number],
    [r.feet[0] + 12 + bay, r.feet[1] + 12 + bay] as [number, number], // as the prototype: from 12 in, as wide as the feet
    ...loose.map((k) => rectOf(L, spots, k)).map((o) => [o.x, o.x + o.w] as [number, number]),
  ].sort((a, b) => a[0] - b[0]);
  const out: Array<[number, number]> = [];
  for (const [a, b] of l) {
    const z = out[out.length - 1];
    if (z && a <= z[1] + AIR + 1) z[1] = Math.max(z[1], b);
    else out.push([a, b]);
  }
  return out;
}

/** Compact: every empty strip of wall gets narrow. The order stays, and nothing comes closer to its neighbour than AIR. */
export function compact(room: Furnished): Built {
  const by: Array<[number, number]> = [];
  let [d, n, e] = [0, 0, 0];
  clumps(room).forEach(([a, b], j) => {
    const gap = a - e;
    const keep = j ? AIR : Math.min(gap, AIR);
    if (gap > keep + 1) [d, n] = [d - (gap - keep), n + 1];
    by.push([b + AIR / 2, d]);
    e = b;
  });
  if (!n) return refused(room, 'There is no gap to close.');
  const o = slideAll(room, (m) => (by.find(([b]) => m < b) ?? by[by.length - 1]!)[1]);
  const end = wallHolds(o);
  if (end) return refused(room, `${end} is in the way there. Move that first.`);
  return kept(o, `${n === 1 ? 'The gap is' : `${n} gaps are`} closed. Everything keeps its order.`);
}

/** The bookcase taken away; with things on it, only once the owner says yes. Its place stays empty. */
export function takeAway(room: Furnished, { id, yes }: { id: string; yes?: boolean }): Built {
  const q = bookcaseIn(room.wall, id);
  const l = thingsOn(room, new Set(shapeOf(q).rows.map((r) => rowBoardId(id, r.id))));
  if (room.wall.bookcases.length < 2) return refused(room, 'One bookcase has to stay.');
  if (l.length && !yes) return { room, say: '', changed: false, ask: { question: `Take “${q.name}” away? ${goesWhere(room, l)}`, yes: 'Take it away', no: 'Keep it' } };
  const E = l.length ? emptied(room, l) : room;
  const o = { ...E, wall: { ...E.wall, bookcases: E.wall.bookcases.filter((b) => b.id !== id) } };
  const end = wallHolds(o);
  if (end) return refused(room, `${end} stands on the floor at the end of the wall. Move that first.`);
  return kept(o, 'It is gone, and its place stays empty. Compact closes the gap.');
}

/** A new bookcase with four empty rows, at the end of the wall (of stone in the Crypt). */
export function newBookcase(room: Furnished, { id }: { id: string }): Built {
  const c: Bookcase = { id, x: roomWidth(room), name: 'New bookcase', ...(room.wall.room === 'crypt' ? { shape: 'stone' as const } : {}) };
  return kept({ ...room, wall: { ...room.wall, bookcases: [...room.wall.bookcases, c] } }, 'Four empty shelves. Give it a name and the size you want.');
}
