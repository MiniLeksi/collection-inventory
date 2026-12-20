// Carpentry on one bookcase: its rows and its size (package P4b stage 4, carried over from the prototype's `rowed`,
// `rowH`, `rowT`, `rowL`, `trim`, `free`, `addRow`, `dropRow`, `shove`, `caseW` with `grow`, and `caseH` with
// `needs`). Every change is checked by `sound`; asked for more than fits, it goes as far as it can.
import { DEFAULT_ROWS, rowBoardId, rowName, shapeOf, type Bookcase, type Shape, type ShelfRow } from './bookcase';
import { bookcaseIn, built, emptied, goesWhere, kept, layoutFor, reach, refused, sound, tell, thingsOn, withBookcase, WOOD, type Built, type Furnished, type Made } from './carpentry';
import { Placer } from './place';
import { onTop, rootOf, sizeIn } from './support';
import type { Spot } from './things';
import { CRATE, ROOMS } from './wall';

const rowsOf = (c: Bookcase) => c.rows ?? DEFAULT_ROWS;
const clamp = ([lo, hi]: readonly [number, number], v: number) => Math.max(lo, Math.min(hi, v));

/** A change to a row. `side: 'right'` puts the cut back at the right end, where it is unless a row says left. */
type RowChange = Partial<Omit<ShelfRow, 'side'>> & { side?: 'left' | 'right' };

/** A row with a change, keeping no empty details: no cut of 0, and the right end as the end that is cut. */
function rowWith(q: ShelfRow, change: RowChange): ShelfRow {
  const { left, right, side, ...rest } = { ...q, ...change };
  return { ...rest, ...(left ? { left } : {}), ...(right ? { right } : {}), ...(side === 'left' ? { side } : {}) };
}

const withRows = (room: Furnished, c: Bookcase, rows: readonly ShelfRow[]): Furnished => ({ ...room, wall: withBookcase(room.wall, { ...c, rows }) });

/** One row changed, if the bookcase stays sound. */
function rowed(room: Furnished, { id, j, change }: { id: string; j: number; change: RowChange }): Made<Furnished> {
  const c = bookcaseIn(room.wall, id);
  return sound(room, withRows(room, c, rowsOf(c).map((q, i) => (i === j ? rowWith(q, change) : q))), id);
}

/** The clear height above a row (its space), as far as it goes. */
export function rowHeight(room: Furnished, { id, j, want }: { id: string; j: number; want: number }): Built {
  const now = shapeOf(bookcaseIn(room.wall, id)).rows[j]!.height;
  return built(room, reach({ now, want: clamp(WOOD.h, want), step: 1 }, (height) => rowed(room, { id, j, change: { height } })));
}

/** The thickness of a row's board, as far as it goes. */
export function rowThickness(room: Furnished, { id, j, want }: { id: string; j: number; want: number }): Built {
  const now = shapeOf(bookcaseIn(room.wall, id)).rows[j]!.thickness;
  return built(room, reach({ now, want: clamp(WOOD.t, want), step: 1 }, (thickness) => rowed(room, { id, j, change: { thickness } })));
}

/** A row cut back at one end; what stands on it keeps its place on the wall. */
function trim(room: Furnished, { id, j, change }: { id: string; j: number; change: RowChange }): Made<Furnished> {
  const c = bookcaseIn(room.wall, id);
  const q = shapeOf(c).rows[j]!;
  const d = (change.left ?? q.left) - q.left;
  const after = withRows(room, c, rowsOf(c).map((w, i) => (i === j ? rowWith(w, change) : w)));
  if (!d) return sound(room, after, id);
  const spots: Record<string, Spot> = { ...room.state.spots };
  for (const k of onTop(room.state.spots, rowBoardId(id, q.id))) spots[k] = { ...spots[k]!, x: spots[k]!.x - d };
  return sound(room, { ...after, state: { ...after.state, spots } }, id);
}

/** How long a row is, cut back at its free end; it snaps to its full length and to the dividers through it. */
export function rowLength(room: Furnished, { id, j, want }: { id: string; j: number; want: number }): Built {
  const g = shapeOf(bookcaseIn(room.wall, id));
  const q = g.rows[j]!;
  const e = q.side === 'left' ? 'left' : 'right';
  const other = e === 'left' ? q.right : q.left;
  const full = g.w - other;
  const v = snapped(g, { j, e, other, v: clamp([WOOD.min, full], want) });
  return built(room, reach({ now: full - q[e], want: v, step: 1 }, (x) => trim(room, { id, j, change: { [e]: full - x } })));
}

