// Several things put side by side at once (spec U10 and MT3 to MT5, decisions 196 and 199): a whole series out of the
// unpacking box (stacks.ts), or those the owner chose (together.ts). Each stands as it is asked to and takes along what
// lies on it. The rules of the shelves are place.ts and aim.ts; this only says where along a shelf the row goes.
import { aimAt } from './aim';
import type { Board } from './bookcase';
import { freeOnTop, outwards, Placer, type How } from './place';
import { gapsOn, pileExtent, rootOf, surfaceOf, type Layout } from './support';
import type { Box, Spot, Spots } from './things';

/** One of the things that go side by side: how it will stand, and what lies on it. */
export interface Unit {
  id: string;
  how: How;
  up: Readonly<Record<string, Spot>>;
}

/** Those that found a place, in order, and the room with them in it. */
export interface Row {
  spots: Spots;
  done: readonly Unit[];
}

type Size = readonly [w: number, h: number];

/** How far a thing and all on it reach left of its own left side (0 or less), and how wide and high they are. */
function extentOf(L: Layout, { id, how, up }: Unit): { l: number; w: number; h: number } {
  const { l, r, h } = pileExtent(L, up, { id, how: { ...how, on: '', x: 0 } });
  return { l, w: r - l, h };
}

/** How far the left side of one of them is from the left end of the row. */
export function offsetIn(L: Layout, units: readonly Unit[], id: string): number {
  const at = units.findIndex((u) => u.id === id);
  return units.slice(0, at).reduce((sum, u) => sum + extentOf(L, u).w, 0) - extentOf(L, units[at]!).l;
}

/** Whether these stand side by side from x under what is above the board: a coffin's sides slant, a row above may be cut back. */
function clearAbove(B: Board, sizes: readonly Size[], x: number): boolean {
  let left = B.x + x;
  return sizes.every(([w, h]) => {
    const fits = h <= B.cap!(left, left + w) + 0.01;
    left += w;
    return fits;
  });
}

/** The start nearest to x from which all of these stand in one gap; null when there is none (B-047). */
function roomForAll(gaps: ReadonlyArray<[number, number]>, { B, sizes, x }: { B: Board; sizes: readonly Size[]; x: number }): number | null {
  const total = sizes.reduce((sum, [w]) => sum + w, 0);
  const starts = gaps.flatMap(([a, e]) => {
    const last = e - total;
    if (last < a) return [];
    const near = Math.max(a, Math.min(last, x));
    if (!B.odd || !B.cap) return [near];
    for (const at of outwards(near, { step: 1, most: last - a })) if (at >= a && at <= last && clearAbove(B, sizes, at)) return [at];
    return [];
  });
  return starts.sort((p, q) => Math.abs(p - x) - Math.abs(q - x))[0] ?? null;
}

/** Where the first goes: in the nearest gap with room for all, else at the start of the nearest that has room for it. */
function startOf(L: Layout, spots: Spots, { units, B, x }: { units: readonly Unit[]; B: Board; x: number }): number {
  const sizes = units.map((u): Size => {
    const { w, h } = extentOf(L, u);
    return [w, h];
  });
  const all = gapsOn(L, spots, B);
  const start = roomForAll(all, { B, sizes: sizes.filter(([, h]) => h <= B.c + 0.01), x }); // one too tall for the shelf is left out
  if (start !== null) return start;
  const away = ([a, e]: [number, number]) => Math.max(a - x, x - e, 0);
  const gaps = all.filter(([a, e]) => e - a >= sizes[0]![0] - 0.01);
  return gaps.sort((p, q) => away(p) - away(q))[0]?.[0] ?? x;
}

/**
 * One after another from x, in order and only ever further right, so a series reads as it should. The first that finds
 * no room ends it (one too tall for that shelf is only left out).
 */
function oneByOne(placer: Placer, spots: Spots, { units, on, x }: { units: readonly Unit[]; on: string; x: number }): Row {
  let N = spots;
  let px = x;
  const done: Unit[] = [];
  for (const u of units) {
    const { l, w } = extentOf(placer.L, u);
    placer.why = '';
    const T = placer.put(N, { ...u, on, x: px - l });
    if (!T && placer.why === 'tall') continue;
    if (!T || (done.length && T[u.id]!.x + l < px - 0.5)) break;
    N = T;
    done.push(u);
    px = N[u.id]!.x + l + w;
  }
  return { spots: N, done };
}

/** Side by side on a board, the row's left end as near to x as there is room for all. */
export function rowOnBoard(placer: Placer, spots: Spots, { units, on, x }: { units: readonly Unit[]; on: string; x: number }): Row {
  return oneByOne(placer, spots, { units, on, x: startOf(placer.L, spots, { units, B: placer.L.board(on)!, x }) });
}

/** Side by side on top of a lying thing: only when all of them fit there, else null. */
function rowOnThing(L: Layout, spots: Spots, { units, on, x }: { units: readonly Unit[]; on: string; x: number }): Row | null {
  const total = units.reduce((sum, u) => sum + extentOf(L, u).w, 0);
  const wide = surfaceOf(L, spots, on).w;
  const taken = freeOnTop(L, spots, { on, lo: 0, hi: wide });
  const free = (taken.length ? taken : [[0, wide] as [number, number]]).filter(([a, z]) => z - a >= total - 0.01);
  const starts = free.map(([a, z]) => Math.max(a, Math.min(z - total, x))).sort((p, q) => Math.abs(p - x) - Math.abs(q - x));
  for (const start of starts) {
    const row = oneByOne(new Placer(L), spots, { units, on, x: start });
    if (row.done.length === units.length) return row;
  }
  return null;
}

/** Where a carried row lands: on which board (its row not settled yet), in the unpacking box, or nowhere, and why. */
export type RowAim = ({ kind: 'land'; on: string } & Row) | { kind: 'box' } | { kind: 'none'; why: string };

/**
 * Where a row would land, let go with the held one's top left corner at x, y (room units); `rest` is the room without
 * them. The held one says which shelf, or which lying thing when all of them fit on that.
 */
export function aimRow(L: Layout, { units, held, rest }: { units: readonly Unit[]; held: string; rest: Spots }, at: { x: number; y: number; crate: Box }): RowAim {
  const unit = units.find((u) => u.id === held)!;
  const aim = aimAt(L, { ...unit, rest }, at);
  if (aim.kind !== 'land') return aim;
  const [root] = rootOf(L, rest, aim.on);
  const left = at.x - offsetIn(L, units, held);
  const onTop = aim.on === root ? null : rowOnThing(L, rest, { units, on: aim.on, x: left - surfaceOf(L, rest, aim.on).x });
  if (onTop) return { kind: 'land', on: root, ...onTop };
  const placer = new Placer(L);
  const row = rowOnBoard(placer, rest, { units, on: root, x: left - L.board(root)!.x }); // beside it, on its shelf
  return row.done.length ? { kind: 'land', on: root, ...row } : { kind: 'none', why: placer.why };
}