/** A row length near its full length becomes the full length; near a divider through the row, ends at it. */
function snapped(g: Shape, { j, e, other, v }: { j: number; e: 'left' | 'right'; other: number; v: number }): number {
  const full = g.w - other;
  if (full - v < 8) return full;
  let out = v;
  for (const d of g.dividers.filter((q) => q.topRow <= j && q.bottomRow >= j)) {
    // As the prototype: each divider may snap it again, and only its first side that is near counts.
    const L = [d.x, d.x + d.thickness].map((x) => (e === 'left' ? g.w - x - other : x - other)).find((l) => Math.abs(l - out) < 7);
    if (L != null) out = L;
  }
  return out;
}

/** Which end of a row is cut back: the cut moves to the other end, or at least the end to cut next changes. */
export function freeEnd(room: Furnished, { id, j, side }: { id: string; j: number; side: 'left' | 'right' }): Built {
  const q = shapeOf(bookcaseIn(room.wall, id)).rows[j]!;
  if ((q.side ?? 'right') === side) return refused(room, '');
  const change: RowChange = side === 'left' ? { left: q.right, right: 0, side } : { left: 0, right: q.left, side };
  const n = trim(room, { id, j, change });
  const m = 'o' in n ? n : rowed(room, { id, j, change: { side } });
  return 'o' in m ? kept(m.o, 'Changed.') : refused(room, '');
}

/** A new empty row above row j (j = the number of rows: at the bottom), named `name` when given (the screen's, decision 146). */
export function addRow(room: Furnished, { id, j, name }: { id: string; j: number; name?: string }): Built {
  const c = bookcaseIn(room.wall, id);
  const R = rowsOf(c);
  const row = { id: name ?? `s${1 + Math.max(...R.map((q) => Number(q.id.slice(1))))}`, height: 152, thickness: 14 };
  const r = sound(room, withRows(room, c, [...R.slice(0, j), row, ...R.slice(j)]), id);
  if ('why' in r) {
    if (r.why !== 'high') return refused(room, tell(r.why));
    return refused(room, R.length >= WOOD.n ? `A bookcase has ${WOOD.n} rows at most.` : 'The ceiling is too low for another row. Give the other rows less space first.');
  }
  const say = j === 0 ? 'A new empty row, at the top.' : j === R.length ? 'A new empty row, at the bottom. Everything moved up.' : 'A new empty row. Everything above it moved up.';
  return kept(r.o, say);
}

/** Row j taken out; with things on it, only once the owner says yes. Dividers through it end at the row beside it. */
export function dropRow(room: Furnished, { id, j, yes }: { id: string; j: number; yes?: boolean }): Built {
  const c = bookcaseIn(room.wall, id);
  const R = rowsOf(c);
  if (R.length < 2) return refused(room, 'It needs one shelf at least. You can take the whole bookcase away.');
  const gone = R[j]!.id;
  const on = thingsOn(room, new Set([rowBoardId(id, gone)]));
  if (on.length && !yes) {
    const question = `Take out the ${rowName(j, R.length).toLowerCase()}? ${goesWhere(room, on)}`;
    return { room, say: '', changed: false, ask: { question, yes: 'Take it out', no: 'Keep it' } };
  }
  const E = on.length ? emptied(room, on) : room;
  const rows = R.filter((q) => q.id !== gone);
  const L = rows.length - 1;
  const cut = rows[L]!.left ?? 0;
  const spots: Record<string, Spot> = { ...E.state.spots };
  if (cut) for (const k of onTop(E.state.spots, rowBoardId(id, rows[L]!.id))) spots[k] = { ...spots[k]!, x: spots[k]!.x + cut };
  rows[L] = rowWith(rows[L]!, { left: 0, right: 0 }); // the bottom row always runs the full width
  const at = (r: string) => R.findIndex((q) => q.id === r);
  const dividers = (c.dividers ?? []).flatMap((d) => {
    if (d.from === gone && d.to === gone) return [];
    if (d.from === gone) {
      const { height: _, ...rest } = d;
      return [{ ...rest, from: R[at(d.from) + 1]!.id }];
    }
    return [d.to === gone ? { ...d, to: R[at(d.to) - 1]!.id } : d];
  });
  const after = { ...E, wall: withBookcase(E.wall, { ...c, rows, dividers }), state: { ...E.state, spots } };
  const r = sound(room, after, id);
  return 'o' in r ? kept(r.o, 'That row is gone, so the bookcase is lower.') : refused(room, tell(r.why));
}

/** The board under row j dragged up or down by dy: row j gets less space and the row below more, or the other way. */
export function shove(room: Furnished, { id, j, dy }: { id: string; j: number; dy: number }): Built {
  const c = bookcaseIn(room.wall, id);
  const R = rowsOf(c);
  const r = reach({ now: 0, want: dy, step: 1 }, (v) => sound(room, withRows(room, c, R.map((q, i) => (i === j ? { ...q, height: q.height + v } : i === j + 1 ? { ...q, height: q.height - v } : q))), id));
  if (!r) return refused(room, '');
  return r.o ? kept(r.o, r.why ? tell(r.why) : 'Moved.') : refused(room, r.why ? tell(r.why) : '');
}

/**
 * The bookcase `v` wide inside. Rows cut back on the right stay as long as they were. Everything after it on the
 * wall moves along by as much, so nothing is covered.
 */
function grow(room: Furnished, { id, v }: { id: string; v: number }): Made<Furnished> {
  const { wall, state } = room;
  const c = bookcaseIn(wall, id);
  const g = shapeOf(c);
  const d = v - g.w;
  const E = c.x + g.W;
  const n: Bookcase = { ...c, width: v, rows: rowsOf(c).map((q) => (q.right ? rowWith(q, { right: Math.max(0, q.right + d) }) : q)) };
  const L = layoutFor(room);
  const spots: Record<string, Spot> = { ...state.spots };
  for (const k of onTop(state.spots, 'floor')) if (20 + spots[k]!.x + sizeIn(L, state.spots, k)[0] / 2 > E) spots[k] = { ...spots[k]!, x: spots[k]!.x + d };
  const after: Furnished = {
    ...room,
    state: { ...state, spots },
    wall: {
      ...wall,
      bookcases: wall.bookcases.map((q) => (q.id === id ? n : q.x > c.x ? { ...q, x: q.x + d } : q)),
      shelves: wall.shelves.map((b) => (b.x + b.w / 2 > E ? { ...b, x: b.x + d } : b)),
      built: {
        bay: wall.built.bay + (ROOMS[wall.room].mid + wall.built.bay > E ? d : 0),
        box: wall.built.box + (CRATE.x + 100 + wall.built.box > E ? d : 0),
      },
    },
    hangings: room.hangings.map((h) => (!h.on && h.box.x + h.box.w / 2 > E ? { ...h, box: { ...h.box, x: h.box.x + d } } : h)),
  };
  return sound(room, after, id);
}

/** The bookcase's inside width, as far as it goes. */
export function bookcaseWidth(room: Furnished, { id, want }: { id: string; want: number }): Built {
  const now = shapeOf(bookcaseIn(room.wall, id)).w;
  return built(room, reach({ now, want: clamp(WOOD.w, want), step: 1 }, (v) => grow(room, { id, v })));
}

const heightRefused = (why: string, up: boolean) =>
  why && why !== 'limit' ? tell(why) : up ? 'That is as high as it can go.' : 'Lower than this, things would not fit between the shelves.';

/** The least space each row needs for what stands on it. */
function needs(room: Furnished, id: string): number[] {
  const L = layoutFor(room);
  const spots = room.state.spots;
  const placer = new Placer(L);
  const rows = shapeOf(bookcaseIn(room.wall, id)).rows;
  const m = rows.map(() => WOOD.h[0] as number);
  for (const k of Object.keys(spots)) {
    const B = L.board(rootOf(L, spots, spots[k]!.on)[0]);
    if (B?.bookcase !== id) continue;
    const j = rows.findIndex((q) => rowBoardId(id, q.id) === B.id);
    m[j] = Math.max(m[j]!, Math.min(rows[j]!.height, Math.ceil(B.y - placer.solid(spots, k).y)));
  }
  return m;
}

/** `d` more (or less) shared out one at a time, row after row, within the limits; and what could not be. */
function spread(rows: number[], { d: asked, lo }: { d: number; lo: readonly number[] }): { h: number[]; d: number } {
  const h = [...rows];
  let d = asked;
  const can = (j: number) => (d > 0 ? h[j]! < WOOD.h[1] : h[j]! > lo[j]!);
  for (let go = true; d && go; ) {
    go = false;
    for (let j = 0; j < h.length && d; j++) {
      if (!can(j)) continue;
      h[j] = h[j]! + Math.sign(d);
      d -= Math.sign(d);
      go = true;
    }
  }
  return { h, d };
}

/**
 * The whole bookcase `want` high: each row in turn gets one more (or one less) until it is, but no row gets less
 * space than what stands on it needs.
 */
export function bookcaseHeight(room: Furnished, { id, want }: { id: string; want: number }): Built {
  const c = bookcaseIn(room.wall, id);
  const g = shapeOf(c);
  const asked = clamp(WOOD.H, Math.round(want)) - g.H;
  if (!asked) return refused(room, '');
  const { h, d } = spread(g.rows.map((q) => q.height), { d: asked, lo: needs(room, id) });
  const r = h.every((x, j) => x === g.rows[j]!.height) ? { why: '' } : sound(room, withRows(room, c, rowsOf(c).map((q, j) => ({ ...q, height: h[j]! }))), id);
  if ('why' in r) return refused(room, heightRefused(r.why, want > g.H));
  return kept(r.o, d ? 'That is as far as it goes with what stands on it.' : want >= WOOD.H[1] ? 'It touches the ceiling.' : 'Changed.');
}
